import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

test("authentication rejects a missing token", async () => {
  const res = response();
  await authMiddleware({ headers: {} }, res, () => assert.fail("next must not be called"));
  assert.equal(res.statusCode, 401);
});

test("authentication accepts a valid token and loads the account", async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-only-secret-that-is-long-enough";
  t.after(() => { if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret; });
  const account = { _id: "account-id", tokenVersion: 2 };
  t.mock.method(User, "findById", async () => account);
  const req = { headers: { authorization: `Bearer ${jwt.sign({ id: account._id, tokenVersion: 2 }, process.env.JWT_SECRET, { expiresIn: "1m" })}` } };
  const res = response();
  let nextCalled = false;
  await authMiddleware(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.user, account);
});

test("authentication rejects a revoked session version", async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-only-secret-that-is-long-enough";
  t.after(() => { if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret; });
  t.mock.method(User, "findById", async () => ({ _id: "account-id", tokenVersion: 3 }));
  const token = jwt.sign({ id: "account-id", tokenVersion: 2 }, process.env.JWT_SECRET);
  const res = response();
  await authMiddleware({ headers: { authorization: `Bearer ${token}` } }, res, () => assert.fail("next must not be called"));
  assert.equal(res.statusCode, 401);
});
