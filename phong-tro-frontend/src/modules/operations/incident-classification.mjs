import { escapeHtml } from "../../shared/components/view.js";

export const fallbackTypeLabels = {
  THIET_BI: "Thiết bị", HONG_THIET_BI: "Hỏng thiết bị", DIEN: "Điện", NUOC: "Nước",
  VE_SINH: "Vệ sinh", AN_NINH: "An ninh", KHAC: "Khác",
};
export const defaultIncidentCategories = Object.entries(fallbackTypeLabels).map(([ma, ten]) => ({ ma, ten }));

const priorities = [
  ["Khẩn cấp", "Nguy cơ an toàn, chập điện, rò điện hoặc nước tràn nghiêm trọng."],
  ["Cao", "Mất chức năng thiết yếu hoặc ảnh hưởng nhiều phòng."],
  ["Trung bình", "Ảnh hưởng sinh hoạt nhưng còn phương án tạm thời."],
  ["Thấp", "Bất tiện nhỏ, có thể lên lịch sửa chữa."],
];
const typeExamples = new Map([
  ["DIEN", "Công tơ, thiết bị điện hoặc nguồn điện."],
  ["NUOC", "Vòi nước, đường ống hoặc thoát nước."],
  ["THIET_BI", "Tài sản hoặc thiết bị thuộc phòng."],
  ["HONG_THIET_BI", "Thiết bị trong phòng bị hỏng."],
  ["VE_SINH", "Vệ sinh hoặc côn trùng."],
  ["AN_NINH", "Vấn đề về an ninh."],
  ["KHAC", "Sự cố ngoài các nhóm trên."],
]);

export function incidentClassificationHelp(categories) {
  const types = categories.filter(({ ma }) => typeExamples.has(ma));
  const definition = (name, text) => `<dt>${escapeHtml(name)}</dt><dd>${escapeHtml(text)}</dd>`;
  return `<details class="incident-classification-help"><summary>Hướng dẫn chọn loại và mức ưu tiên</summary>
    ${types.length ? `<p>Loại sự cố</p><dl>${types.map(({ ma, ten }) => definition(ten, typeExamples.get(ma))).join("")}</dl>` : ""}
    <p>Mức ưu tiên</p><dl>${priorities.map(([name, text]) => definition(name, text)).join("")}</dl>
  </details>`;
}
