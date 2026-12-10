import test from "node:test";
import assert from "node:assert/strict";
import { registerUser } from "../controllers/authController.js";
import User from "../models/User.js";
import bcrypt from "bcrypt";
import { loginUser } from "../controllers/authController.js";

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

test("registration rejects invalid username, email, and short passwords before database access", async (t) => {
  t.mock.method(User, "findOne", async () => { throw new Error("Database must not be queried"); });
  const res = response();
  await registerUser({ body: { username: "x", email: "bad", password: "short" } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
});

test("registration normalizes email and hashes the password", async (t) => {
  t.mock.method(User, "findOne", async () => null);
  let created;
  t.mock.method(User, "create", async (fields) => {
    created = fields;
    return { _id: "user-id", username: fields.username, email: fields.email };
  });
  const res = response();
  await registerUser({ body: { username: "mehret_1", email: "  USER@example.com ", password: "long-secure-pass" } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 201);
  assert.equal(created.email, "user@example.com");
  assert.notEqual(created.password, "long-secure-pass");
  assert.match(created.password, /^\$2/);
});

test("login accepts email or username, strips an optional @, and compares the bcrypt password hash", async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "auth-login-test-secret";
  t.after(() => { if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret; });
  const storedPassword = await bcrypt.hash("long-secure-pass", 10);
  const user = { _id: "user-id", username: "mehret_1", email: "user@example.com", password: storedPassword, tokenVersion: 0 };
  const lookups = [];
  t.mock.method(User, "findOne", async (query) => { lookups.push(query); return user; });

  let res = response();
  await loginUser({ body: { email: " USER@example.com ", password: "long-secure-pass" } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(lookups[0], { email: "user@example.com" });
  assert.equal(res.body.user.username, "mehret_1");
  assert.ok(res.body.token);

  res = response();
  await loginUser({ body: { identifier: "@MEHRET_1", password: "long-secure-pass" } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 200);
  assert.equal(lookups[1].username.$options, "i");
  assert.equal(lookups[1].username.$regex, "^mehret_1$");
});

test("login rejects a password that does not match the stored bcrypt hash", async (t) => {
  const storedPassword = await bcrypt.hash("correct-password", 10);
  t.mock.method(User, "findOne", async () => ({ _id: "user-id", password: storedPassword }));
  const res = response();
  await loginUser({ body: { identifier: "user@example.com", password: "wrong-password" } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, "Invalid email or password");
});
