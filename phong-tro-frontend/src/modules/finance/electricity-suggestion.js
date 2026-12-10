import { escapeHtml } from "../../shared/components/view.js";

const statuses = { COMPLETE: "Đủ chỉ số", MISSING: "Thiếu chỉ số", UNCONFIRMED: "Chưa xác nhận", VACANT: "Phòng trống" };
const warningText = {
  NEGATIVE_COMMON_KWH: "Điện khu vực chung âm. Kiểm tra lại đồng hồ tổng.",
  TOTAL_METER_VARIANCE: "Đồng hồ tổng lệch quá ngưỡng so với tổng các phòng.",
  BILLED_KWH_MISMATCH: "Có phòng lệch so với lượng điện đã ghi trên phiếu.",
};
const kwh = (value) => value == null ? "—" : `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(value)} kWh`;

export function openElectricitySuggestion(api, path, locked, onUse) {
  const dialogue = document.createElement("dialog");
  dialogue.innerHTML = `<h3>Gợi ý từ chỉ số điện</h3>
    <form><label>Đồng hồ tổng (kWh)<input name="totalMeterKwh" type="number" min="0" step="0.001"></label>
      <button class="btn btn--secondary" type="submit">Đối chiếu</button></form>
    <section data-breakdown aria-live="polite"></section>
    <button class="btn btn--primary" type="button" data-use disabled>Dùng làm lượng điện</button>
    <button class="btn btn--secondary" type="button" data-close>Đóng</button>`;
  const form = dialogue.querySelector("form");
  const breakdown = dialogue.querySelector("[data-breakdown]");
  const use = dialogue.querySelector("[data-use]");
  let generation = 0;
  let suggestion;
  async function refresh() {
    const request = ++generation;
    const meter = form.elements.totalMeterKwh.value;
    const search = meter ? `?${new URLSearchParams({ totalMeterKwh: meter })}` : "";
    use.disabled = true;
    breakdown.textContent = "Đang đọc chỉ số…";
    try {
      const { data } = await api.get(`${path}/electricity-suggestion${search}`);
      if (request !== generation || !dialogue.isConnected) return;
      suggestion = data;
      breakdown.innerHTML = `<p>Các phòng ${kwh(data.roomKwh)} · Khu vực chung ${kwh(data.commonKwh)}</p>
        ${data.warnings.length ? `<ul>${data.warnings.map((item) =>
          `<li>${item.code === "MISSING_READINGS" ? `Thiếu chỉ số ${Number(item.count)} phòng.` : escapeHtml(warningText[item.code] || item.code)}</li>`).join("")}</ul>` : ""}
        <div class="table-wrap"><table><thead><tr><th>Phòng</th><th>Điện tiêu thụ</th><th>Chất lượng dữ liệu</th></tr></thead><tbody>
        ${data.rooms.map((room) => `<tr><th>${escapeHtml(room.roomName)}</th><td>${kwh(room.kwh)}
          ${room.oldMeterKwh != null ? `<small>(${kwh(room.oldMeterKwh)} + ${kwh(room.newMeterKwh)})</small>` : ""}</td>
          <td>${escapeHtml(statuses[room.status])}${room.replaced ? " · Đã thay đồng hồ" : ""}${room.edited ? " · Đã sửa" : ""}
          ${room.billedMismatch ? ` · Đã lập phiếu ${kwh(room.billedKwh)}` : ""}</td></tr>`).join("")}
        </tbody></table></div>${locked ? "<p>Kỳ đã khóa. Bạn vẫn có thể xem chỉ số.</p>" : ""}`;
      use.disabled = locked || Number(data.suggestedKwh) <= 0;
    } catch (error) {
      if (request === generation) breakdown.textContent = error.message;
    }
  }
  form.onsubmit = (event) => { event.preventDefault(); void refresh(); };
  form.elements.totalMeterKwh.oninput = () => { generation += 1; use.disabled = true; };
  use.onclick = () => { if (suggestion) { dialogue.close(); onUse(suggestion); } };
  dialogue.querySelector("[data-close]").onclick = () => dialogue.close();
  dialogue.addEventListener("close", () => dialogue.remove(), { once: true });
  document.body.append(dialogue);
  dialogue.showModal();
  void refresh();
}
