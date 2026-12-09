import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import User from "../models/User.js";
import authRoutes from "../routes/authRoutes.js";

test("registration route validates and creates an account over HTTP", async (t) => {
  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async (fields) => ({ _id: "integration-user", username: fields.username, email: fields.email }));
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}/api/auth/register`;

  const invalid = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "x", email: "bad", password: "short" }) });
  assert.equal(invalid.status, 400);

  const valid = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "Mehret_1", email: "MEHRET@example.com", password: "long-secure-password" }) });
  const payload = await valid.json();
  assert.equal(valid.status, 201);
  assert.equal(payload.user.username, "mehret_1");
  assert.equal(payload.user.email, "mehret@example.com");
});
