const test = require("node:test");
const assert = require("node:assert/strict");
const { clientIp, paymentWebhookLimit } = require("../src/middleware/paymentWebhookLimit");

const request = (remoteAddress, forwarded) => ({ socket: { remoteAddress }, get: () => forwarded });

test("the webhook proxy is trusted by exact socket IP and single valid forwarded address", () => {
  const proxy = "172.29.50.3";
  assert.equal(clientIp(request("::ffff:172.29.50.3", "192.0.2.9"), proxy), "192.0.2.9");
  assert.equal(clientIp(request(proxy, "192.0.2.8, 192.0.2.9"), proxy), proxy);
  assert.equal(clientIp(request("172.29.50.4", "192.0.2.9"), proxy), "172.29.50.4");
});

test("spoofed forwarded headers cannot rotate a direct webhook bucket or exhaust the victim bucket", () => {
  const proxy = "172.29.50.3";
  const limit = paymentWebhookLimit({ now: () => 60000, proxy });
  const deliver = (remote, forwarded) => {
    let status;
    limit(request(remote, forwarded), { set() {}, apiError(code) { status = code; } }, () => { status = 200; });
    return status;
  };
  for (let index = 1; index <= 60; index++) assert.equal(deliver("192.0.2.1", `198.51.100.${index}`), 200);
  assert.equal(deliver("192.0.2.1", "192.0.2.101"), 429);
  assert.equal(deliver(proxy, "192.0.2.101"), 200);
  assert.equal(deliver("192.0.2.101", "192.0.2.1"), 200);
});
