import test from "node:test";
import assert from "node:assert/strict";
import { canViewAccount } from "../utils/access.js";

const account = (id, extra = {}) => ({ _id: id, followers: [], blockedUsers: [], ...extra });

test("account owners can view their own private profiles", () => {
  const viewer = account("a", { isPrivate: true });
  assert.equal(canViewAccount(viewer, viewer), true);
});

test("public accounts are visible to non-followers", () => {
  assert.equal(canViewAccount(account("a"), account("b")), true);
});

test("private accounts are visible only to accepted followers", () => {
  const owner = account("b", { isPrivate: true, followers: ["a"] });
  assert.equal(canViewAccount(account("a"), owner), true);
  assert.equal(canViewAccount(account("c"), owner), false);
});

test("a block in either direction hides the account", () => {
  assert.equal(canViewAccount(account("a"), account("b", { blockedUsers: ["a"] })), false);
  assert.equal(canViewAccount(account("a", { blockedUsers: ["b"] }), account("b")), false);
});

test("missing viewer or owner is denied", () => {
  assert.equal(canViewAccount(null, account("a")), false);
  assert.equal(canViewAccount(account("a"), null), false);
  assert.equal(canViewAccount({}, {}), false);
});
