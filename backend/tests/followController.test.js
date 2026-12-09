import test from "node:test";
import assert from "node:assert/strict";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import {
  followUser,
  unfollowUser,
  cancelFollowRequest,
  listFollowRequests,
  respondFollowRequest,
  blockUser,
  unblockUser,
} from "../controllers/followController.js";

const idA = "aaaaaaaaaaaaaaaaaaaaaaaa";
const idB = "bbbbbbbbbbbbbbbbbbbbbbbb";
const idsEqual = (a, b) => String(a?.from || a) === String(b?.from || b);
const idArray = (values = []) => {
  const array = [...values];
  array.addToSet = (value) => { if (!array.some((item) => idsEqual(item, value))) array.push(value); };
  array.pull = (value) => { let index; while ((index = array.findIndex((item) => idsEqual(item, value))) !== -1) array.splice(index, 1); };
  return array;
};
const account = (id, fields = {}) => ({
  _id: id,
  isPrivate: false,
  followers: idArray(),
  following: idArray(),
  blockedUsers: idArray(),
  followRequests: [],
  async save() { this.saveCount = (this.saveCount || 0) + 1; },
  ...fields,
});
const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});
const run = async (controller, user, targetId, body = {}) => {
  const res = response();
  let nextError;
  await controller({ user, params: { id: targetId }, body }, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return res;
};
const setup = (t, accounts) => {
  t.mock.method(User, "findById", async (id) => accounts.get(String(id)) || null);
  t.mock.method(User, "updateOne", async (filter, update) => {
    const target = accounts.get(String(filter._id));
    if (!target || !target.isPrivate || target.followRequests.some((request) => idsEqual(request, update.$push.followRequests.from))) return { modifiedCount: 0 };
    target.followRequests.push({ from: update.$push.followRequests.from });
    return { modifiedCount: 1 };
  });
  t.mock.method(Notification, "create", async (data) => ({ _id: "notification", ...data }));
  t.mock.method(Notification, "updateMany", async () => ({ modifiedCount: 1 }));
  return accounts.get(idA);
};

test("public follow updates both relationships once and unfollow restores counts", async (t) => {
  const current = account(idA);
  const target = account(idB);
  const accounts = new Map([[idA, current], [idB, target]]);
  setup(t, accounts);

  let result = await run(followUser, current, idB);
  assert.equal(result.statusCode, 200);
  assert.equal(result.body.followersCount, 1);
  result = await run(followUser, current, idB);
  assert.equal(result.body.followingCount, 1);
  assert.equal(current.following.length, 1);
  assert.equal(target.followers.length, 1);

  result = await run(unfollowUser, current, idB);
  assert.equal(result.body.following, false);
  assert.equal(current.following.length, 0);
  assert.equal(target.followers.length, 0);
});

test("private follow request is idempotent, cancellable, and can be approved", async (t) => {
  const current = account(idA);
  const target = account(idB, { isPrivate: true });
  const accounts = new Map([[idA, current], [idB, target]]);
  setup(t, accounts);

  let result = await run(followUser, current, idB);
  assert.equal(result.statusCode, 202);
  assert.equal(result.body.requested, true);
  await run(followUser, current, idB);
  assert.equal(target.followRequests.length, 1);
  result = await run(cancelFollowRequest, current, idB);
  assert.equal(result.body.requested, false);
  assert.equal(target.followRequests.length, 0);

  await run(followUser, current, idB);
  target.followRequests = [{ from: idA }];
  result = await run(respondFollowRequest, target, idA, { action: "accept" });
  assert.equal(result.body.following, true);
  assert.equal(target.followers.length, 1);
  assert.equal(current.following.length, 1);
  assert.equal(target.followRequests.length, 0);
});

test("declining a request does not create a relationship", async (t) => {
  const current = account(idA);
  const target = account(idB, { isPrivate: true, followRequests: [{ from: idA }] });
  const accounts = new Map([[idA, current], [idB, target]]);
  setup(t, accounts);
  const result = await run(respondFollowRequest, target, idA, { action: "decline" });
  assert.equal(result.body.action, "decline");
  assert.equal(target.followers.length, 0);
  assert.equal(current.following.length, 0);
  assert.equal(target.followRequests.length, 0);
});

test("pending request list exposes only basic requester fields", async (t) => {
  const owner = account(idA);
  const requester = { _id: idB, username: "requester", profilePicture: "avatar.webp", email: "private@example.test", password: "secret-hash" };
  owner.followRequests = [{ _id: "request-id", from: requester, createdAt: new Date("2026-01-01T00:00:00Z") }];
  t.mock.method(User, "findById", () => ({
    populate() { return this; },
    then(resolve, reject) { return Promise.resolve(owner).then(resolve, reject); },
  }));
  const res = response();
  await listFollowRequests({ user: owner }, res, (error) => { throw error; });
  assert.equal(res.body.requests.length, 1);
  assert.equal(res.body.requests[0].from.username, "requester");
  assert.equal(res.body.requests[0].from.email, undefined);
  assert.equal(res.body.requests[0].from.password, undefined);
});

test("blocking removes mutual relationships and requests, then prevents follows both ways", async (t) => {
  const current = account(idA, {
    following: idArray([idB]),
    followers: idArray([idB]),
    followRequests: [{ from: idB }],
  });
  const target = account(idB, {
    following: idArray([idA]),
    followers: idArray([idA]),
    followRequests: [{ from: idA }],
  });
  const accounts = new Map([[idA, current], [idB, target]]);
  setup(t, accounts);

  const blocked = await run(blockUser, current, idB);
  assert.equal(blocked.body.blocked, true);
  assert.equal(current.blockedUsers.length, 1);
  assert.equal(current.following.length + current.followers.length, 0);
  assert.equal(target.following.length + target.followers.length, 0);
  assert.equal(current.followRequests.length + target.followRequests.length, 0);
  assert.equal((await run(followUser, current, idB)).statusCode, 404);
  assert.equal((await run(followUser, target, idA)).statusCode, 404);

  const unblocked = await run(unblockUser, current, idB);
  assert.equal(unblocked.body.blocked, false);
  assert.equal(current.blockedUsers.length, 0);
});

test("invalid follow actions and self-follow attempts are rejected", async (t) => {
  const current = account(idA);
  const target = account(idB, { isPrivate: true, followRequests: [{ from: idA }] });
  setup(t, new Map([[idA, current], [idB, target]]));
  assert.equal((await run(followUser, current, idA)).statusCode, 400);
  assert.equal((await run(respondFollowRequest, target, idA, { action: "maybe" })).statusCode, 400);
  assert.equal((await run(followUser, current, "not-an-id")).statusCode, 400);
});
