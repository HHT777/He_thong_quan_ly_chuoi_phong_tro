const { Op } = require("sequelize");
const models = require("../models");
const { getOwnedBuildingIds } = require("./ownership.service");
const { businessDate } = require("../utils/businessDate.util");

const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isId = (value) => idPattern.test(value || "");
const ownerRole = "CHU_TRO";
const billTypes = new Set(["PHIEU_THU", "THANH_TOAN_KY", "CONG_NO", "NHAC_THANH_TOAN"]);
const incidentTypes = new Set(["SU_CO", "SU_CO_MOI", "KET_QUA_SU_CO", "SU_CO_DA_XU_LY"]);
const billNotice = (type) => type === "PHIEU_THU" || type === "THANH_TOAN_KY";
const requestTypes = new Set(["YEU_CAU", "KET_QUA_YEU_CAU", "BAT_DAU_TRA_PHONG", "RUT_DUYET_TRA_PHONG", "RUT_YEU_CAU_TRA_PHONG", "YEU_CAU_DAT_LAI_MAT_KHAU"]);
const proposalTypes = new Set(["DE_NGHI_HUY_TRA_PHONG", "KET_QUA_HUY_TRA_PHONG"]);
const privateTarget = (route, resourceType, params) => ({ route: `${route}?${new URLSearchParams(params)}`, resourceType, verified: true });
const denied = "Bạn không còn quyền xem";
const removed = "Bản ghi đã bị hủy hoặc không còn tồn tại";
const noReference = "Thông báo này không có mã bản ghi";
const unavailable = (targetReason, redact = true) => ({ target: null, targetReason, redact });
const found = (target) => ({ target });

function reference(row) {
  const type = row.loai_thong_bao;
  const parts = String(row.khoa_su_kien || "").split(":");
  const event = parts[0];
  const legacy = !event && String(row.noi_dung || "").match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi);
  const legacyId = legacy?.length === 1 ? legacy[0] : null;
  if (billTypes.has(type)) {
    const id = event === "CONG_NO" || parts[1] === "RESEND" ? parts[2] : parts[1];
    return ["bill", event === "CONG_NO" || event === "PHIEU_THU" ? id : legacyId];
  }
  if (type === "THANH_TOAN") return ["payment", ["THANH_TOAN_MINH_CHUNG", "THANH_TOAN_XAC_NHAN", "THANH_TOAN_GHI_NHAN", "PAYMENT_PENDING_LONG"].includes(event) ? parts[1] : null];
  if (incidentTypes.has(type)) return ["incident", row.ma_su_co || (incidentTypes.has(event) ? parts[1] : null)];
  if (requestTypes.has(type)) return ["request", ["YEU_CAU_MOI", "YEU_CAU_KET_QUA", "BAT_DAU_TRA_PHONG", "RUT_DUYET_TRA_PHONG", "RUT_YEU_CAU_TRA_PHONG", "YEU_CAU_DAT_LAI_MAT_KHAU"].includes(event) ? parts[1] : null];
  if (proposalTypes.has(type)) return ["proposal", event === type ? parts[1] : null];
  if (["HOP_DONG", "CHUYEN_PHONG", "THANH_LY_HOP_DONG"].includes(type)) return ["contract", event === type || (type === "HOP_DONG" && event === "HOP_DONG_TAO") ? parts[1] : legacyId];
  if (type === "CHI_SO_DIEN") return ["reading", event === "TENANT_METER" ? parts[1] : null];
  if (type === "GIU_PHONG_QUA_HAN") return ["reservation", event === "GIU_PHONG_HET_HAN" ? parts[1] : null];
  if (type === "CAN_KHOA_TAI_KHOAN") return ["accountLock", event === "ACCOUNT_LOCK" ? parts[1] : null, parts[2]];
  return [];
}

const room = () => ({ model: models.PhongTro, as: "phongTro", attributes: ["ma_can"] });
const contract = () => ({ model: models.HopDong, as: "hopDong", include: [room()] });
const bill = () => ({ model: models.ThanhToan, as: "thanhToan", include: [contract()] });
const loaders = {
  bill: [models.ThanhToan, "ma_thanh_toan", () => [contract()]],
  payment: [models.GiaoDichThanhToan, "ma_giao_dich", () => [bill()]],
  contract: [models.HopDong, "ma_hop_dong", () => [room()]],
  incident: [models.SuCo, "ma_su_co", () => [room()]],
  request: [models.YeuCau, "ma_yeu_cau", () => []],
  proposal: [models.DeNghiHuyTraPhong, "ma_de_nghi", () => []],
  reading: [models.ChiSoDien, "ma_chi_so", () => [room()]],
  reservation: [models.DatGiuPhong, "ma_dat_giu", () => [room()]],
  accountLock: [models.TacVuKhoaTaiKhoan, "ma_tai_khoan", () => []],
  settlement: [models.BienBanTraPhong, "ma_bien_ban", () => [{ model: models.HopDong, as: "hopDong", include: [room(), { model: models.KhachThue, as: "khachThue", attributes: ["ma_tai_khoan"] }] }]],
  moveOut: [models.YeuCauTraPhong, "ma_yeu_cau", () => [contract()]],
  renewal: [models.YeuCauGiaHan, "ma_yeu_cau", () => [contract()]],
  coTenant: [models.DeXuatBanCungPhong, "ma_yeu_cau", () => [room()]],
};

async function load(kind, ids) {
  if (!ids?.size) return new Map();
  const [model, pk, includes] = loaders[kind];
  const rows = await model.findAll({ where: { [pk]: { [Op.in]: [...ids] } }, include: includes() });
  return new Map(rows.map((row) => [row[pk].toLowerCase(), row]));
}

function fallback(row, owner, limited) {
  if (limited) return null;
  const type = row.loai_thong_bao;
  if (billTypes.has(type)) return owner ? (billNotice(type) ? "/finance/bills" : "/finance/debts") : "/tenant/finance";
  if (type === "THANH_TOAN") return owner ? "/finance/reconciliation" : "/tenant/finance";
  if (requestTypes.has(type) || proposalTypes.has(type)) return owner ? "/residents-contracts/requests" : "/tenant/requests";
  if (incidentTypes.has(type)) return owner ? "/operations/incidents" : "/tenant/incidents";
  if (["HOP_DONG", "CHUYEN_PHONG", "THANH_LY_HOP_DONG"].includes(type)) return owner ? "/residents-contracts/contracts" : "/tenant/rental-info";
  if (owner && type === "CHI_SO_DIEN") return "/operations/meter-readings";
  if (owner && type === "GIU_PHONG_QUA_HAN") return "/residents-contracts/reservations";
  return null;
}

const tenantActive = (item, today = businessDate()) =>
  ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(item?.trang_thai) && item.ngay_ket_thuc >= today;

async function targets(user, rows) {
  const owner = user.vai_tro === ownerRole;
  const limited = user.settledReadOnly === true;
  const refs = rows.map((row) => row.ma_tai_khoan && row.ma_tai_khoan !== user.ma_tai_khoan ? [] : reference(row));
  const ids = new Map();
  const add = (kind, id) => {
    if (!isId(id)) return;
    if (!ids.has(kind)) ids.set(kind, new Set());
    ids.get(kind).add(id.toLowerCase());
  };
  for (const [kind, id, extra] of refs) {
    add(kind, id);
    if (kind === "accountLock") add("settlement", extra);
  }
  const [buildings, entries] = await Promise.all([
    owner && ids.size ? getOwnedBuildingIds(user) : [],
    Promise.all([...ids].map(async ([kind, values]) => [kind, await load(kind, values)])),
  ]);
  const data = Object.fromEntries(entries);
  const get = (kind, id) => data[kind]?.get(id?.toLowerCase());
  let requests = data.request || new Map();
  const proposalRequests = new Set([...data.proposal?.values() || []].map((row) => row.ma_yeu_cau).filter((id) => !requests.has(id)));
  if (proposalRequests.size) requests = new Map([...requests, ...await load("request", proposalRequests)]);
  const byKind = (type) => new Set([...requests.values()].filter((row) => row.loai_yeu_cau === type).map((row) => row.ma_yeu_cau));
  const resets = byKind("DAT_LAI_MAT_KHAU");
  const [moveOut, renewal, coTenant, resetContracts] = await Promise.all([
    load("moveOut", byKind("TRA_PHONG")), load("renewal", byKind("GIA_HAN")), load("coTenant", byKind("DE_XUAT_BAN_CUNG_PHONG")),
    owner && resets.size ? models.HopDong.findAll({
      where: { ma_khach_thue: [...resets].map((id) => requests.get(id).ma_khach_thue), trang_thai: ["DANG_HIEU_LUC", "SAP_HET_HAN"] },
      include: [room()], order: [["ngay_bat_dau", "DESC"], ["ma_hop_dong", "ASC"]],
    }) : [],
  ]);
  const owned = new Set(buildings);
  const canRoom = (item) => owned.has(item?.phongTro?.ma_can);
  const canContract = (item) => item && (owner ? canRoom(item) : item.ma_khach_thue === user.ma_khach_thue);
  const matchReset = new Map();
  for (const item of resetContracts) if (!matchReset.has(item.ma_khach_thue)) matchReset.set(item.ma_khach_thue, item);
  const tenantSettlement = (item, params) => found(privateTarget("/tenant/rental-info", "contract", { contract: item.ma_hop_dong, ...params }));
  const openBill = (item, type, paymentId) => {
    if (!item) return unavailable(removed);
    const rental = item.hopDong;
    if (!canContract(rental)) return unavailable(denied);
    const id = item.ma_thanh_toan;
    if (owner) return paymentId
      ? found(privateTarget("/finance/reconciliation", "paymentReconciliation", { paymentId }))
      : found(privateTarget(billNotice(type) ? "/finance/bills" : "/finance/debts", "bill", { billId: id }));
    if (item.loai_thanh_toan === "SAU_THANH_LY" && rental.trang_thai === "DA_THANH_LY") return tenantSettlement(rental, { billId: id });
    if (limited || !tenantActive(rental) || !item.da_gui) return unavailable(denied);
    return found(privateTarget("/tenant/finance", "bill", { billId: id, ...(paymentId ? { paymentId } : {}) }));
  };
  return refs.map(([kind, id, extra], index) => {
    const row = rows[index], type = row.loai_thong_bao;
    if (!kind) return { target: null };
    if (!isId(id)) return { ...unavailable(noReference, false), targetFallback: fallback(row, owner, limited) };
    const item = kind === "request" ? requests.get(id.toLowerCase()) : get(kind, id);
    if (!item) return unavailable(removed);
    if (kind === "bill") return openBill(item, type);
    if (kind === "payment") {
      if (!canContract(item.thanhToan?.hopDong)) return unavailable(denied);
      if (item.trang_thai_xac_nhan === "DA_HUY") return unavailable(removed);
      return openBill(item.thanhToan, type, id);
    }
    if (kind === "contract") {
      if (!canContract(item)) return unavailable(denied);
      if (type === "THANH_LY_HOP_DONG" && !owner && item.trang_thai === "DA_THANH_LY") return tenantSettlement(item);
      if (!owner && (limited || !tenantActive(item))) return unavailable(denied);
      return found(privateTarget(owner ? "/residents-contracts/contracts" : "/tenant/rental-info", "contract", { contract: id }));
    }
    if (kind === "incident") {
      if (limited || !(owner ? canRoom(item) : item.ma_nguoi_gui === user.ma_tai_khoan)) return unavailable(denied);
      if (item.da_xoa) return unavailable(removed);
      return found(privateTarget(owner ? "/operations/incidents" : "/tenant/incidents", "incident", { incidentId: id }));
    }
    if (kind === "reading" || kind === "reservation") {
      if (!owner || !canRoom(item)) return unavailable(denied);
      if (item.da_xoa || item.trang_thai === "DA_HUY") return unavailable(removed);
      return found(kind === "reading"
        ? privateTarget("/operations/meter-readings", "meterReading", {
          buildingId: item.phongTro.ma_can, roomId: item.ma_phong, period: `${item.nam}-${String(item.thang).padStart(2, "0")}`,
        })
        : privateTarget("/residents-contracts/reservations", "reservation", { reservationId: id }));
    }
    if (kind === "accountLock") {
      const report = get("settlement", extra);
      const rental = report?.hopDong;
      if (!owner || !canContract(rental) || rental.khachThue?.ma_tai_khoan !== id) return unavailable(denied);
      if (item.trang_thai !== "CHO_XAC_NHAN" || item.ma_bien_ban !== extra) return unavailable(removed);
      return found(privateTarget("/residents-contracts/accounts", "tenantAccount", { tenantId: rental.ma_khach_thue, contractId: rental.ma_hop_dong, reportId: extra }));
    }
    const requestId = kind === "proposal" ? item.ma_yeu_cau : id.toLowerCase();
    const request = requests.get(requestId);
    if (!request) return unavailable(removed);
    const out = moveOut.get(requestId);
    const rental = out?.hopDong || renewal.get(requestId)?.hopDong || matchReset.get(request.ma_khach_thue);
    if (limited || !(owner ? (rental ? canContract(rental) : canRoom(coTenant.get(requestId)))
      : request.ma_khach_thue === user.ma_khach_thue && (!rental || (canContract(rental) && tenantActive(rental))))) return unavailable(denied);
    const proposalHistory = kind === "proposal" && type === "KET_QUA_HUY_TRA_PHONG";
    if (request.trang_thai === "DA_RUT" && type !== "RUT_YEU_CAU_TRA_PHONG" && type !== "RUT_DUYET_TRA_PHONG" && !proposalHistory) return unavailable(removed);
    if (type === "YEU_CAU_DAT_LAI_MAT_KHAU" && owner) return found(privateTarget("/residents-contracts/accounts", "tenantAccount", { tenantId: request.ma_khach_thue }));
    if (kind === "proposal" || (out && type === "BAT_DAU_TRA_PHONG" && owner)) return found(privateTarget(
      owner ? "/operations/move-outs" : "/tenant/requests", kind === "proposal" ? "moveOutCancellation" : "moveOut",
      { ...(owner ? {} : { tab: "move-out" }), requestId, ...(kind === "proposal" ? { proposalId: id } : {}) },
    ));
    const tenantTab = out ? "move-out" : request.loai_yeu_cau === "DE_XUAT_BAN_CUNG_PHONG" ? "co-tenants" : "renewal";
    return found(privateTarget(owner ? "/residents-contracts/requests" : "/tenant/requests",
      out ? "moveOutRequest" : "request", { ...(owner ? {} : { tab: tenantTab }), requestId }));
  });
}

module.exports = { targets, fallback, tenantActive };
