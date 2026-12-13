const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const db = require("../src/config/database");
const { approvedTestTarget } = require("../src/config/testDatabaseSafety");
const { TienCoc, TaiKhoan, BienBanTraPhong, GiaoDichHoanCoc } = require("../src/models");
const { integration, login, createFreshRental } = require("./helpers/integration-api");

test("D69 read-only deposit report distinguishes four mismatches from valid refunds", async () => {
  approvedTestTarget(process.env, process.env.DB_NAME);
  const sql = fs.readFileSync(path.resolve(__dirname, "../../docs/deposit-consistency-report.sql"), "utf8");
  assert.match(sql, /^WITH\b/i);
  assert.doesNotMatch(sql, /\b(?:INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE)\b/i);
  const owner = await login(integration.landlord);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const [seedRows] = await db.query(sql);
  const fixtureIds = new Map();

  const cases = [
    { label: "legacy-full-open", status: "DA_NHAN", stored: 2500000 },
    { label: "ledger-full-open", status: "DA_NHAN", stored: 0, ledger: [1000000, 1500000], allowance: 2500000 },
    { label: "closed-too-short", status: "DA_HOAN", stored: 1000000 },
    { label: "over-settlement", status: "DA_HOAN", stored: 2000000, allowance: 1900000 },
    { label: "legacy-correct", status: "DA_HOAN", stored: 2000000, deducted: 500000 },
    { label: "settled-correct", status: "DA_HOAN", stored: 2000000, ledger: [2000000], allowance: 2000000, deducted: 500000 },
    { label: "partial-correct", status: "DA_NHAN", stored: 500000 },
  ];
  const rentals = [];
  for (const item of cases) rentals.push(await createFreshRental(owner, `d69-${item.label}`, { createAccount: false }));
  const transaction = await db.transaction();
  try {
    for (const [index, item] of cases.entries()) {
      const contractId = rentals[index].contract.ma_hop_dong;
      const deposit = await TienCoc.findOne({ where: { ma_hop_dong: contractId }, transaction });
      fixtureIds.set(deposit.ma_tien_coc, item.label);
      await deposit.update({
        trang_thai: item.status, so_tien_da_hoan: item.stored, so_tien_da_khau_tru: item.deducted || 0,
      }, { transaction });
      if (item.allowance !== undefined) {
        const report = await BienBanTraPhong.create({
          ma_hop_dong: contractId, ngay_kiem_tra: "2026-11-15", tinh_trang_phong: "D69 fixture",
          tong_khoan_khau_tru: 2500000 - item.allowance, so_tien_coc_duoc_hoan: item.allowance,
          nguoi_lap_id: actor.ma_tai_khoan,
        }, { transaction });
        for (const amount of item.ledger || []) {
          await GiaoDichHoanCoc.create({
            ma_bien_ban_tra_phong: report.ma_bien_ban, ma_tien_coc: deposit.ma_tien_coc,
            ngay_hoan: "2026-11-15", so_tien: amount, nguoi_ghi_nhan_id: actor.ma_tai_khoan, khoa_chong_trung: randomUUID(),
          }, { transaction });
        }
      }
    }

    const [rows] = await db.query(sql, { transaction });
    const hits = Object.fromEntries(rows.filter((row) => fixtureIds.has(row.maTienCoc)).map((row) => [
      fixtureIds.get(row.maTienCoc),
      [row.daHoanDuChuaChot, row.daChotHoanThieu, row.giaoDichLonHonTong, row.vuotMucHoan].map(Number),
    ]));
    assert.deepEqual(hits, {
      "legacy-full-open": [1, 0, 0, 0],
      "ledger-full-open": [1, 0, 1, 0],
      "closed-too-short": [0, 1, 0, 0],
      "over-settlement": [0, 0, 0, 1],
    });
    assert.equal(rows.length, seedRows.length + 4);
    console.log("[D69 deposit report]", JSON.stringify({ seedFindings: seedRows.length, fixtureRows: cases.length, fixtureFindings: Object.keys(hits).length }));
  } finally {
    await transaction.rollback();
  }
});
