import { date, escapeHtml, openFormModal } from "../../shared/components/view.js";

const labels = { CHO_XU_LY: "Chờ xử lý", DA_PHE_DUYET: "Đã xác nhận hủy", TU_CHOI: "Đã từ chối", HET_HIEU_LUC: "Hết hiệu lực" };

export function paintMoveOutCancellations(slot, rows, api, refresh, focusId) {
  slot.innerHTML = rows.length ? `<section class="panel moveout-requests">
    <h2>Đề nghị hủy trả phòng</h2>${rows.map((row, index) => `<article class="moveout-request" data-proposal-id="${escapeHtml(row.id)}">
      <div><strong>Phòng ${escapeHtml(row.roomName)}</strong><p>Ngày trả đã duyệt ${escapeHtml(date(row.approvedDate))}</p></div>
      <div><strong>${escapeHtml(labels[row.status])}</strong><p>${escapeHtml(row.reason)}</p>
      ${row.decisionReason ? `<p>${escapeHtml(row.decisionReason)}</p>` : ""}</div>
      ${row.status === "CHO_XU_LY" ? `<button class="btn btn--secondary" type="button" data-cancel-proposal="${index}" data-decision="reject">Từ chối</button>
        <button class="btn btn--primary" type="button" data-cancel-proposal="${index}" data-decision="approve">Xác nhận hủy</button>` : ""}
    </article>`).join("")}</section>` : "";
  slot.querySelectorAll("[data-cancel-proposal]").forEach((button) => {
    button.onclick = () => {
      const row = rows[Number(button.dataset.cancelProposal)];
      const decision = button.dataset.decision;
      openFormModal({
        title: decision === "approve" ? "Xác nhận hủy yêu cầu trả phòng" : "Từ chối đề nghị hủy",
        fields: [{ name: "reason", label: "Lý do", type: "textarea", required: decision === "reject", maxLength: 1000 }],
        submit: async ({ reason }) => {
          await api.patch(`/v1/move-outs/cancellation-proposals/${encodeURIComponent(row.id)}`, { decision, reason });
          await refresh();
        },
      });
    };
  });
  [...slot.querySelectorAll("[data-proposal-id]")].find((node) => node.dataset.proposalId === focusId)?.scrollIntoView?.({ block: "center" });
}
