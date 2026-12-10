import { confirmAction } from "./view.js";

export async function submitWithPeriodConfirmation(submit, payload) {
  try {
    return await submit(payload);
  } catch (error) {
    const { warnings, confirmation } = error.details || {};
    if (error.code !== "LOCKED_PERIOD_CONFIRMATION_REQUIRED" || !Array.isArray(warnings) || !confirmation) throw error;
    const periods = warnings.map(({ period, affectedBills }) => `${period} (${affectedBills} phiếu)`).join(", ");
    if (!await confirmAction(`Thao tác ảnh hưởng kỳ đã khóa ${periods}. Bạn có muốn tiếp tục?`)) return null;
    return submit({ ...payload, lockedPeriodConfirmation: confirmation });
  }
}
