const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("FIX-01 landlord incident view has no create or previous-link action", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../../phong-tro-frontend/src/modules/operations/incidents.tab.js"), "utf8");
  assert.doesNotMatch(source, /create:\s*\{/);
  assert.doesNotMatch(source, /label: "Tạo sự cố"/);
  assert.doesNotMatch(source, /\/incidents\/\$\{[^}]+\}\/previous/);
});

test("FR-192 incident list loading failure offers retry", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../../phong-tro-frontend/src/shared/components/view.js"), "utf8");
  assert.match(source, /data-list-retry>Thử lại<\/button>/);
  assert.match(source, /\[data-list-retry\].*renderList\(context, config\)/);
});
