const { Op, Transaction } = require("sequelize");
const sequelize = require("../config/database");
const { YeuCau, YeuCauTraPhong, DeNghiHuyTraPhong, HopDong, PhongTro, KhachThue, BienBanTraPhong } = require("../models");
const { assertOwned, getOwnedBuildingIds, getLandlordAccountForRoom, notFoundError } = require("./ownership.service");
const { businessDate } = require("../utils/businessDate.util");
const { writeAuditLog } = require("./auditLog.service");
const { createIdempotent } = require("./notification.service");

const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const active = (contract) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(contract.trang_thai)
  && contract.ngay_bat_dau <= businessDate() && contract.ngay_ket_thuc >= businessDate();
const phaseStarted = (roomStatus, contractStatus, hasReport) =>
  roomStatus === "DANG_XU_LY_TRA_PHONG" || contractStatus === "DA_THANH_LY" || hasReport;
const canCancel = (action, requestStatus, proposalStatus) => ({
  withdraw: requestStatus === "CHO_XU_LY",
  propose: requestStatus === "DA_PHE_DUYET",
  decide: requestStatus === "DA_PHE_DUYET" && proposalStatus === "CHO_XU_LY",
})[action] === true;
const requiredReason = (reason, min) => {
  const value = typeof reason === "string" ? reason.trim() : "";
  if ((reason != null && typeof reason !== "string") || value.length < min || value.length > 1000) {
    throw fail(422, "INVALID_CANCELLATION_REASON", min ? `Nhập lý do từ ${min} đến 1000 ký tự` : "Lý do tối đa 1000 ký tự");
  }
  return value || null;
};
const publicProposal = (row) => ({
  id: row.ma_de_nghi, requestId: row.ma_yeu_cau, status: row.trang_thai,
  reason: row.ly_do_de_nghi, decisionReason: row.ly_do_xu_ly, createdAt: row.ngay_tao, decidedAt: row.ngay_xu_ly,
});

async function lockedRequest(user, id, transaction) {
  const request = await YeuCau.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!request || request.loai_yeu_cau !== "TRA_PHONG"
    || (user.vai_tro === "KHACH_THUE" && request.ma_khach_thue !== user.ma_khach_thue)) throw notFoundError();
  const detail = await YeuCauTraPhong.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!detail) throw notFoundError();
  const contract = await HopDong.findByPk(detail.ma_hop_dong, { transaction, lock: transaction.LOCK.UPDATE });
  if (!contract || contract.ma_khach_thue !== request.ma_khach_thue) throw notFoundError();
  await assertOwned(user, "contract", contract.ma_hop_dong, { transaction });
  const room = await PhongTro.findByPk(contract.ma_phong, { transaction, lock: transaction.LOCK.UPDATE });
  if (!room) throw notFoundError();
  if (phaseStarted(room.trang_thai, contract.trang_thai, false)
    || phaseStarted(room.trang_thai, contract.trang_thai, Boolean(await BienBanTraPhong.findOne({
      where: { ma_hop_dong: contract.ma_hop_dong }, attributes: ["ma_bien_ban"], transaction,
    })))) {
    throw fail(409, "MOVE_OUT_CANCELLATION_TOO_LATE", "Phòng đã vào xử lý trả phòng. Tiếp tục theo quy trình thanh lý.");
  }
  if (user.vai_tro === "KHACH_THUE" && !active(contract)) throw fail(409, "CONTRACT_NOT_ACTIVE", "Hợp đồng không còn hiệu lực.");
  return { request, room };
}

async function notify(accountId, type, id, content, transaction) {
  if (!accountId) return;
  await createIdempotent({ ma_tai_khoan: accountId, loai_thong_bao: type, noi_dung: content, khoa_su_kien: `${type}:${id}` }, { transaction });
}

function mutate(callback) {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, callback);
}

async function withdraw(user, id, body) {
  const reason = requiredReason(body?.reason, 0);
  return mutate(async (transaction) => {
    const { request, room } = await lockedRequest(user, id, transaction);
    if (request.trang_thai === "DA_PHE_DUYET") throw fail(409, "MOVE_OUT_USE_CANCELLATION_PROPOSAL", "Yêu cầu đã duyệt. Hãy gửi đề nghị hủy.");
    if (!canCancel("withdraw", request.trang_thai)) throw fail(409, "MOVE_OUT_WITHDRAWAL_NOT_PENDING", "Chỉ rút được yêu cầu đang chờ xử lý.");
    await request.update({ trang_thai: "DA_RUT", ly_do_xu_ly: reason }, { transaction });
    await notify(await getLandlordAccountForRoom(room.ma_phong, transaction), "RUT_YEU_CAU_TRA_PHONG", id, "Khách thuê đã rút yêu cầu trả phòng.", transaction);
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "MOVE_OUT_REQUEST_WITHDRAWN", entityType: "YeuCau", entityId: id,
      before: { status: "CHO_XU_LY" }, after: { status: "DA_RUT" }, reason });
    return { requestId: id, status: request.trang_thai };
  });
}

async function propose(user, id, body) {
  const reason = requiredReason(body?.reason, 10);
  return mutate(async (transaction) => {
    const { request, room } = await lockedRequest(user, id, transaction);
    if (!canCancel("propose", request.trang_thai)) throw fail(409, "MOVE_OUT_NOT_APPROVED", "Chỉ đề nghị hủy được yêu cầu đã duyệt.");
    let proposal;
    try {
      proposal = await DeNghiHuyTraPhong.create({ ma_yeu_cau: id, ly_do_de_nghi: reason }, { transaction });
    } catch (error) {
      if (error.name === "SequelizeUniqueConstraintError") throw fail(409, "MOVE_OUT_CANCELLATION_ALREADY_OPEN", "Yêu cầu đã có đề nghị hủy đang chờ.");
      throw error;
    }
    await notify(await getLandlordAccountForRoom(room.ma_phong, transaction), "DE_NGHI_HUY_TRA_PHONG", proposal.ma_de_nghi, "Có đề nghị hủy trả phòng cần xử lý.", transaction);
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "MOVE_OUT_CANCELLATION_PROPOSED", entityType: "DeNghiHuyTraPhong", entityId: proposal.ma_de_nghi,
      after: { requestId: id }, reason });
    return publicProposal(proposal);
  });
}

async function decide(user, proposalId, body) {
  if (!["approve", "reject"].includes(body?.decision)) throw fail(422, "INVALID_CANCELLATION_DECISION", "Chọn xác nhận hoặc từ chối đề nghị hủy.");
  const approved = body.decision === "approve";
  const reason = requiredReason(body.reason, approved ? 0 : 1);
  return mutate(async (transaction) => {
    const candidate = await DeNghiHuyTraPhong.findByPk(proposalId, { transaction });
    if (!candidate) throw notFoundError();
    const { request } = await lockedRequest(user, candidate.ma_yeu_cau, transaction);
    const proposal = await DeNghiHuyTraPhong.findByPk(proposalId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!canCancel("decide", request.trang_thai, proposal.trang_thai)) {
      throw fail(409, "MOVE_OUT_CANCELLATION_NOT_OPEN", "Đề nghị hủy đã đóng.");
    }
    await proposal.update({ trang_thai: approved ? "DA_PHE_DUYET" : "TU_CHOI", dang_mo: null,
      ly_do_xu_ly: reason, ngay_xu_ly: new Date(), nguoi_xu_ly_id: user.ma_tai_khoan }, { transaction });
    if (approved) await request.update({ trang_thai: "DA_RUT" }, { transaction });
    const tenant = await KhachThue.findByPk(request.ma_khach_thue, { transaction });
    for (const accountId of [tenant?.ma_tai_khoan, user.ma_tai_khoan]) {
      await notify(accountId, "KET_QUA_HUY_TRA_PHONG", proposalId, approved ? "Đề nghị hủy trả phòng đã được xác nhận." : "Đề nghị hủy trả phòng đã bị từ chối.", transaction);
    }
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: approved ? "MOVE_OUT_CANCELLATION_APPROVED" : "MOVE_OUT_CANCELLATION_REJECTED",
      entityType: "DeNghiHuyTraPhong", entityId: proposalId, after: { requestId: request.ma_yeu_cau, requestStatus: request.trang_thai }, reason });
    return publicProposal(proposal);
  });
}

async function listOwner(user, requestId) {
  const buildings = await getOwnedBuildingIds(user);
  const rows = await DeNghiHuyTraPhong.findAll({
    where: requestId ? { ma_yeu_cau: requestId } : { dang_mo: 1 },
    include: [{ model: YeuCauTraPhong, as: "moveOut", required: true, include: [{
      model: HopDong, as: "hopDong", required: true, include: [{
        model: PhongTro, as: "phongTro", required: true, where: { ma_can: buildings },
      }],
    }] }],
    order: [["ngay_tao", "DESC"], ["ma_de_nghi", "DESC"]],
  });
  return rows.map((row) => ({ ...publicProposal(row), roomName: row.moveOut.hopDong.phongTro.so_phong,
    approvedDate: row.moveOut.ngay_tra_da_duyet }));
}

async function attachTenantHistory(requests) {
  const ids = requests.filter((row) => row.loai_yeu_cau === "TRA_PHONG").map((row) => row.ma_yeu_cau);
  if (!ids.length) return requests;
  const rows = await YeuCauTraPhong.findAll({ where: { ma_yeu_cau: ids }, include: [{
    model: HopDong, as: "hopDong", include: [{ model: PhongTro, as: "phongTro" }],
  }] });
  const proposals = await DeNghiHuyTraPhong.findAll({ where: { ma_yeu_cau: { [Op.in]: ids } }, order: [["ngay_tao", "DESC"], ["ma_de_nghi", "DESC"]] });
  const states = new Map(rows.map((row) => [row.ma_yeu_cau, row]));
  const latest = new Map();
  for (const proposal of proposals) if (!latest.has(proposal.ma_yeu_cau)) latest.set(proposal.ma_yeu_cau, publicProposal(proposal));
  return requests.map((row) => {
    const detail = states.get(row.ma_yeu_cau);
    if (!detail?.hopDong) return row;
    const cancellation = latest.get(row.ma_yeu_cau) || null;
    const available = active(detail.hopDong) && detail.hopDong.phongTro?.trang_thai === "DANG_THUE";
    return { ...row, cancellation, canWithdraw: available && row.trang_thai === "CHO_XU_LY",
      canProposeCancellation: available && row.trang_thai === "DA_PHE_DUYET" && cancellation?.status !== "CHO_XU_LY" };
  });
}

async function expireOpen(request, actorId, reason, transaction) {
  const proposal = await DeNghiHuyTraPhong.findOne({ where: { ma_yeu_cau: request.ma_yeu_cau, dang_mo: 1 }, transaction, lock: transaction.LOCK.UPDATE });
  if (!proposal) return;
  await proposal.update({ trang_thai: "HET_HIEU_LUC", dang_mo: null, ngay_xu_ly: new Date(), nguoi_xu_ly_id: actorId, ly_do_xu_ly: reason }, { transaction });
  const tenant = await KhachThue.findByPk(request.ma_khach_thue, { transaction });
  for (const accountId of new Set([tenant?.ma_tai_khoan, actorId])) {
    await notify(accountId, "KET_QUA_HUY_TRA_PHONG", proposal.ma_de_nghi, reason, transaction);
  }
  await writeAuditLog({ transaction, actorId, action: "MOVE_OUT_CANCELLATION_EXPIRED", entityType: "DeNghiHuyTraPhong",
    entityId: proposal.ma_de_nghi, after: { requestId: request.ma_yeu_cau }, reason });
}

module.exports = { withdraw, propose, decide, listOwner, attachTenantHistory, expireOpen, canCancel, phaseStarted };
