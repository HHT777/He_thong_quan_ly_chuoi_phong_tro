import { openFormModal } from "../../shared/components/view.js";

export function addSimulatorButton(slot, bill, { api }) {
  if (!bill?.canSimulatePayment) return;
  const button = document.createElement("button");
  button.className = "btn btn--primary";
  button.type = "button";
  button.textContent = "Thanh toán trực tuyến (giả lập)";
  button.addEventListener("click", () => {
    const path = `/v1/payment-simulator/bills/${encodeURIComponent(bill.ma_thanh_toan)}/sessions`;
    openFormModal({
      title: button.textContent,
      fields: [{ name: "amount", label: "Số tiền (đ)", type: "number", required: true }],
      initial: { amount: bill.so_tien_con_no },
      onOpen: ({ form }) => {
        const amount = form.elements.namedItem("amount");
        amount.min = "0.01";
        amount.max = bill.so_tien_con_no;
        amount.step = "0.01";
      },
      submitLabel: "Mở phiên thanh toán",
      submit: async ({ amount }) => {
        let id;
        try { id = (await api.post(path, { amount })).data.id; } catch (error) {
          if (error.code !== "PAYMENT_SESSION_ALREADY_PENDING" || !error.details?.sessionId) throw error;
          id = error.details.sessionId;
        }
        globalThis.window.location.hash = `#/tenant/payment-simulator?session=${encodeURIComponent(id)}`;
      },
    });
  });
  slot.prepend(button);
}
