WITH refund_totals AS (
  SELECT maTienCoc, COUNT(*) AS soGiaoDichHoan, SUM(soTien) AS tongHoanGiaoDich
  FROM GiaoDichHoanCoc
  GROUP BY maTienCoc
), deposit_totals AS (
  SELECT c.maTienCoc, c.maHopDong, c.trangThai, c.soTienCoc, c.soTienDaKhauTru,
    c.soTienDaHoan AS tongHoanTrenCoc,
    COALESCE(r.soGiaoDichHoan, 0) AS soGiaoDichHoan,
    COALESCE(r.tongHoanGiaoDich, 0) AS tongHoanGiaoDich,
    CASE WHEN b.laDuLieuLegacy = 0 THEN 'BIEN_BAN' ELSE 'COC_TRU_KHAU_TRU' END AS nguonMucHoan,
    CASE WHEN b.laDuLieuLegacy = 0 THEN b.soTienCocDuocHoan
      ELSE c.soTienCoc - c.soTienDaKhauTru END AS mucHoan
  FROM TienCoc AS c
  LEFT JOIN refund_totals AS r ON r.maTienCoc = c.maTienCoc
  LEFT JOIN BienBanTraPhong AS b ON b.maHopDong = c.maHopDong
), flags AS (
  SELECT d.*,
    (d.mucHoan > 0 AND d.trangThai <> 'DA_HOAN'
      AND GREATEST(d.tongHoanTrenCoc, d.tongHoanGiaoDich) >= d.mucHoan) AS daHoanDuChuaChot,
    (d.trangThai = 'DA_HOAN'
      AND GREATEST(d.tongHoanTrenCoc, d.tongHoanGiaoDich) < d.mucHoan) AS daChotHoanThieu,
    (d.tongHoanGiaoDich > d.tongHoanTrenCoc) AS giaoDichLonHonTong,
    (GREATEST(d.tongHoanTrenCoc, d.tongHoanGiaoDich) > d.mucHoan) AS vuotMucHoan
  FROM deposit_totals AS d
)
SELECT *
FROM flags
WHERE daHoanDuChuaChot OR daChotHoanThieu OR giaoDichLonHonTong OR vuotMucHoan
ORDER BY maHopDong, maTienCoc;
