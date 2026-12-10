const { createHash } = require("node:crypto");
const { Op } = require("sequelize");
const { ChiSoDien, ThayDongHoDien, LichSuChinhSuaChiSoDien, PhongTro, HopDong, ThanhToan, ChiTietThanhToan } = require("../models");
const { assertOwned } = require("./ownership.service");
const { validPeriod, rowPeriod, readingPeriod } = require("./periodLock.service");
const { parsePeriod, daysInMonth } = require("../utils/billingPeriod.util");
const { businessDate } = require("../utils/businessDate.util");
const { consumption } = require("./meterReplacement.service");

const confirmed = (row) => row.trang_thai_xac_nhan === "DA_XAC_NHAN";
const opening = (row) => row.loai_chi_so === "DAU_HOP_DONG" || (row.loai_chi_so === "CHUYEN_PHONG" && row.khoa_nghiep_vu.endsWith(":MOI"));
const round = (value) => Math.round(value * 1000) / 1000;
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const monthParts = (date) => ({ nam: date.getUTCFullYear(), thang: date.getUTCMonth() + 1 });
const boundary = (month) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1, -7));

function exceedsVariance(actual, expected, threshold) {
  return Math.abs(Math.round(actual * 1000) - Math.round(expected * 1000)) * 100 > Math.round(expected * 1000) * threshold;
}

function totalInput(input) {
  if (input === undefined || input === null) return null;
  const value = typeof input === "string" && /^\d+(?:\.\d{1,3})?$/.test(input) ? Number(input) : input;
  if (!Number.isFinite(value) || value < 0 || value > 999999999999 || round(value) !== value) {
    throw fail(422, "INVALID_TOTAL_METER_KWH", "Tổng kWh phải là số không âm với tối đa ba chữ số thập phân");
  }
  return value;
}

function billedKwh(description) {
  const label = String(description || "");
  const match = /^(?:\d+(?:\.\d+)? kWh đồng hồ cũ \+ \d+(?:\.\d+)? kWh đồng hồ mới = )?(\d+(?:\.\d+)?) kWh × [\d.,\s]+ đ\/kWh$/u.exec(label);
  return match ? Number(match[1]) : null;
}

function roomBreakdown(room, readings, previousPeriod, period, replacement, edits, occupied, billed) {
  const previous = readings.filter((row) => readingPeriod(row) === previousPeriod && confirmed(row)).at(-1);
  const current = readings.filter((row) => readingPeriod(row) === period);
  let baseline = previous == null ? null : Number(previous.chi_so_moi);
  let replacementUsed = false;
  let incomplete = false;
  let pending = false;
  let segments = 0;
  let kwh = 0;
  let oldMeterKwh = null;
  let newMeterKwh = null;
  for (const reading of current) {
    if (!confirmed(reading)) { pending = true; continue; }
    const value = Number(reading.chi_so_moi);
    if (opening(reading)) { baseline = value; continue; }
    const changed = replacement && !replacementUsed && (reading.loai_chi_so === "DINH_KY" || businessDate(reading.ngay_ghi_nhan) >= replacement.ngay_thay);
    if (baseline === null && (!changed || replacement.san_luong_cu_uoc_tinh == null)) {
      incomplete = true;
    } else {
      try {
        const segment = consumption(changed ? replacement : null, baseline, value);
        if (!Number.isFinite(segment.totalKwh) || segment.totalKwh < 0) incomplete = true;
        else {
          kwh += segment.totalKwh;
          segments += 1;
          if (changed) { oldMeterKwh = segment.oldKwh; newMeterKwh = segment.newKwh; }
          else if (replacementUsed && newMeterKwh != null) newMeterKwh += segment.totalKwh;
        }
      } catch (error) {
        if (error.code !== "INVALID_ELECTRICITY_AMOUNT") throw error;
        incomplete = true;
      }
    }
    if (changed) replacementUsed = true;
    baseline = value;
  }
  const status = pending ? "UNCONFIRMED"
    : !incomplete && segments ? "COMPLETE" : !current.length && !replacement && !occupied ? "VACANT" : "MISSING";
  return {
    roomId: room.ma_phong, roomName: room.so_phong, status, kwh: segments ? round(kwh) : null,
    replaced: Boolean(replacement), oldMeterKwh: oldMeterKwh == null ? null : round(oldMeterKwh),
    newMeterKwh: newMeterKwh == null ? null : round(newMeterKwh),
    edited: [previous, ...current].some((row) => row && confirmed(row) && edits.has(row.ma_chi_so)),
    billedKwh: billed ?? null, billedMismatch: status === "COMPLETE" && billed != null && Math.abs(kwh - billed) >= 0.001,
  };
}

async function getSuggestion(user, buildingId, period, meterInput, transaction) {
  if (!validPeriod(period)) throw fail(422, "INVALID_PERIOD", "Kỳ phải có định dạng YYYY-MM");
  const totalMeterKwh = totalInput(meterInput);
  await assertOwned(user, "building", buildingId, { transaction });
  const rooms = await PhongTro.findAll({ where: { ma_can: buildingId }, attributes: ["ma_phong", "so_phong"],
    order: [["so_phong", "ASC"], ["ma_phong", "ASC"]], transaction });
  const roomIds = rooms.map((row) => row.ma_phong);
  const { year, month } = parsePeriod(period);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  const next = new Date(Date.UTC(year, month, 1));
  const current = { nam: year, thang: month };
  const previousPeriod = rowPeriod(monthParts(previous));
  const [readings, replacements, occupants, bills] = await Promise.all([
    ChiSoDien.findAll({ where: { ma_phong: roomIds, da_xoa: false, [Op.or]: [
      { loai_chi_so: "DINH_KY", [Op.or]: [current, monthParts(previous)] },
      { loai_chi_so: { [Op.in]: ["DAU_HOP_DONG", "CHOT_TRA_PHONG", "CHUYEN_PHONG"] },
        ngay_ghi_nhan: { [Op.gte]: boundary(previous), [Op.lt]: boundary(next) } },
    ] }, order: [["ngay_ghi_nhan", "ASC"], ["ma_chi_so", "ASC"]], transaction }),
    ThayDongHoDien.findAll({ where: { ma_phong: roomIds, ...current }, transaction }),
    HopDong.findAll({ where: { ma_phong: roomIds, ngay_bat_dau: { [Op.lte]: `${period}-${daysInMonth(year, month)}` },
      ngay_ket_thuc: { [Op.gte]: `${period}-01` }, [Op.or]: [{ ngay_thanh_ly: null }, { ngay_thanh_ly: { [Op.gte]: `${period}-01` } }] },
      attributes: ["ma_phong"], transaction }),
    ThanhToan.findAll({ where: { ...monthParts(next), loai_thanh_toan: "DINH_KY", da_gui: true }, attributes: ["ma_thanh_toan"],
      include: [
        { model: HopDong, as: "hopDong", required: true, where: { ma_phong: roomIds }, attributes: ["ma_phong"] },
        { model: ChiTietThanhToan, as: "chiTiets", required: true, where: { loai_khoan: "TIEN_DIEN" }, attributes: ["dien_giai"] },
      ], transaction }),
  ]);
  const edits = new Set((await LichSuChinhSuaChiSoDien.findAll({ where: { ma_chi_so: readings.filter(confirmed).map((row) => row.ma_chi_so) },
    attributes: ["ma_chi_so"], transaction })).map((row) => row.ma_chi_so));
  const roomReadings = new Map();
  for (const item of readings) {
    if (!roomReadings.has(item.ma_phong)) roomReadings.set(item.ma_phong, []);
    roomReadings.get(item.ma_phong).push(item);
  }
  const replacementByRoom = new Map(replacements.map((row) => [row.ma_phong, row]));
  const occupied = new Set(occupants.map((row) => row.ma_phong));
  const billed = new Map();
  for (const bill of bills) {
    const id = bill.hopDong.ma_phong;
    const amounts = bill.chiTiets.map((line) => billedKwh(line.dien_giai));
    if (amounts.some((value) => value == null) || billed.get(id) === null) billed.set(id, null);
    else billed.set(id, (billed.get(id) || 0) + amounts.reduce((sum, count) => sum + count, 0));
  }
  const breakdown = rooms.map((room) => roomBreakdown(room, roomReadings.get(room.ma_phong) || [], previousPeriod, period,
    replacementByRoom.get(room.ma_phong), edits, occupied.has(room.ma_phong), billed.get(room.ma_phong)));
  const roomKwh = round(breakdown.reduce((sum, item) => sum + (item.kwh || 0), 0));
  const commonKwh = totalMeterKwh === null ? null : round(totalMeterKwh - roomKwh);
  const configured = Number(process.env.SUPPLIER_METER_VARIANCE_PERCENT ?? 10);
  const threshold = Number.isFinite(configured) && configured >= 0 ? configured : 10;
  const missingRooms = breakdown.filter((row) => ["MISSING", "UNCONFIRMED"].includes(row.status)).length;
  const warnings = [];
  if (missingRooms) warnings.push({ code: "MISSING_READINGS", count: missingRooms });
  if (breakdown.some((row) => row.billedMismatch)) warnings.push({ code: "BILLED_KWH_MISMATCH" });
  if (commonKwh !== null && commonKwh < 0) warnings.push({ code: "NEGATIVE_COMMON_KWH" });
  if (totalMeterKwh !== null && exceedsVariance(totalMeterKwh, roomKwh, threshold)) warnings.push({ code: "TOTAL_METER_VARIANCE" });
  const snapshot = { buildingId, period, rooms: breakdown, roomKwh, totalMeterKwh, commonKwh,
    suggestedKwh: totalMeterKwh ?? roomKwh, threshold, warnings };
  return { ...snapshot, fingerprint: createHash("sha256").update(JSON.stringify(snapshot)).digest("hex") };
}

async function verifySuggestion(user, buildingId, period, type, action, input, values, transaction) {
  if (type !== "DIEN" || action === "pay" || !["DONG_HO_TONG", "HOA_DON_NCC"].includes(values.nguon)
    || values.luong == null || !input || typeof input.fingerprint !== "string"
    || Object.keys(input).some((key) => !["fingerprint", "totalMeterKwh"].includes(key))) {
    throw fail(422, "INVALID_ELECTRICITY_SUGGESTION", "Gợi ý chỉ dùng cho lượng điện xác nhận từ hóa đơn hoặc đồng hồ tổng");
  }
  const snapshot = await getSuggestion(user, buildingId, period, input.totalMeterKwh, transaction);
  if (snapshot.fingerprint !== input.fingerprint) throw fail(409, "ELECTRICITY_SUGGESTION_CHANGED", "Chỉ số đã thay đổi. Hãy tải lại gợi ý trước khi lưu");
  if (exceedsVariance(values.luong, snapshot.suggestedKwh, snapshot.threshold) && (values.ghi_chu?.length || 0) < 10) {
    throw fail(422, "ELECTRICITY_VARIANCE_NOTE_REQUIRED", "Ghi chú ít nhất 10 ký tự để giải thích lượng điện chênh lệch");
  }
  return snapshot;
}

module.exports = { getSuggestion, verifySuggestion };
