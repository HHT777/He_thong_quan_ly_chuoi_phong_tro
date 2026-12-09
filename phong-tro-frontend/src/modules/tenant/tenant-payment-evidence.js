import { createRequestKeyStore, integerVnd } from "../../core/idempotency.js";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 16_000_000;
const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10];
const JPEG_HEADER = [255, 216, 255];
const mimeOf = (bytes) => {
  const startsWith = (header) => header.every((value, index) => bytes[index] === value);
  if (startsWith(PNG_HEADER)) return "image/png";
  if (startsWith(JPEG_HEADER)) return "image/jpeg";
  return null;
};
const fieldForCode = {
  INVALID_PAYMENT_AMOUNT: "amount", PAYMENT_EXCEEDS_OUTSTANDING: "amount",
  PAYMENT_EVIDENCE_REQUIRED: "file", INVALID_PAYMENT_EVIDENCE: "file", FILE_TOO_LARGE: "file",
};

function dimensions(buffer, mime) {
  const bytes = new DataView(buffer);
  if (mime === "image/png" && bytes.byteLength >= 24) return [bytes.getUint32(16), bytes.getUint32(20)];
  if (mime !== "image/jpeg") return [];
  for (let offset = 2; offset + 4 < bytes.byteLength;) {
    if (bytes.getUint8(offset++) !== 255) break;
    while (offset < bytes.byteLength && bytes.getUint8(offset) === 255) offset++;
    if (offset + 3 > bytes.byteLength) break;
    const marker = bytes.getUint8(offset++);
    const length = bytes.getUint16(offset);
    if (length < 2 || offset + length > bytes.byteLength || marker === 218 || marker === 217) break;
    if ([192, 193, 194].includes(marker) && length >= 8) return [bytes.getUint16(offset + 5), bytes.getUint16(offset + 3)];
    offset += length;
  }
  return [];
}

export function evidenceAmount(value) {
  return integerVnd(value, "Số tiền", { positive: true });
}

async function openPreview(file) {
  if (!file?.size) throw new Error("Vui lòng chọn ảnh minh chứng.");
  if (file.size > MAX_BYTES) throw new Error("Ảnh minh chứng phải từ 10 MiB trở xuống.");
  const bytes = await file.arrayBuffer();
  const mime = mimeOf(new Uint8Array(bytes));
  if (!mime || (file.type && file.type !== mime)) throw new Error("Chỉ chấp nhận ảnh JPEG hoặc PNG.");
  const [width, height] = dimensions(bytes, mime);
  if (!width || !height) throw new Error("Không thể đọc kích thước ảnh minh chứng.");
  if (width * height > MAX_PIXELS) throw new Error("Kích thước ảnh vượt giới hạn 16 triệu điểm ảnh.");
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return { bytes, mime, url };
  } catch (error) {
    URL.revokeObjectURL(url);
    if (error.name === "EncodingError") throw new Error("Không thể mở ảnh. Vui lòng chọn ảnh JPEG hoặc PNG hợp lệ.");
    throw error;
  }
}

async function evidenceScope(accountId, billId, amount, bytes) {
  if (!globalThis.crypto?.subtle) throw new Error("Mở ứng dụng qua HTTPS hoặc localhost để gửi minh chứng.");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
  return `tenant-evidence:${accountId}:${billId}:${amount}:${hex}`;
}

export const evidenceFormMarkup = `<form class="tenant-proof-form" data-proof-form hidden novalidate>
  <label>Số tiền nộp minh chứng (đ)<input class="form-control" name="amount" inputmode="numeric" required aria-describedby="tenant-proof-amount-error"></label>
  <small role="alert" id="tenant-proof-amount-error" data-proof-error="amount"></small>
  <p data-proof-surplus role="status" hidden>Phần vượt số nợ sẽ chờ chủ trọ đối soát.</p>
  <label>Ảnh minh chứng JPEG hoặc PNG, tối đa 10 MiB<input class="form-control" name="file" type="file" accept="image/jpeg,image/png" required aria-describedby="tenant-proof-file-error"></label>
  <small role="alert" id="tenant-proof-file-error" data-proof-error="file"></small>
  <img class="tenant-proof-image" data-proof-preview alt="Ảnh minh chứng đã chọn" hidden>
  <p role="status" data-proof-message></p>
  <div class="tenant-finance-period-form__actions"><button type="submit" class="btn btn--primary">Gửi minh chứng</button>
  <button type="button" class="btn btn--secondary" data-cancel-proof>Hủy</button></div>
</form>`;

export function bindEvidenceForm(slot, bill, context, onSuccess) {
  const launch = slot.querySelector("[data-open-proof]");
  const form = slot.querySelector("[data-proof-form]");
  const amountInput = form.elements.namedItem("amount");
  const fileInput = form.elements.namedItem("file");
  const submit = form.querySelector('button[type="submit"]');
  const cancel = form.querySelector("[data-cancel-proof]");
  const preview = form.querySelector("[data-proof-preview]");
  const message = form.querySelector("[data-proof-message]");
  const surplusHint = form.querySelector("[data-proof-surplus]");
  let generation = 0;
  let current;
  let imageUrl;
  let busy = false;
  const pendingKeys = new Map();
  const clearPreview = () => {
    generation++;
    current = null;
    preview.hidden = true;
    preview.removeAttribute("src");
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = undefined;
  };
  const fieldError = (name, error = "") => {
    form.querySelector(`[data-proof-error="${name}"]`).textContent = error;
    form.elements.namedItem(name).setAttribute("aria-invalid", String(Boolean(error)));
  };
  const load = (file) => {
    clearPreview();
    const version = generation;
    const result = openPreview(file).then((image) => {
      if (version !== generation || !form.isConnected) {
        URL.revokeObjectURL(image.url);
        return null;
      }
      imageUrl = preview.src = image.url;
      preview.hidden = false;
      return image;
    }).catch(error => {
      if (version === generation && form.isConnected) fieldError("file", error.message);
      return null;
    });
    current = { file, result };
    return result;
  };
  launch.onclick = () => { form.hidden = false; launch.hidden = true; amountInput.focus(); };
  cancel.onclick = () => {
    clearPreview();
    form.reset();
    fieldError("amount");
    fieldError("file");
    message.textContent = "";
    if (surplusHint) surplusHint.hidden = true;
    form.hidden = true;
    launch.hidden = false;
    launch.focus();
  };
  amountInput.oninput = () => {
    fieldError("amount");
    if (surplusHint) {
      try { surplusHint.hidden = evidenceAmount(amountInput.value) <= Number(bill.so_tien_con_no); }
      catch { surplusHint.hidden = true; }
    }
  };
  fileInput.onchange = () => {
    fieldError("file");
    const file = fileInput.files[0];
    if (file) void load(file);
    else clearPreview();
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    fieldError("amount");
    message.textContent = "";
    let amount;
    try { amount = evidenceAmount(amountInput.value); }
    catch (error) { fieldError("amount", error.message); }
    const file = fileInput.files[0];
    if (!file) fieldError("file", "Vui lòng chọn ảnh minh chứng.");
    if (!amount || !file) return;
    busy = true;
    form.setAttribute("aria-busy", "true");
    for (const control of [submit, cancel, amountInput, fileInput]) control.disabled = true;
    message.textContent = "Đang kiểm tra và gửi minh chứng…";
    let scope;
    try {
      const image = await (current?.file === file ? current.result : load(file));
      if (!image || !form.isConnected) { message.textContent = ""; return; }
      const billId = bill.ma_thanh_toan;
      scope = await evidenceScope(context.user?.ma_tai_khoan || "", billId, amount, image.bytes);
      if (!form.isConnected) return;
      const key = pendingKeys.get(scope) || createRequestKeyStore().keyFor(scope, scope);
      pendingKeys.set(scope, key);
      const body = new FormData();
      body.set("amount", String(amount));
      body.set("file", new Blob([image.bytes], { type: image.mime }), file.name);
      const response = await context.api.postForm(`/v1/me/bills/${encodeURIComponent(billId)}/evidence`, body, { "Idempotency-Key": key });
      if (!response.data?.ma_giao_dich) throw new Error("Chưa nhận được xác nhận lưu minh chứng. Vui lòng thử gửi lại.");
      // Reload saved entries so parallel requests from other screens keep their retry keys.
      createRequestKeyStore().complete(scope);
      pendingKeys.delete(scope);
      if (form.isConnected) await onSuccess(response.data);
    } catch (error) {
      const field = fieldForCode[error.code];
      message.textContent = field ? "" : (error.message || "Chưa thể gửi minh chứng. Vui lòng thử lại.");
      if (field) fieldError(field, error.message);
    } finally {
      busy = false;
      form.removeAttribute("aria-busy");
      for (const control of [submit, cancel, amountInput, fileInput]) control.disabled = false;
    }
  };
  return clearPreview;
}
