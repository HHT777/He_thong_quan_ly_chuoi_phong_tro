const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../../phong-tro-frontend/src");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("FR-184 contract detail opens browser print from one button after preload", () => {
  const source = read("modules/residents-contracts/contracts.tab.js");
  assert.match(source, /openDetail: openContractDetail/);
  assert.match(source, /id: "detail", label: "Chi tiết", openDetail: true/);
  assert.match(source, /data-print disabled>In hợp đồng/);
  assert.match(source, /Promise\.all\(\[loadDetail\(\), loadDeposit\(\), loadHistory\(\), loadPrint\(\)\]\)/);
  assert.match(source, /printButton\.addEventListener\("click", \(\) => printFrame\?\.contentWindow\?\.print\(\)\)/);
  assert.doesNotMatch(source, /Mở hộp thoại in/);
  assert.match(source, /getHtml\(`\/hop-dong\/\$\{encodeURIComponent\(row\.ma_hop_dong\)\}\/print`\)/);
  assert.match(source, /Không tải được bản in/);
  assert.match(source, /retry\.addEventListener\("click", loadPrint\)/);
  assert.match(source, /frame\.setAttribute\("sandbox", "allow-same-origin allow-modals"\)/);
});

test("FR-184 HTML API uses the shared base URL and authenticated request", () => {
  const source = read("core/api.js");
  assert.match(source, /async function getHtml\(path\)/);
  assert.match(source, /getHtml,/);
  const getHtml = new Function("window", "localStorage", "fetch", "FormData",
    `${source.slice(0, source.indexOf("export const api =")).replace(/^export /gm, "")}\nreturn getHtml;`)(
    {}, { getItem: () => "owner-token" }, async (url, options) => {
      assert.equal(url, "/api/hop-dong/contract-id/print");
      assert.equal(options.headers.Authorization, "Bearer owner-token");
      return { ok: true, text: async () => "<h1>Contract</h1>" };
    }, FormData);
  return getHtml("/hop-dong/contract-id/print").then((html) => assert.equal(html, "<h1>Contract</h1>"));
});
