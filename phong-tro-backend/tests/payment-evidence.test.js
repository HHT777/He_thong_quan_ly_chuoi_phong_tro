const test = require("node:test");
const assert = require("node:assert/strict");
const { GiaoDichThanhToan } = require("../src/models");
const { validateSubmission } = require("../src/services/paymentEvidence.service");
const { imageMime } = require("../src/utils/paymentEvidenceImage");

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
const billId = "ee23c735-b9d4-52e4-9699-a8d0c49a8567";
const file = (buffer = png, mimetype = "image/png") => ({ buffer, size: buffer.length, mimetype });
const validate = (amount, attachment = file(), key = "test-key", max) =>
  validateSubmission(billId, { amount }, attachment, key, max);

test("PAY-01/02/03 positive whole VND with UUID v5 and stable payload binding", () => {
  const original = validate("400000");
  assert.equal(original.billId, billId);
  assert.equal(original.amount, 400000);
  assert.equal(validate("400000").digest, original.digest);
  assert.notEqual(validate("400001").digest, original.digest);
  assert.throws(() => validateSubmission("invalid", { amount: "400000" }, file(), "test-key"), { code: "RESOURCE_NOT_FOUND" });
  assert.throws(() => validate("400000", file(), "has spaces"), { code: "INVALID_IDEMPOTENCY_KEY" });
});

test("PAY-04/05/06 rejects missing, oversized, spoofed and damaged images and invalid money", () => {
  assert.throws(() => validate("400000", null), { code: "PAYMENT_EVIDENCE_REQUIRED" });
  assert.throws(() => validate("400000", file(), "test-key", png.length - 1), { code: "FILE_TOO_LARGE" });
  assert.throws(() => validate("400000", file(Buffer.from("%PDF-1.7".padEnd(24)))), { code: "INVALID_PAYMENT_EVIDENCE" });
  assert.throws(() => validate("400000", file(png, "application/pdf")), { code: "INVALID_PAYMENT_EVIDENCE" });
  const corrupted = Buffer.from(png);
  corrupted[43] ^= 1;
  assert.equal(imageMime(corrupted), null);
  assert.equal(imageMime(png.subarray(0, -1)), null);
  for (const amount of ["0", "-1", "1.5", "1e2", "9007199254740992", " 12", ""]) {
    assert.throws(() => validate(amount), { code: "INVALID_PAYMENT_AMOUNT" });
  }
});

test("PAY-10 model serializes a protected API URL and keeps historical filesystem values private", () => {
  const payment = GiaoDichThanhToan.build({ ma_giao_dich: billId, minh_chung_url: "C:/private/original.png" });
  assert.equal(payment.getDataValue("minh_chung_url"), "C:/private/original.png");
  assert.equal(payment.toJSON().minh_chung_url, `/v1/payments/${billId}/evidence`);
  payment.set("minh_chung_url", null);
  assert.equal(payment.toJSON().minh_chung_url, null);
});
