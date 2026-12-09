import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Post from "../models/Post.js";

const cloudinaryKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const previousCloudinaryValues = new Map(cloudinaryKeys.map((key) => [key, process.env[key]]));
for (const key of cloudinaryKeys) if (!process.env[key]) process.env[key] = `phase1-test-${key.toLowerCase()}`;
const { default: postRoutes } = await import("../routes/postRoutes.js");
const { default: userRoutes } = await import("../routes/userRoutes.js");
for (const [key, value] of previousCloudinaryValues) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

const ids = {
  viewer: "000000000000000000000001",
  followedPrivate: "000000000000000000000002",
  public: "000000000000000000000003",
  privateOutsider: "000000000000000000000004",
  blocksViewer: "000000000000000000000005",
  viewerBlocks: "000000000000000000000006",
};

const chain = (value) => ({
  select() { return this; },
  then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
});

const fixtureAccounts = () => [
  { _id: ids.viewer, isPrivate: true, blockedUsers: [] },
  { _id: ids.followedPrivate, isPrivate: true, blockedUsers: [], followers: [ids.viewer] },
  { _id: ids.public, isPrivate: false, blockedUsers: [] },
  { _id: ids.privateOutsider, isPrivate: true, bio: "private bio", email: "private@example.test", followers: [], following: [], followRequests: [], blockedUsers: [] },
  { _id: ids.blocksViewer, isPrivate: false, blockedUsers: [ids.viewer] },
  { _id: ids.viewerBlocks, isPrivate: false, blockedUsers: [] },
];

const makePosts = () => [
  { _id: "100000000000000000000001", user: ids.viewer, createdAt: new Date("2026-01-06T00:00:00Z"), caption: "own private post" },
  { _id: "100000000000000000000002", user: ids.followedPrivate, createdAt: new Date("2026-01-05T00:00:00Z"), caption: "approved follower post" },
  { _id: "100000000000000000000003", user: ids.public, createdAt: new Date("2026-01-04T00:00:00Z"), caption: "public post" },
  { _id: "100000000000000000000004", user: ids.privateOutsider, createdAt: new Date("2026-01-03T00:00:00Z"), caption: "private outsider post" },
  { _id: "100000000000000000000005", user: ids.blocksViewer, createdAt: new Date("2026-01-02T00:00:00Z"), caption: "blocked owner post" },
  { _id: "100000000000000000000006", user: ids.viewerBlocks, createdAt: new Date("2026-01-01T00:00:00Z"), caption: "blocked by viewer post" },
];

const startFeedServer = async (t, { posts = makePosts(), accounts = fixtureAccounts() } = {}) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "feed-test-secret-with-enough-length";
  t.after(() => { if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret; });

  const viewer = { _id: ids.viewer, tokenVersion: 0, following: [ids.followedPrivate], blockedUsers: [ids.viewerBlocks] };
  t.mock.method(User, "findById", (id) => chain(id.toString() === ids.viewer ? viewer : accounts.find((account) => account._id === id.toString()) || null));
  t.mock.method(User, "find", (filter) => {
    const allowed = accounts.filter((account) => {
      const excluded = filter._id.$nin.map(String);
      const followedOrOwner = filter.$or[1]._id.$in.map(String);
      const blockedOwner = (account.blockedUsers || []).some((id) => id.toString() === ids.viewer);
      return !excluded.includes(account._id) && !blockedOwner && (!account.isPrivate || followedOrOwner.includes(account._id));
    });
    return chain(allowed);
  });

  let appliedQuery;
  let appliedSort;
  let appliedLimit;
  t.mock.method(Post, "find", (query) => {
    appliedQuery = query;
    const builder = {
      populate() { return this; },
      sort(value) { appliedSort = value; return this; },
      limit(value) { appliedLimit = value; return this; },
      then(resolve, reject) {
        const users = query.user.$in.map(String);
        const cursor = query.$or;
        const results = posts.filter((post) => users.includes(post.user.toString()) && (!cursor ||
          post.createdAt < cursor[0].createdAt.$lt ||
          (post.createdAt.getTime() === cursor[1].createdAt.getTime() && post._id < cursor[1]._id.$lt)))
          .sort((a, b) => b.createdAt - a.createdAt || b._id.localeCompare(a._id))
          .slice(0, appliedLimit);
        return Promise.resolve(results).then(resolve, reject);
      },
    };
    return builder;
  });

  const app = express();
  app.use("/api/posts", postRoutes);
  app.use("/api/users", userRoutes);
  app.use((error, req, res, next) => res.status(500).json({ message: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const token = jwt.sign({ id: ids.viewer, tokenVersion: 0 }, process.env.JWT_SECRET);
  return {
    url: `http://127.0.0.1:${server.address().port}/api/posts`, token,
    inspect: () => ({ appliedQuery, appliedSort, appliedLimit }),
  };
};

test("feed route rejects unauthenticated requests", async (t) => {
  const { url } = await startFeedServer(t);
  const response = await fetch(url);
  assert.equal(response.status, 401);
});

test("authenticated feed includes own, followed-private, and public posts, excludes blocked/private accounts", async (t) => {
  const { url, token, inspect } = await startFeedServer(t);
  const response = await fetch(`${url}?limit=10`, { headers: { authorization: `Bearer ${token}` } });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(payload.posts.map((post) => post.caption), ["own private post", "approved follower post", "public post"]);
  assert.equal(payload.hasMore, false);
  assert.equal(payload.nextCursor, null);
  assert.deepEqual(inspect().appliedSort, { createdAt: -1, _id: -1 });
});

test("feed cursor pages are bounded and do not repeat posts", async (t) => {
  const { url, token, inspect } = await startFeedServer(t);
  const headers = { authorization: `Bearer ${token}` };
  const first = await (await fetch(`${url}?limit=2`, { headers })).json();
  assert.equal(first.posts.length, 2);
  assert.equal(first.hasMore, true);
  assert.ok(first.nextCursor);
  assert.equal(inspect().appliedLimit, 3);
  const second = await (await fetch(`${url}?limit=2&cursor=${encodeURIComponent(first.nextCursor)}`, { headers })).json();
  assert.deepEqual(second.posts.map((post) => post.caption), ["public post"]);
  assert.equal(second.hasMore, false);
  assert.equal(new Set([...first.posts, ...second.posts].map((post) => post._id)).size, 3);
  assert.ok(inspect().appliedQuery.$or);
});

test("feed rejects invalid limits, cursors, and legacy offset pagination", async (t) => {
  const { url, token } = await startFeedServer(t);
  const headers = { authorization: `Bearer ${token}` };
  for (const query of ["limit=0", "limit=31", "limit=1.5", "limit=10abc", "cursor=bad", "page=-1"]) {
    const response = await fetch(`${url}?${query}`, { headers });
    assert.equal(response.status, 400, `${query} should be rejected`);
  }
});

test("post detail allows its owner to view a private post and hides another private owner's post", async (t) => {
  const { url, token } = await startFeedServer(t);
  const byId = new Map([
    ["200000000000000000000001", { _id: "200000000000000000000001", user: { _id: ids.viewer }, caption: "my private post" }],
    ["200000000000000000000002", { _id: "200000000000000000000002", user: { _id: ids.privateOutsider }, caption: "not available" }],
  ]);
  t.mock.method(Post, "findById", (id) => ({
    populate() { return this; },
    then(resolve, reject) { return Promise.resolve(byId.get(id.toString()) || null).then(resolve, reject); },
  }));
  const headers = { authorization: `Bearer ${token}` };
  const own = await fetch(`${url}/200000000000000000000001`, { headers });
  assert.equal(own.status, 200);
  const privateOther = await fetch(`${url}/200000000000000000000002`, { headers });
  assert.equal(privateOther.status, 404);
});

test("private profile preview omits private fields and blocked accounts are hidden", async (t) => {
  const { url, token } = await startFeedServer(t);
  const headers = { authorization: `Bearer ${token}` };
  const privateProfile = await fetch(`${url.replace("/api/posts", "/api/users")}/profile/${ids.privateOutsider}`, { headers });
  const payload = await privateProfile.json();
  assert.equal(privateProfile.status, 200);
  assert.deepEqual(payload.user.posts, []);
  assert.equal(payload.user.bio, undefined);
  assert.equal(payload.user.email, undefined);
  assert.equal(payload.user.postCount, undefined);

  const blockedProfile = await fetch(`${url.replace("/api/posts", "/api/users")}/profile/${ids.blocksViewer}`, { headers });
  assert.equal(blockedProfile.status, 404);
});
