const { Op } = require("sequelize");
const { TienCoc, HopDong, KhachThue, PhongTro } = require("../models");
const db = require("../config/database");
const { assertOwned, getOwnedBuildingIds, notFoundError } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");

const allowedUpdates = {
  CHUA_NHAN: ["CHUA_NHAN", "DA_NHAN"],
  DA_NHAN: ["DA_NHAN", "DA_HOAN", "DA_KHAU_TRU_MOT_PHAN", "DA_KHAU_TRU_TOAN_BO"],
  DA_KHAU_TRU_MOT_PHAN: ["DA_KHAU_TRU_MOT_PHAN", "DA_HOAN", "DA_KHAU_TRU_TOAN_BO"],
};
const invalidState = () => Object.assign(new Error("Trạng thái tiền cọc không cho phép thao tác này"), {
  status: 409, code: "INVALID_DEPOSIT_STATE",
});
const invalidAmount = (message) => Object.assign(new Error(message), { status: 422 });

function cents(value) {
  const text = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw invalidAmount("Số tiền cọc phải có tối đa hai chữ số thập phân");
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function moneyValue(value) {
  const decimal = `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
  const number = Number(decimal);
  return String(number).includes("e") || cents(number) !== value ? decimal : number;
}

function depositSnapshot(row) {
  const { trang_thai, ngay_nhan_coc, so_tien_coc, so_tien_da_hoan, so_tien_da_khau_tru } = row;
  return { trang_thai, ngay_nhan_coc, so_tien_coc, so_tien_da_hoan, so_tien_da_khau_tru };
}

function auditDeposit(action, row, requester, transaction, before) {
  return writeAuditLog({
    transaction, actorId: requester.ma_tai_khoan, action, entityType: "TienCoc",
    entityId: row.ma_tien_coc, before, after: depositSnapshot(row),
  });
}

async function applyChange(id, requester, action, patchFor) {
  return db.transaction(async (transaction) => {
    const locked = await TienCoc.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!locked) throw notFoundError();
    await assertOwned(requester, "deposit", id, { transaction });
    const patch = patchFor(locked);
    const before = depositSnapshot(locked);
    // The legacy success response includes the contract relationship.
    const row = await TienCoc.findByPk(id, { transaction, include: [{ model: HopDong, as: "hopDong" }] });
    await row.update(patch, { transaction });
    await auditDeposit(action, row, requester, transaction, before);
    return row;
  });
}

class TienCocService {
  async createDatCoc(data, requester) {
    return db.transaction(async (transaction) => {
      const contract = await HopDong.findByPk(data.ma_hop_dong, { transaction, lock: transaction.LOCK.UPDATE });
      if (!contract) throw notFoundError();
      await assertOwned(requester, "contract", data.ma_hop_dong, { transaction });
      if (contract.trang_thai === "DA_THANH_LY") throw invalidState();
      if (await TienCoc.findOne({ where: { ma_hop_dong: data.ma_hop_dong }, transaction })) {
        throw { status: 409, message: "Hợp đồng đã có hồ sơ tiền cọc" };
      }
      const row = await TienCoc.create({
        ma_hop_dong: data.ma_hop_dong,
        so_tien_coc: data.so_tien_coc,
        ngay_nhan_coc: data.ngay_nhan_coc || null,
        trang_thai: data.ngay_nhan_coc ? "DA_NHAN" : "CHUA_NHAN",
        so_tien_da_hoan: 0,
        so_tien_da_khau_tru: 0,
      }, { transaction });
      await auditDeposit("DEPOSIT_CREATED", row, requester, transaction);
      return row;
    });
  }
  async getDatCocList(filters, pagination, requester) {
    const where = {};
    if (filters.trang_thai) where.trang_thai = filters.trang_thai;
    if (filters.ma_hop_dong) where.ma_hop_dong = filters.ma_hop_dong;
    const ownedBuildings = await getOwnedBuildingIds(requester);
    const { count, rows } = await TienCoc.findAndCountAll({
      where, limit: pagination.limit, offset: pagination.offset,
      include: [{ model: HopDong, as: "hopDong", required: true, include: [{ model: KhachThue, as: "khachThue" }, { model: PhongTro, as: "phongTro", required: true, where: { ma_can: { [Op.in]: ownedBuildings } } }] }],
      order: [["ma_tien_coc", "ASC"]],
    });
    return { count, total: count, data: rows };
  }
  async getDatCocById(id, requester) {
    await assertOwned(requester, "deposit", id);
    const row = await TienCoc.findByPk(id, { include: [{ model: HopDong, as: "hopDong" }] });
    if (!row) throw { status: 404, message: "Hồ sơ tiền cọc không tồn tại" };
    return row;
  }
  async updateDatCoc(id, data, requester) {
    return applyChange(id, requester, "DEPOSIT_UPDATED", (row) => {
      const state = data.trang_thai ?? row.trang_thai;
      if (!allowedUpdates[row.trang_thai]?.includes(state)) throw invalidState();
      const face = cents(row.so_tien_coc);
      const refunded = cents(data.so_tien_da_hoan ?? row.so_tien_da_hoan);
      const deducted = cents(data.so_tien_da_khau_tru ?? row.so_tien_da_khau_tru);
      if (refunded + deducted > face) throw invalidAmount("Tổng hoàn và khấu trừ vượt tiền cọc");
      const receivedOn = data.ngay_nhan_coc === undefined ? row.ngay_nhan_coc : data.ngay_nhan_coc;
      if (state === "CHUA_NHAN" ? receivedOn || refunded !== 0n || deducted !== 0n : !receivedOn) {
        throw invalidState();
      }
      if ((state === "DA_HOAN" && refunded !== face - deducted)
        || (state === "DA_KHAU_TRU_TOAN_BO" && deducted !== face)
        || (state !== "DA_HOAN" && refunded > 0n && refunded === face - deducted)) {
        throw invalidState();
      }
      return data;
    });
  }
  async confirmDeposit(id, requester) {
    return applyChange(id, requester, "DEPOSIT_CONFIRMED", (row) => {
      if (row.trang_thai !== "CHUA_NHAN") throw invalidState();
      return { trang_thai: "DA_NHAN", ngay_nhan_coc: row.ngay_nhan_coc || new Date() };
    });
  }
  async cancelDeposit(id, requester) {
    return applyChange(id, requester, "DEPOSIT_RETURNED", (row) => {
      if (!["DA_NHAN", "DA_KHAU_TRU_MOT_PHAN"].includes(row.trang_thai)) throw invalidState();
      return {
        trang_thai: "DA_HOAN",
        so_tien_da_hoan: moneyValue(cents(row.so_tien_coc) - cents(row.so_tien_da_khau_tru)),
      };
    });
  }
}
module.exports = new TienCocService();
