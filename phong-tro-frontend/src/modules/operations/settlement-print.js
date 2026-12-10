export async function openSettlementPrint(api, contractId) {
  const html = await api.getHtml(`/v1/move-outs/${encodeURIComponent(contractId)}/print`);
  const dialog = document.createElement("dialog");
  const frame = document.createElement("iframe");
  frame.title = "Biên bản thanh lý và bảng quyết toán";
  frame.className = "contract-print-frame";
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  const print = document.createElement("button");
  print.className = "btn btn--primary";
  print.textContent = "In biên bản";
  print.disabled = true;
  frame.addEventListener("load", () => { print.disabled = false; }, { once: true });
  print.addEventListener("click", () => frame.contentWindow?.print());
  const close = document.createElement("button");
  close.className = "btn btn--secondary";
  close.textContent = "Đóng";
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  frame.srcdoc = html;
  dialog.append(frame, print, close);
  document.body.append(dialog);
  dialog.showModal();
}
