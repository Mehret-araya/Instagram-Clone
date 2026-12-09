import test from "node:test";
import assert from "node:assert/strict";
import { registerUser } from "../controllers/authController.js";
import User from "../models/User.js";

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
