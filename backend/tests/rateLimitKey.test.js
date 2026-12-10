import test from "node:test";
import assert from "node:assert/strict";
import { getRateLimitKey } from "../utils/rateLimitKey.js";

test("production rate limits use a valid Cloudflare client IP instead of the Render proxy IP", () => {
  const req = {
    ip: "198.51.100.1",
    get: (name) => name === "cf-connecting-ip" ? "203.0.113.8" : undefined,
  };

  assert.equal(getRateLimitKey(req, { production: true }), "203.0.113.8");
});

test("rate limits ignore Cloudflare IP headers outside production and reject invalid header values", () => {
  const localRequest = { ip: "127.0.0.1", headers: { "cf-connecting-ip": "203.0.113.8" } };
  const invalidProductionRequest = { ip: "198.51.100.1", headers: { "cf-connecting-ip": "not-an-ip" } };

  assert.equal(getRateLimitKey(localRequest, { production: false }), "127.0.0.1");
  assert.equal(getRateLimitKey(invalidProductionRequest, { production: true }), "198.51.100.1");
});
