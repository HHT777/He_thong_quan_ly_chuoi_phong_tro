export function approvedMoveOutRequests(rows) {
  return (Array.isArray(rows) ? rows : []).filter((row) =>
    row.trang_thai === "DA_PHE_DUYET" && row.ma_hop_dong
    && ["DANG_HIEU_LUC", "SAP_HET_HAN", "HET_HAN"].includes(row.trang_thai_hop_dong));
}

export function moveOutStatus(row) {
  if (row.co_the_quyet_toan === true && row.tinh_trang_xu_ly === "SAN_SANG_QUYET_TOAN")
    return { label: "Sẵn sàng quyết toán", action: true };
  if (row.tinh_trang_xu_ly === "CHO_NGAY_TRA")
    return { label: "Chờ đến ngày trả đã duyệt", action: false };
  if (row.tinh_trang_xu_ly === "THIEU_NGAY_TRA")
    return { label: "Thiếu ngày trả đã duyệt; kiểm tra lại yêu cầu", action: false };
  if (row.tinh_trang_xu_ly === "PHONG_KHONG_SAN_SANG")
    return { label: "Trạng thái phòng chưa phù hợp; kiểm tra lại phòng", action: false };
  return { label: "Đã đến ngày trả, đang chờ hệ thống chuẩn bị quyết toán", action: false };
}
