import test from "node:test";
import assert from "node:assert/strict";
import User from "../models/User.js";
import { profilePicturePublicIdFromUrl } from "../utils/cloudinaryAssets.js";

const keys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const previous = new Map(keys.map((key) => [key, process.env[key]]));
for (const key of keys) if (!process.env[key]) process.env[key] = `phase2-test-${key.toLowerCase()}`;
const [{ updateProfile }, { default: cloudinary }] = await Promise.all([
  import("../controllers/userController.js"),
  import("../config/cloudinary.js"),
]);
for (const [key, value] of previous) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

const chain = (value) => ({ select() { return this; }, then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); } });
const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
const run = async (t, body, file, userOverrides = {}) => {
  const user = {
    _id: "aaaaaaaaaaaaaaaaaaaaaaaa",
    username: "old_name",
    email: "old@example.com",
    bio: "Old bio",
    website: "",
    isPrivate: false,
    profilePicture: "https://cloudinary.test/old.jpg",
    profilePictureAsset: { url: "https://cloudinary.test/old.jpg", public_id: "old-picture" },
    password: "hashed-password-must-not-be-returned",
    saveCount: 0,
    async save() { this.saveCount += 1; },
    ...userOverrides,
  };
  const destroyed = [];
  t.mock.method(User, "findById", async () => user);
  t.mock.method(User, "findOne", () => chain(null));
  t.mock.method(cloudinary.uploader, "destroy", async (id) => { destroyed.push(id); return { result: "ok" }; });
  const req = { user, body, file };
  const res = response();
  let nextError;
  await updateProfile(req, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return { user, destroyed, res };
};

test("profile edit validates and saves identity, bio, website, privacy, and replacement picture", async (t) => {
  const result = await run(t, {
    username: "  new.name ", email: " NEW@example.com ", bio: "New bio",
    website: "https://example.com", isPrivate: "true",
  }, { path: "https://cloudinary.test/new.webp", filename: "new-picture" });
  assert.equal(result.res.statusCode, 200);
  assert.equal(result.user.username, "new.name");
  assert.equal(result.user.email, "new@example.com");
  assert.equal(result.user.isPrivate, true);
  assert.equal(result.user.profilePictureAsset.public_id, "new-picture");
  assert.equal(result.user.saveCount, 1);
  assert.deepEqual(result.destroyed, ["old-picture"]);
  assert.equal(result.res.body.user.password, undefined);
});

test("invalid profile data rejects the edit and cleans up a newly uploaded picture", async (t) => {
  const result = await run(t, { bio: "x".repeat(151) }, { path: "https://cloudinary.test/new.webp", filename: "new-picture" });
  assert.equal(result.res.statusCode, 400);
  assert.equal(result.user.saveCount, 0);
  assert.deepEqual(result.destroyed, ["new-picture"]);
  assert.equal(result.user.profilePictureAsset.public_id, "old-picture");
});

test("invalid website schemes are rejected", async (t) => {
  const result = await run(t, { website: "javascript:alert(1)" }, null);
  assert.equal(result.res.statusCode, 400);
  assert.equal(result.user.saveCount, 0);
});

test("legacy Cloudinary profile URLs are cleaned up only for this cloud and profile folder", async (t) => {
  const cloudName = cloudinary.config().cloud_name;
  const oldUrl = `https://res.cloudinary.com/${cloudName}/image/upload/v123/instagram-clone/profiles/old-avatar.jpg`;
  assert.equal(profilePicturePublicIdFromUrl(oldUrl, cloudName), "instagram-clone/profiles/old-avatar");
  assert.equal(profilePicturePublicIdFromUrl(oldUrl, "another-cloud"), null);
  assert.equal(profilePicturePublicIdFromUrl("https://attacker.test/image/upload/instagram-clone/profiles/a.jpg", cloudName), null);

  const result = await run(t, { bio: "Updated" }, { path: "https://res.cloudinary.com/new.webp", filename: "new-picture" }, {
    profilePicture: oldUrl,
    profilePictureAsset: undefined,
  });
  assert.equal(result.res.statusCode, 200);
  assert.deepEqual(result.destroyed, ["instagram-clone/profiles/old-avatar"]);
});
