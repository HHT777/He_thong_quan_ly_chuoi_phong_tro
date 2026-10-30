const { Op } = require("sequelize");
const sequelize = require("../config/database");
const { HopDong, PhongTro, CanTro, KhachThue, ThanhVienPhong, YeuCau, DeXuatBanCungPhong } = require("../models");
const { writeAuditLog } = require("./auditLog.service");
const ownership = require("./ownership.service");
const notification = require("./notification.service");
const privacy = require("../utils/privacy.util");
const { businessDate } = require("../utils/businessDate.util");
const fail = (status, message, code) => Object.assign(new Error(message), { status, code });
const activeStates = ["DANG_HIEU_LUC", "SAP_HET_HAN"];
const locked = (transaction) => transaction ? { transaction, lock: transaction.LOCK.UPDATE } : {};
const normalize = (value) => typeof value === "string" ? value.normalize("NFKC").replace(/[\s.\-_/()+]/g, "").toUpperCase() : "";
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function validateProposal(payload, { today = businessDate(), allowPastStart = false } = {}) {
  const allowed = ["type", "contractId", "name", "phone", "identityNumber", "cccd", "birthDate", "ngaySinh", "gender", "gioiTinh", "permanentAddress", "diaChiThuongTru", "relationship", "quanHe", "startDate", "ngayVao", "note", "content"];
  if (!payload || Object.keys(payload).some((k) => !allowed.includes(k))) throw fail(400, "Tham số đề xuất không hợp lệ", "INVALID_CO_TENANT_PAYLOAD");
  const values = { name: payload.name, phone: payload.phone, identity: payload.identityNumber ?? payload.cccd, birthDate: payload.birthDate ?? payload.ngaySinh, gender: payload.gender ?? payload.gioiTinh, address: payload.permanentAddress ?? payload.diaChiThuongTru, relationship: payload.relationship ?? payload.quanHe, startDate: payload.startDate ?? payload.ngayVao };
  const required = ["name", "phone", "identity", "birthDate", "gender", "address", "relationship", "startDate"];
  if (required.some((k) => typeof values[k] !== "string" || !values[k].trim())) throw fail(422, "Thiếu thông tin tùy thân bắt buộc của người ở cùng", "INVALID_CO_TENANT_PROPOSAL");
  for (const key of required) values[key] = values[key].trim();
  values.phone = normalize(values.phone); values.identity = normalize(values.identity);
  if (values.name.length > 100 || !/^\d{9,15}$/.test(values.phone) || !/^[A-Z0-9]{3,50}$/.test(values.identity) || values.address.length > 255 || values.relationship.length > 80 || !["NAM", "NU", "KHAC"].includes(values.gender)) throw fail(400, "Thông tin hồ sơ không đúng định dạng hoặc độ dài", "INVALID_CO_TENANT_FIELDS");
  if (!validDate(values.birthDate) || values.birthDate > today || !validDate(values.startDate) || (!allowPastStart && values.startDate < today) || values.birthDate > values.startDate) throw fail(400, "Ngày sinh hoặc ngày vào không hợp lệ", "INVALID_CO_TENANT_DATE");
  for (const key of ["note", "content"]) if (payload[key] != null && (typeof payload[key] !== "string" || payload[key].length > 1000)) throw fail(400, "Ghi chú tối đa 1000 ký tự", "INVALID_CO_TENANT_NOTE");
  if (payload.contractId != null && (typeof payload.contractId !== "string" || !payload.contractId)) throw ownership.notFoundError();
  return values;
}
function currentWhere(tenantId, today = businessDate()) {
  return { ma_khach_thue: tenantId, trang_thai: { [Op.in]: activeStates }, ngay_bat_dau: { [Op.lte]: today }, ngay_ket_thuc: { [Op.gte]: today } };
}
async function currentContracts(tenantId, transaction) {
  return HopDong.findAll({ where: currentWhere(tenantId), order: [["ngay_bat_dau", "DESC"], ["ma_hop_dong", "ASC"]], transaction });
}
async function pendingForRoom(roomId, transaction, excludeId) {
  const details = await DeXuatBanCungPhong.findAll({ where: { ma_phong: roomId }, ...locked(transaction) });
  if (!details.length) return [];
  const requests = await YeuCau.findAll({ where: { ma_yeu_cau: { [Op.in]: details.map((r) => r.ma_yeu_cau), ...(excludeId ? { [Op.ne]: excludeId } : {}) }, trang_thai: "CHO_XU_LY", loai_yeu_cau: "DE_XUAT_BAN_CUNG_PHONG" }, ...locked(transaction) });
  const ids = new Set(requests.map((r) => r.ma_yeu_cau));
  return details.filter((r) => ids.has(r.ma_yeu_cau));
}
async function roomState(room, transaction, excludeId) {
  if (!room) throw ownership.notFoundError();
  // Future approved arrivals are already DANG_O rows; count once, not twice.
  const members = await ThanhVienPhong.findAll({ where: { ma_phong: room.ma_phong, trang_thai_cu_tru: "DANG_O" }, ...locked(transaction) });
  const contracts = await HopDong.findAll({ where: { ma_phong: room.ma_phong, trang_thai: { [Op.in]: activeStates } }, transaction });
  const tenants = contracts.length ? await KhachThue.findAll({ where: { ma_khach_thue: { [Op.in]: [...new Set(contracts.map((c) => c.ma_khach_thue))] } }, transaction }) : [];
  const pending = await pendingForRoom(room.ma_phong, transaction, excludeId);
  const occupants = tenants.length + members.length;
  return { members, tenants, pending, currentOccupants: occupants, availablePlaces: Math.max(0, Number(room.so_nguoi_toi_da) - occupants) };
}
function assertCapacityAndUniqueness(room, state, candidate) {
  if (!state.availablePlaces) throw fail(409, "Phòng đã đủ người", "ROOM_CAPACITY_REACHED");
  if ([...state.tenants, ...state.members].some((r) => normalize(r.so_dien_thoai) === candidate.phone || (normalize(r.cccd_giay_to) && normalize(r.cccd_giay_to) === candidate.identity))) throw fail(409, "Người được đề xuất đã có trong phòng", "CO_TENANT_ALREADY_RESIDENT");
  if (state.pending.some((r) => normalize(r.so_dien_thoai_nguoi_de_xuat) === candidate.phone || normalize(r.cccd_giay_to) === candidate.identity)) throw fail(409, "Đề xuất trùng đang chờ xử lý", "CO_TENANT_PROPOSAL_PENDING");
}
function memberView(row, full = false) {
  return { ma_thanh_vien_phong: row.ma_thanh_vien_phong, ho_ten: row.ho_ten, so_dien_thoai: full ? row.so_dien_thoai : privacy.maskDocument(row.so_dien_thoai), cccd_giay_to: full ? row.cccd_giay_to : privacy.maskDocument(row.cccd_giay_to), ma_phong: row.ma_phong, ma_hop_dong: row.ma_hop_dong, ngay_vao: row.ngay_vao, ngay_roi: row.ngay_roi, trang_thai_cu_tru: row.trang_thai_cu_tru, quan_he: row.quan_he, gioi_tinh: row.gioi_tinh, ...(full ? { ngay_sinh: row.ngay_sinh, dia_chi_thuong_tru: row.dia_chi_thuong_tru } : {}) };
}
async function list(user) {
  let where;
  if (user.vai_tro === "KHACH_THUE") where = { ma_hop_dong: { [Op.in]: (await currentContracts(user.ma_khach_thue)).map((c) => c.ma_hop_dong) } };
  else {
    const buildings = await ownership.getOwnedBuildingIds(user);
    const rooms = await PhongTro.findAll({ where: { ma_can: { [Op.in]: buildings } }, attributes: ["ma_phong"] });
    where = { ma_phong: { [Op.in]: rooms.map((r) => r.ma_phong) } };
  }
  return (await ThanhVienPhong.findAll({ where, order: [["ngay_vao", "DESC"], ["ma_thanh_vien_phong", "ASC"]] })).map((r) => memberView(r));
}
async function getMember(id, user) {
  await ownership.assertOwned(user, "coTenant", id);
  const member = await ThanhVienPhong.findByPk(id);
  if (!member) throw ownership.notFoundError();
  return memberView(member, true);
}
async function updateMember(id, body, user) {
  return sequelize.transaction(async (transaction) => {
    await ownership.assertOwned(user, "coTenant", id, { transaction });
    const member = await ThanhVienPhong.findByPk(id, locked(transaction));
    if (!member) throw ownership.notFoundError();
    if (Object.keys(body).some((k) => !["status", "leaveDate"].includes(k)) || body.status !== "DA_ROI" || !validDate(body.leaveDate) || body.leaveDate < member.ngay_vao) throw fail(400, "Ngày rời hoặc trạng thái không hợp lệ", "INVALID_CO_TENANT_DEPARTURE");
    await member.update({ trang_thai_cu_tru: "DA_ROI", ngay_roi: body.leaveDate }, { transaction });
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "CO_TENANT_UPDATED", entityType: "ThanhVienPhong", entityId: id, after: { status: "DA_ROI" } });
    return memberView(member);
  });
}
async function context(user) {
  const contracts = [];
  for (const c of await currentContracts(user.ma_khach_thue)) {
    const room = await PhongTro.findByPk(c.ma_phong), building = room && await CanTro.findByPk(room.ma_can);
    if (!room || !building) continue;
    const state = await roomState(room);
    contracts.push({ contractId: c.ma_hop_dong, roomId: room.ma_phong, roomName: room.so_phong, buildingName: building.ten_can, capacity: room.so_nguoi_toi_da, currentOccupants: state.currentOccupants, availablePlaces: state.availablePlaces, eligible: state.availablePlaces > 0 && room.trang_thai === "DANG_THUE", reasonCode: state.availablePlaces ? null : "ROOM_CAPACITY_REACHED" });
  }
  const requests = await YeuCau.findAll({ where: { ma_khach_thue: user.ma_khach_thue, loai_yeu_cau: "DE_XUAT_BAN_CUNG_PHONG" }, order: [["ngay_gui", "DESC"]] });
  const proposals = [];
  for (const r of requests) {
    const d = await DeXuatBanCungPhong.findByPk(r.ma_yeu_cau);
    if (d) proposals.push({ requestId: r.ma_yeu_cau, roomId: d.ma_phong, name: d.ho_ten_nguoi_de_xuat, identityNumber: privacy.maskDocument(d.cccd_giay_to), startDate: d.ngay_bat_dau_o, status: r.trang_thai, rejectionReason: d.ly_do_tu_choi || r.ly_do_xu_ly || null });
  }
  return { today: businessDate(), contracts, proposals, members: await list(user) };
}
async function propose(tenantId, payload, actorId) {
  const candidate = validateProposal(payload);
  const result = await sequelize.transaction(async (transaction) => {
    const contract = await HopDong.findOne({ where: { ...currentWhere(tenantId), ...(payload.contractId ? { ma_hop_dong: payload.contractId } : {}) }, order: [["ngay_bat_dau", "DESC"], ["ma_hop_dong", "ASC"]], ...locked(transaction) });
    if (!contract) throw ownership.notFoundError();
    const room = await PhongTro.findByPk(contract.ma_phong, locked(transaction));
    if (!room || room.trang_thai !== "DANG_THUE") throw fail(409, "Phòng chưa thể tiếp nhận đề xuất", "CO_TENANT_ROOM_UNAVAILABLE");
    assertCapacityAndUniqueness(room, await roomState(room, transaction), candidate);
    const request = await YeuCau.create({ loai_yeu_cau: "DE_XUAT_BAN_CUNG_PHONG", noi_dung: "Đề xuất người ở cùng", trang_thai: "CHO_XU_LY", ma_khach_thue: tenantId }, { transaction });
    await DeXuatBanCungPhong.create({ ma_yeu_cau: request.ma_yeu_cau, ma_phong: room.ma_phong, ho_ten_nguoi_de_xuat: candidate.name, so_dien_thoai_nguoi_de_xuat: candidate.phone, cccd_giay_to: candidate.identity, ngay_sinh: candidate.birthDate, gioi_tinh: candidate.gender, dia_chi_thuong_tru: candidate.address, quan_he: candidate.relationship, ngay_bat_dau_o: candidate.startDate, noi_dung_bo_sung: payload.note || null }, { transaction });
    await writeAuditLog({ transaction, actorId, action: "CO_TENANT_PROPOSED", entityType: "DeXuatBanCungPhong", entityId: request.ma_yeu_cau, after: { roomId: room.ma_phong, contractId: contract.ma_hop_dong } });
    return { request: { ma_yeu_cau: request.ma_yeu_cau, trang_thai: "CHO_XU_LY" }, roomId: room.ma_phong };
  });
  // UC-08 E5/AC3: failure here cannot roll back the committed proposal.
  try {
    const owner = await ownership.getLandlordAccountForRoom(result.roomId);
    if (!owner) throw Error("Missing notice recipient");
    await notification.createIdempotent({ ma_tai_khoan: owner, loai_thong_bao: "YEU_CAU", noi_dung: "Có đề xuất người ở cùng chờ xử lý.", thoi_diem_tao: new Date(), khoa_su_kien: "YEU_CAU_MOI:" + result.request.ma_yeu_cau });
  } catch (_) { privacy.logPrivateFailure("CO_TENANT_NOTICE_FAILED"); }
  return { request: result.request };
}
// Shared decisions use the same contract -> room -> request order as POST.
async function lockProposalContext(id, transaction) {
  const row = await YeuCau.findByPk(id, { transaction }), d = await DeXuatBanCungPhong.findByPk(id, { transaction });
  if (!row || !d) throw ownership.notFoundError();
  await HopDong.findOne({ where: { ma_khach_thue: row.ma_khach_thue, ma_phong: d.ma_phong, trang_thai: { [Op.in]: activeStates } }, order: [["ngay_bat_dau", "DESC"], ["ma_hop_dong", "ASC"]], ...locked(transaction) });
  await PhongTro.findByPk(d.ma_phong, locked(transaction));
}
async function approve(request, transaction, actorId) {
  // Approval-only input, not an additional persisted YeuCau attribute.
  const options = { startDate: request.coTenantStartDate };
  const proposal = await DeXuatBanCungPhong.findByPk(request.ma_yeu_cau, locked(transaction));
  if (!proposal) throw ownership.notFoundError();
  const required = ["ho_ten_nguoi_de_xuat", "so_dien_thoai_nguoi_de_xuat", "cccd_giay_to", "ngay_sinh", "gioi_tinh", "dia_chi_thuong_tru", "quan_he", "ngay_bat_dau_o"];
  if (required.some((k) => !proposal[k])) throw fail(400, "Hồ sơ đề xuất chưa đủ thông tin", "CO_TENANT_IDENTITY_INCOMPLETE");
  const candidate = validateProposal({ name: proposal.ho_ten_nguoi_de_xuat, phone: proposal.so_dien_thoai_nguoi_de_xuat, identityNumber: proposal.cccd_giay_to, birthDate: proposal.ngay_sinh, gender: proposal.gioi_tinh, permanentAddress: proposal.dia_chi_thuong_tru, relationship: proposal.quan_he, startDate: options.startDate ?? proposal.ngay_bat_dau_o });
  const contract = await HopDong.findOne({ where: { ...currentWhere(request.ma_khach_thue), ma_phong: proposal.ma_phong }, order: [["ngay_bat_dau", "DESC"], ["ma_hop_dong", "ASC"]], ...locked(transaction) });
  if (!contract) throw fail(409, "Hợp đồng không còn hiệu lực", "ACTIVE_CONTRACT_NOT_FOUND");
  const room = await PhongTro.findByPk(proposal.ma_phong, locked(transaction));
  assertCapacityAndUniqueness(room, await roomState(room, transaction, request.ma_yeu_cau), candidate);
  const member = await ThanhVienPhong.create({ ho_ten: candidate.name, so_dien_thoai: candidate.phone, cccd_giay_to: candidate.identity, ngay_sinh: candidate.birthDate, gioi_tinh: candidate.gender, dia_chi_thuong_tru: candidate.address, quan_he: candidate.relationship, ngay_vao: candidate.startDate, trang_thai_cu_tru: "DANG_O", ma_phong: proposal.ma_phong, ma_hop_dong: contract.ma_hop_dong }, { transaction });
  await proposal.update({ ngay_bat_dau_o: candidate.startDate, nguoi_xu_ly_id: actorId, ngay_xu_ly: new Date() }, { transaction });
  return member;
}
async function getProposal(id, user) {
  await ownership.assertOwned(user, "request", id);
  const request = await YeuCau.findByPk(id), proposal = request?.loai_yeu_cau === "DE_XUAT_BAN_CUNG_PHONG" && await DeXuatBanCungPhong.findByPk(id);
  if (!proposal) throw ownership.notFoundError();
  const full = user.vai_tro === "CHU_TRO";
  const contract = await HopDong.findOne({ where: { ma_khach_thue: request.ma_khach_thue, ma_phong: proposal.ma_phong }, order: [["ngay_bat_dau", "DESC"], ["ma_hop_dong", "ASC"]] });
  const room = await PhongTro.findByPk(proposal.ma_phong), state = room && await roomState(room);
  return { requestId: id, status: request.trang_thai, rejectionReason: proposal.ly_do_tu_choi || request.ly_do_xu_ly || null, name: proposal.ho_ten_nguoi_de_xuat, phone: full ? proposal.so_dien_thoai_nguoi_de_xuat : privacy.maskDocument(proposal.so_dien_thoai_nguoi_de_xuat), identityNumber: full ? proposal.cccd_giay_to : privacy.maskDocument(proposal.cccd_giay_to), gender: proposal.gioi_tinh, relationship: proposal.quan_he, startDate: proposal.ngay_bat_dau_o, ...(full ? { birthDate: proposal.ngay_sinh, permanentAddress: proposal.dia_chi_thuong_tru } : {}), contract: contract && { id: contract.ma_hop_dong, status: contract.trang_thai }, room: room && { id: room.ma_phong, code: room.so_phong, currentOccupants: state.currentOccupants, capacity: room.so_nguoi_toi_da } };
}
module.exports = { normalize, validDate, validateProposal, assertCapacityAndUniqueness, memberView, currentContracts, list, getMember, updateMember, context, propose, approve, getProposal, lockProposalContext };
