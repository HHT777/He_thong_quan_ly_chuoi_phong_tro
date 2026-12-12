const { Op, Transaction } = require("sequelize");
const sequelize = require("../config/database");
const { TaiKhoan, KhachThue, HopDong, TienCoc } = require("../models");
const { writeAuditLog } = require("./auditLog.service");
const { assertOwned } = require("./ownership.service");
const lockTasks = require("./accountLockTask.service");
const ownerUser = (actorId) => ({ vai_tro: "CHU_TRO", ma_tai_khoan: actorId });

const ACTIVE_CONTRACT_STATES = Object.freeze(["DANG_HIEU_LUC", "SAP_HET_HAN"]);
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });

function accountDto(account) {
  return {
    ma_tai_khoan: account.ma_tai_khoan,
    ten_dang_nhap: account.ten_dang_nhap,
    vai_tro: account.vai_tro,
    trang_thai: account.trang_thai,
    bat_buoc_doi_mat_khau: account.bat_buoc_doi_mat_khau,
  };
}

function usernameFor(tenant) {
  const username = String(tenant?.so_dien_thoai || "").trim();
  if (!username || username.length > 15) {
    throw fail(422, "INVALID_TENANT_PHONE", "Số điện thoại khách thuê không hợp lệ để làm tên đăng nhập");
  }
  return username;
}

async function requireRentalEligibility(tenantId, transaction) {
  const contract = await HopDong.findOne({
    where: {
      ma_khach_thue: tenantId,
      trang_thai: { [Op.in]: ACTIVE_CONTRACT_STATES },
    },
    order: [["ngay_bat_dau", "DESC"]],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!contract) {
    throw fail(422, "ACTIVE_CONTRACT_REQUIRED", "Khách thuê chưa có hợp đồng hiệu lực");
  }
  const deposit = await TienCoc.findOne({
    where: { ma_hop_dong: contract.ma_hop_dong },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!deposit) {
    throw fail(422, "DEPOSIT_RECORD_REQUIRED", "Hợp đồng chưa có hồ sơ tiền cọc");
  }
  if (deposit.trang_thai !== "DA_NHAN") {
    throw fail(422, "DEPOSIT_NOT_RECEIVED", "Chỉ cấp/mở tài khoản khi tiền cọc đã nhận");
  }
  return { contract, deposit };
}

async function createWithinTransaction(tenantId, transaction, actorId) {
  await assertOwned(ownerUser(actorId), "tenant", tenantId, { transaction });
  const tenant = await KhachThue.findByPk(tenantId, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!tenant) throw fail(404, "TENANT_NOT_FOUND", "Khách thuê không tồn tại");
  if (tenant.ma_tai_khoan) throw fail(409, "TENANT_ACCOUNT_EXISTS", "Khách thuê đã có tài khoản");
  await requireRentalEligibility(tenant.ma_khach_thue, transaction);
  const username = usernameFor(tenant);
  if (await TaiKhoan.findOne({ where: { ten_dang_nhap: username }, transaction, lock: transaction.LOCK.UPDATE })) {
    throw fail(409, "ACCOUNT_EXISTS", "Tài khoản đã tồn tại");
  }
  const account = await TaiKhoan.create({
    ten_dang_nhap: username,
    mat_khau: "1",
    vai_tro: "KHACH_THUE",
    trang_thai: "HOAT_DONG",
    bat_buoc_doi_mat_khau: false,
  }, { transaction });
  await tenant.update({ ma_tai_khoan: account.ma_tai_khoan }, { transaction });
  if (actorId) await writeAuditLog({ transaction, actorId, action: "TENANT_ACCOUNT_CREATED", entityType: "TaiKhoan", entityId: account.ma_tai_khoan, after: accountDto(account) });
  return accountDto(account);
}

async function create(tenantId, actorId) {
  return sequelize.transaction((transaction) => createWithinTransaction(tenantId, transaction, actorId));
}

function assertTenantRole(account) {
  if (account.vai_tro !== "KHACH_THUE") {
    throw fail(403, "TENANT_ACCOUNT_REQUIRED", "Chỉ được thao tác tài khoản khách thuê");
  }
  return account;
}

async function requireTenantAccount(accountId, transaction) {
  const tenant = await KhachThue.findOne({
    where: { ma_tai_khoan: accountId }, transaction, lock: transaction.LOCK.UPDATE,
  });
  const account = await TaiKhoan.findByPk(accountId, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!account) throw fail(404, "ACCOUNT_NOT_FOUND", "Tài khoản không tồn tại");
  assertTenantRole(account);
  if (!tenant) throw fail(409, "TENANT_PROFILE_REQUIRED", "Tài khoản khách thuê chưa liên kết hồ sơ khách thuê");
  return { account, tenant };
}

async function checkLock(user, accountId, tenant, transaction) {
  await lockTasks.assertTaskOwner(user, accountId, transaction);
  if (await lockTasks.hasActiveContract(tenant.ma_khach_thue, transaction)) {
    throw fail(409, "ACCOUNT_HAS_ACTIVE_CONTRACT", "Không thể khóa tài khoản còn hợp đồng hiệu lực");
  }
  return lockTasks.warnings(tenant.ma_khach_thue, transaction);
}

async function previewLock(accountId, actorId) {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const user = ownerUser(actorId);
    await assertOwned(user, "account", accountId, { transaction, requireDraftOwner: true });
    const { tenant } = await requireTenantAccount(accountId, transaction);
    await assertOwned(user, "account", accountId, { transaction, requireDraftOwner: true });
    return { warnings: await checkLock(user, accountId, tenant, transaction) };
  });
}

async function updateStatus(accountId, status, actorId, options = {}) {
  if (!["HOAT_DONG", "DA_KHOA"].includes(status)) {
    throw fail(422, "INVALID_ACCOUNT_STATUS", "Trạng thái tài khoản không hợp lệ");
  }
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const user = ownerUser(actorId);
    await assertOwned(user, "account", accountId, { transaction, requireDraftOwner: true });
    const { account, tenant } = await requireTenantAccount(accountId, transaction);
    await assertOwned(user, "account", accountId, { transaction, requireDraftOwner: true });
    if (account.trang_thai === status) {
      throw fail(409, "ACCOUNT_STATUS_UNCHANGED", `Tài khoản đã ở trạng thái ${status}`);
    }
    let warnings = [];
    const reason = typeof options.reason === "string" ? options.reason.trim() : "";
    if (status === "HOAT_DONG") await requireRentalEligibility(tenant.ma_khach_thue, transaction);
    else {
      warnings = await checkLock(user, accountId, tenant, transaction);
      if (warnings.length && (options.confirmed !== true || !reason || reason.length > 1000)) {
        throw Object.assign(fail(409, "ACCOUNT_LOCK_CONFIRMATION_REQUIRED", "Cần xác nhận cảnh báo và ghi lý do khóa (tối đa 1000 ký tự)"), { details: { warnings } });
      }
      await lockTasks.close(accountId, "DA_KHOA", transaction);
    }
    const before = accountDto(account);
    const previousCutoff = account.phien_hop_le_tu?.getTime() ?? 0;
    const cutoff = new Date(Math.max(Date.now(), previousCutoff + 1));
    await account.update({ trang_thai: status, phien_hop_le_tu: cutoff }, { transaction });
    await writeAuditLog({ transaction, actorId, action: status === "DA_KHOA" ? "ACCOUNT_LOCKED" : "ACCOUNT_UNLOCKED", entityType: "TaiKhoan", entityId: accountId,
      before: { ...before, phienHopLeTu: previousCutoff ? new Date(previousCutoff) : null },
      reason: warnings.length ? reason : undefined, after: { ...accountDto(account),
        phienHopLeTu: cutoff, ...(warnings.length ? { warnings } : {}) } });
    return accountDto(account);
  });
}

async function resetPassword(tenantId, actorId) {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const user = ownerUser(actorId);
    await assertOwned(user, "tenant", tenantId, { transaction, requireDraftOwner: true });
    const tenant = await KhachThue.findByPk(tenantId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!tenant?.ma_tai_khoan) throw fail(404, "ACCOUNT_NOT_FOUND", "Tài khoản khách thuê không tồn tại");
    await assertOwned(user, "tenant", tenantId, { transaction, requireDraftOwner: true });
    const { account } = await requireTenantAccount(tenant.ma_tai_khoan, transaction);
    const cutoff = require("./auth.service").nextSessionCutoff(account);
    await account.update({ mat_khau: "1", bat_buoc_doi_mat_khau: true, phien_hop_le_tu: cutoff }, { transaction });
    await writeAuditLog({ transaction, actorId, action: "ACCOUNT_PASSWORD_RESET", entityType: "TaiKhoan", entityId: account.ma_tai_khoan, after: { reset: true, forcePasswordChange: true, phienHopLeTu: cutoff } });
    return { reset: true, account: accountDto(account) };
  });
}

module.exports = {
  ACTIVE_CONTRACT_STATES,
  accountDto,
  usernameFor,
  requireRentalEligibility,
  createWithinTransaction,
  create,
  assertTenantRole,
  requireTenantAccount,
  updateStatus,
  previewLock,
  resetPassword,
};
