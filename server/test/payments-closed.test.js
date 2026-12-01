import { test } from "node:test";
import assert from "node:assert/strict";
import { harness, makeEnv, paidSessionEvent, fakeNetwork } from "./helpers.js";

const CLOSED_PATHS = [
  ["/buy", "GET"],
  ["/api/checkout", "POST"],
  ["/api/stripe/webhook", "POST"],
  ["/api/stripe-webhook", "POST"],
  ["/webhook", "POST"],
  ["/stripe/webhook", "POST"],
];

test("when payments are closed, checkout and every webhook path return 410", async () => {
  const env = await makeEnv({ PAYMENTS_OPEN: "0" });
  const h = harness(env, fakeNetwork());
  for (const [path, method] of CLOSED_PATHS) {
    const res = await h.call(path, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
    assert.equal(res.status, 410, path);
    const body = await res.json();
    assert.equal(body.error, "disabled");
    assert.match(body.message, /free scan/i);
  }
});

test("payments default to closed when PAYMENTS_OPEN is unset", async () => {
  const env = await makeEnv({ PAYMENTS_OPEN: "" });
  delete env.PAYMENTS_OPEN;
  const h = harness(env, fakeNetwork());
  const res = await h.call("/api/stripe/webhook", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(res.status, 410);
});

test("a signed webhook is not fulfilled when payments are closed", async () => {
  const env = await makeEnv({ PAYMENTS_OPEN: "0" });
  const h = harness(env, fakeNetwork());
  const ev = paidSessionEvent("cs_test_closed");
  const res = await h.webhook(ev);
  assert.equal(res.status, 410);
  const issued = await env.DB.prepare("SELECT * FROM licences").first();
  assert.equal(issued, null);
});
