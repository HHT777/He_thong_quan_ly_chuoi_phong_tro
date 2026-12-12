const { Transaction } = require("sequelize");
const db = require("../config/database");
const { KhachThue, HopDong, PhongTro, CanTro } = require("../models");
const { getLandlordProfile, notFoundError } = require("./ownership.service");

function publicTenant(tenant) {
  const { ma_chu_tro_tao: _creator, ...profile } = tenant.get({ plain: true });
  return profile;
}

async function create(user, data) {
  const owner = await getLandlordProfile(user);
  return publicTenant(await KhachThue.create({ ...data, ma_chu_tro_tao: owner.ma_chu_tro }));
}

async function lockForMutation(user, tenantId, transaction) {
  const owner = await getLandlordProfile(user, transaction);
  const tenant = await KhachThue.unscoped().findByPk(tenantId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!tenant) throw notFoundError();

  const contracts = await HopDong.findAll({
    where: { ma_khach_thue: tenantId }, attributes: ["ma_phong"],
    order: [["ma_hop_dong", "ASC"]], raw: true, transaction, lock: transaction.LOCK.SHARE,
  });
  if (!contracts.length) {
    if (tenant.ma_chu_tro_tao !== owner.ma_chu_tro) throw notFoundError();
    return { tenant, hasContracts: false };
  }

  const roomIds = [...new Set(contracts.map((contract) => contract.ma_phong))];
  const ownedRooms = await PhongTro.count({
    where: { ma_phong: roomIds }, transaction,
    include: [{ model: CanTro, as: "canTro", attributes: [], required: true, where: { ma_chu_tro: owner.ma_chu_tro } }],
  });
  if (!ownedRooms) throw notFoundError();
  if (ownedRooms !== roomIds.length) {
    throw Object.assign(new Error("Hồ sơ khách thuê có hợp đồng ngoài phạm vi chỉnh sửa."), { status: 409, code: "CUSTOMER_SHARED" });
  }
  return { tenant, hasContracts: true };
}

const withProfileLock = (work) => db.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, work);

async function update(user, tenantId, data) {
  return withProfileLock(async (transaction) => {
    const { tenant } = await lockForMutation(user, tenantId, transaction);
    await tenant.update(data, { transaction });
    return publicTenant(tenant);
  });
}

async function remove(user, tenantId) {
  return withProfileLock(async (transaction) => {
    const { tenant, hasContracts } = await lockForMutation(user, tenantId, transaction);
    if (hasContracts) throw { status: 409, message: "Không thể xóa khách thuê đã có lịch sử hợp đồng" };
    await tenant.destroy({ transaction });
  });
}

module.exports = { create, update, remove };
