from pathlib import Path

import cv2
import numpy as np
from ultralytics import YOLO


class OcrPipelineError(Exception):
    """Lỗi nghiệp vụ có thể trả về cho client API."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


class DigitPipeline:
    """Tìm vùng hiển thị số công tơ rồi nhận diện các chữ số bên trong."""

    def __init__(
        self,
        region_model_path: str | Path,
        digit_model_path: str | Path,
        conf_region: float = 0.5,
        conf_digit: float = 0.5,
        padding: int = 5,
    ) -> None:
        self.region_model = YOLO(str(region_model_path))
        self.digit_model = YOLO(str(digit_model_path))
        self.conf_region = conf_region
        self.conf_digit = conf_digit
        self.padding = padding

    def _find_best_region(self, image: np.ndarray) -> tuple[int, int, int, int]:
        """Trả về box có confidence cao nhất sau khi YOLO đã lọc theo ngưỡng."""
        result = self.region_model.predict(
            image, conf=self.conf_region, verbose=False
        )[0]
        if result.boxes is None or len(result.boxes) == 0:
            raise OcrPipelineError("METER_DISPLAY_NOT_FOUND")

        best_box = max(result.boxes, key=lambda box: float(box.conf[0]))
        return tuple(map(int, best_box.xyxy[0].tolist()))

    def _crop_with_padding(
        self, image: np.ndarray, box: tuple[int, int, int, int]
    ) -> np.ndarray:
        height, width = image.shape[:2]
        x1, y1, x2, y2 = box
        x1 = max(0, x1 - self.padding)
        y1 = max(0, y1 - self.padding)
        x2 = min(width, x2 + self.padding)
        y2 = min(height, y2 + self.padding)

        cropped = image[y1:y2, x1:x2]
        if cropped.size == 0:
            raise OcrPipelineError("METER_DISPLAY_NOT_FOUND")
        return cropped

    @staticmethod
    def _has_zero_ring(image: np.ndarray, center_x: float, spacing: float,
                       top: int, bottom: int) -> bool:
        """Kiểm tra nét khép kín của số 0 ở ô đầu mà YOLO bỏ sót."""
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        half_width = max(8, int(spacing * 0.4))
        left = max(0, int(center_x) - half_width)
        right = min(gray.shape[1], int(center_x) + half_width)
        # Phần dưới vùng crop chứa mũi tên và số chú thích, không thuộc mặt số.
        roi = gray[max(0, top + 8):min(gray.shape[0], bottom - 12), left:right]
        if roi.size == 0:
            return False
        _, binary = cv2.threshold(roi, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        contours, hierarchy = cv2.findContours(binary, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        if hierarchy is None:
            return False
        min_area = roi.shape[0] * roi.shape[1] * 0.08
        for index, contour in enumerate(contours):
            area = cv2.contourArea(contour)
            if area < min_area:
                continue
            child = hierarchy[0][index][2]
            if child >= 0 and cv2.contourArea(contours[child]) >= area * 0.18:
                return True
        return False

    def _read_digits(self, cropped_region: np.ndarray) -> str:
        """Đọc tối đa năm ô số nguyên; bỏ ô thập phân có nền sáng."""
        result = self.digit_model.predict(
            cropped_region, conf=self.conf_digit, verbose=False
        )[0]
        if result.boxes is None or len(result.boxes) == 0:
            raise OcrPipelineError("OCR_FAILED")

        detected_digits: list[tuple[float, str, float, int, int]] = []
        for box in result.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            class_id = int(box.cls[0])
            label = str(self.digit_model.names[class_id])
            if len(label) != 1 or not label.isdigit():
                continue
            roi = cropped_region[int(y1):int(y2), int(x1):int(x2)]
            if roi.size == 0:
                continue
            brightness = float(cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY).mean())
            detected_digits.append(((x1 + x2) / 2, label, brightness, int(y1), int(y2)))

        detected_digits.sort(key=lambda digit: digit[0])
        if not detected_digits:
            raise OcrPipelineError("OCR_FAILED")

        # Ở công tơ cơ, ô 1/10 có nền trắng/đỏ, sáng hơn rõ rệt so với
        # năm ô kWh nền đen. Không để nó thế chỗ một chữ số nguyên bị mất.
        if len(detected_digits) >= 5:
            base_brightness = float(np.median([d[2] for d in detected_digits[:4]]))
            if detected_digits[-1][2] > base_brightness + 45:
                detected_digits.pop()

        if len(detected_digits) >= 4:
            spacing = float(np.median(np.diff([d[0] for d in detected_digits])))
            for index, (center, label, brightness, top, bottom) in enumerate(detected_digits):
                if label != "8":
                    continue
                # Một số mặt số đang chuyển bánh số làm YOLO nhìn số 2
                # thành số 8. Đọc lại riêng ô đó với viền đen rộng hơn.
                half_width = max(8, int(spacing * 0.46))
                digit = cropped_region[max(0, top - 9):min(cropped_region.shape[0], bottom - 12),
                                       max(0, int(center) - half_width):min(cropped_region.shape[1], int(center) + half_width)]
                if digit.size == 0:
                    continue
                border = max(20, int(digit.shape[0] * 0.55))
                isolated = cv2.copyMakeBorder(digit, border, border, border, border,
                                              cv2.BORDER_CONSTANT, value=(20, 20, 20))
                second_result = self.digit_model.predict(isolated, conf=0.3, verbose=False)[0]
                if second_result.boxes is None or len(second_result.boxes) != 1:
                    continue
                second_box = second_result.boxes[0]
                if (str(self.digit_model.names[int(second_box.cls[0])]) == "2"
                        and float(second_box.conf[0]) >= 0.3):
                    detected_digits[index] = (center, "2", brightness, top, bottom)

        if len(detected_digits) == 4:
            centers = [d[0] for d in detected_digits]
            spacing = float(np.median(np.diff(centers)))
            missing_x = centers[0] - spacing
            if (spacing > 0 and missing_x > spacing * 0.35
                    and self._has_zero_ring(cropped_region, missing_x, spacing,
                                            detected_digits[0][3], detected_digits[0][4])):
                detected_digits.insert(0, (missing_x, "0", 0.0,
                                           detected_digits[0][3], detected_digits[0][4]))

        if len(detected_digits) < 5:
            raise OcrPipelineError("OCR_FAILED")
        return "".join(d[1] for d in detected_digits[:5])

    def run_image(self, image: np.ndarray) -> str:
        """Chạy OCR trên một ảnh OpenCV BGR và trả về dãy số dạng chuỗi."""
        if image is None or image.size == 0:
            raise OcrPipelineError("INVALID_IMAGE")
        region_box = self._find_best_region(image)
        return self._read_digits(self._crop_with_padding(image, region_box))

    def run_file(self, image_path: str | Path) -> str:
        """Tiện ích cho việc chạy thử pipeline trực tiếp bằng file ảnh local."""
        image = cv2.imread(str(image_path))
        if image is None:
            raise FileNotFoundError(f"Không đọc được ảnh: {image_path}")
        return self.run_image(image)
