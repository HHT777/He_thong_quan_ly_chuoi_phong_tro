const sequelize = require("../config/database");
const { HopDong, PhongTro, ViPhamHopDong } = require("../models");
const { writeAuditLog } = require("./auditLog.service");
const ownership = require("./ownership.service");
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });

async function create(contractId, payload, actorId) {
  const content = String(payload.content || payload.noiDung || "").trim();
  const clause = String(payload.clause || payload.dieuKhoan || "").trim();
  if (!content || !clause) throw fail(422, "INVALID_CONTRACT_VIOLATION", "Nội dung và điều khoản liên quan là bắt buộc");
  const fine = payload.fine ?? payload.mucPhat ?? null;
  if (fine !== null && (!Number.isFinite(Number(fine)) || Number(fine) < 0)) throw fail(422, "INVALID_VIOLATION_FINE", "Mức phạt không hợp lệ");
  return sequelize.transaction(async (transaction) => {
    const contract = await HopDong.findByPk(contractId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!contract) throw ownership.notFoundError();
    await ownership.assertOwned({ vai_tro: "CHU_TRO", ma_tai_khoan: actorId }, "contract", contractId, { transaction });
    const row = await ViPhamHopDong.create({ noi_dung: content, dieu_khoan_lien_quan: clause, muc_phat: fine, ma_hop_dong: contractId }, { transaction });
    await writeAuditLog({ transaction, actorId, action: "CONTRACT_VIOLATION_RECORDED", entityType: "ViPhamHopDong", entityId: row.ma_vi_pham, after: { contractId, fine }, reason: content });
    return row;
  });
}
async function list(contractId, user) {
  const isOwner = user.vai_tro === "CHU_TRO";
  const contract = await HopDong.findOne({
    attributes: ["ma_hop_dong"],
    where: { ma_hop_dong: contractId, ...(!isOwner && { ma_khach_thue: user.ma_khach_thue }) },
    include: [
      ...(isOwner ? [{
        model: PhongTro, as: "phongTro", attributes: [], required: true,
        where: { ma_can: await ownership.getOwnedBuildingIds(user) },
      }] : []),
      { model: ViPhamHopDong, as: "viPhams" },
    ],
    order: [[{ model: ViPhamHopDong, as: "viPhams" }, "ngay_ghi_nhan", "DESC"]],
  });
  if (!contract) throw ownership.notFoundError();
  return contract.viPhams;
}
module.exports = { create, list };
