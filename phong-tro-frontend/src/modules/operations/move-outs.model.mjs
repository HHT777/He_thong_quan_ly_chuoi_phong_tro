export function actionableMoveOutRequests(rows) {
  return (Array.isArray(rows) ? rows : []).filter((row) =>
    row.trang_thai === "DA_PHE_DUYET" && row.ma_hop_dong && row.ngay_tra_da_duyet
    && ["DANG_HIEU_LUC", "SAP_HET_HAN", "HET_HAN"].includes(row.trang_thai_hop_dong));
}
