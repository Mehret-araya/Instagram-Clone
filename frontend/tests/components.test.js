import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createServer } from "vite";

let vite;
let CreatePost;
let Home;
let Profile;
let EditProfile;
let Notifications;
let ProtectedRoute;
let AuthContext;
let api;
let fetchFeedPage;
let AuthProvider;
let followService;
let PostDetail;
let SavedPosts;
let postValidation;
let storyValidation;
let Explore;
let Story;
let Messages;
let NotificationsPage;
let LoginPage;
let RegisterPage;
let authInput;

test("load frontend pages through the Vite React pipeline", async (t) => {
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  t.after(() => vite.close());
  ({ default: CreatePost } = await vite.ssrLoadModule("/src/pages/CreatePost.jsx"));
  ({ default: Home } = await vite.ssrLoadModule("/src/pages/Home.jsx"));
  ({ default: Profile } = await vite.ssrLoadModule("/src/pages/Profile.jsx"));
  ({ default: EditProfile } = await vite.ssrLoadModule("/src/pages/EditProfile.jsx"));
  ({ default: Notifications } = await vite.ssrLoadModule("/src/pages/Notifications.jsx"));
  ({ default: PostDetail } = await vite.ssrLoadModule("/src/pages/PostDetail.jsx"));
  ({ default: SavedPosts } = await vite.ssrLoadModule("/src/pages/SavedPosts.jsx"));
  ({ default: Explore } = await vite.ssrLoadModule("/src/pages/Explore.jsx"));
  ({ default: Story } = await vite.ssrLoadModule("/src/pages/Story.jsx"));
  ({ default: Messages } = await vite.ssrLoadModule("/src/pages/Messages.jsx"));
  ({ default: NotificationsPage } = await vite.ssrLoadModule("/src/pages/Notifications.jsx"));
  ({ default: LoginPage } = await vite.ssrLoadModule("/src/pages/Login.jsx"));
  ({ default: RegisterPage } = await vite.ssrLoadModule("/src/pages/Register.jsx"));
  authInput = await vite.ssrLoadModule("/src/utils/authInput.js");
  postValidation = await vite.ssrLoadModule("/src/utils/postValidation.js");
  storyValidation = await vite.ssrLoadModule("/src/utils/storyValidation.js");
  ({ default: ProtectedRoute } = await vite.ssrLoadModule("/src/routes/ProtectedRoute.jsx"));
  ({ AuthContext } = await vite.ssrLoadModule("/src/context/AuthContextValue.js"));
  ({ default: api, fetchFeedPage } = await vite.ssrLoadModule("/src/services/api.js"));
  ({ default: AuthProvider } = await vite.ssrLoadModule("/src/context/AuthContext.jsx"));
  followService = await vite.ssrLoadModule("/src/services/followService.js");
  assert.equal(typeof CreatePost, "function");
  assert.equal(typeof Home, "function");
  assert.equal(typeof Profile, "function");
  assert.equal(typeof EditProfile, "function");
  assert.equal(typeof Notifications, "function");
  assert.equal(typeof PostDetail, "function");
  assert.equal(typeof SavedPosts, "function");
  assert.equal(typeof Explore, "function");
  assert.equal(typeof Story, "function");
  assert.equal(typeof Messages, "function");
  assert.equal(typeof NotificationsPage, "function");
  assert.equal(typeof LoginPage, "function");
  assert.equal(typeof RegisterPage, "function");
});

test("sign in and registration accept email text without native email validation, and registration allows an optional @ username", () => {
  const login = renderToString(React.createElement(MemoryRouter, null,
    React.createElement(AuthContext.Provider, { value: { login() {} } }, React.createElement(LoginPage))
  ));
  const register = renderToString(React.createElement(MemoryRouter, null, React.createElement(RegisterPage)));
  assert.match(login, /type="text" autoCapitalize="none" autoComplete="username"/);
  assert.match(register, /type="text" inputMode="email"/);
  assert.ok(register.includes('pattern="@?[a-zA-Z0-9._]{3,30}"'));
  assert.match(register, /leading @/);
  assert.equal(authInput.normalizeLoginIdentifier("  @Mehret_1  "), "Mehret_1");
  assert.equal(authInput.normalizeLoginIdentifier(" USER@example.com "), "USER@example.com");
});

test("story upload validation enforces accepted media types and the 50 MB limit", () => {
  assert.equal(storyValidation.validateStoryFile({ type: "video/mp4", size: 1024 }), "");
  assert.match(storyValidation.validateStoryFile({ type: "image/gif", size: 100 }), /JPEG, PNG, WebP/);
  assert.match(storyValidation.validateStoryFile({ type: "image/jpeg", size: storyValidation.MAX_STORY_FILE_BYTES + 1 }), /50 MB/);
});

test("Explore and Stories render their initial loading states", () => {
  const explore = renderToString(React.createElement(MemoryRouter, null, React.createElement(Explore)));
  assert.match(explore, /Explore/);
  const stories = renderToString(React.createElement(AuthContext.Provider, { value: { user: { id: "user-1" } } }, React.createElement(Story)));
  assert.match(stories, /Loading stories/);
});

test("messaging inbox and notification screen render loading and empty-state shells", () => {
  const inbox = renderToString(React.createElement(MemoryRouter, null, React.createElement(AuthContext.Provider, { value: { user: { id: "user-1" } } }, React.createElement(Messages))));
  assert.match(inbox, /Messages/);
  assert.match(inbox, /Loading conversations/);
  const conversation = renderToString(React.createElement(MemoryRouter, { initialEntries: ["/messages/recipient-1"] },
    React.createElement(Routes, null, React.createElement(Route, { path: "/messages/:userId", element: React.createElement(AuthContext.Provider, { value: { user: { id: "sender-1" } } }, React.createElement(Messages)) }))
  ));
  assert.match(conversation, /aria-label="Message"/);
  assert.match(conversation, />Send</);
  const notifications = renderToString(React.createElement(NotificationsPage));
  assert.match(notifications, /Loading notifications/);
});

test("post upload validation enforces type, size, and image count", () => {
  const valid = { type: "image/webp", size: 1024, name: "image.webp" };
  assert.equal(postValidation.validatePostImages([valid]), "");
  assert.match(postValidation.validatePostImages([{ ...valid, type: "image/gif" }]), /JPEG, PNG, or WebP/);
  assert.match(postValidation.validatePostImages([{ ...valid, size: postValidation.MAX_POST_IMAGE_BYTES + 1 }]), /5 MB/);
  assert.match(postValidation.validatePostImages(Array(11).fill(valid)), /at most 10/);
  assert.match(postValidation.validatePostHashtags("valid, bad-tag"), /letters, numbers/);
});

test("create post page renders multi-image and hashtag controls", () => {
  const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(CreatePost)));
  assert.match(html, /Select up to/);
  assert.match(html, /images; JPEG, PNG, or WebP/);
  assert.match(html, /multiple=""/);
  assert.match(html, /Hashtags/);
  assert.match(html, /Caption/);
});

test("home page renders its feed loading state", () => {
  const html = renderToString(React.createElement(AuthContext.Provider, { value: { user: null } }, React.createElement(Home)));
  assert.match(html, /Loading your feed/);
  assert.match(html, /feed-skeleton/);
});

test("feed API service sends a bounded cursor request", async (t) => {
  let request;
  t.mock.method(api, "get", async (url, options) => { request = { url, ...options }; return { data: { posts: [] } }; });
  await fetchFeedPage({ cursor: "opaque-cursor", limit: 20 });
  assert.equal(request.url, "/posts");
  assert.deepEqual(request.params, { limit: 20, cursor: "opaque-cursor" });
});

test("auth provider rejects expired and mismatched cached sessions", () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  const makeToken = (id, exp) => `header.${btoa(JSON.stringify({ id, exp })).replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_")}.signature`;
  const Consumer = () => {
    const { user } = React.useContext(AuthContext);
    return React.createElement("span", null, user?.username || "signed out");
  };
  try {
    values.set("token", makeToken("profile-1", Math.floor(Date.now() / 1000) + 60));
    values.set("user", JSON.stringify({ id: "profile-1", username: "fresh" }));
    const active = renderToString(React.createElement(AuthProvider, null, React.createElement(Consumer)));
    assert.match(active, /fresh/);

    values.set("token", makeToken("profile-1", Math.floor(Date.now() / 1000) - 1));
    const expired = renderToString(React.createElement(AuthProvider, null, React.createElement(Consumer)));
    assert.match(expired, /signed out/);
    assert.equal(storage.getItem("token"), null);

    values.set("token", makeToken("other-profile", Math.floor(Date.now() / 1000) + 60));
    values.set("user", JSON.stringify({ id: "profile-1", username: "stale" }));
    renderToString(React.createElement(AuthProvider, null, React.createElement(Consumer)));
    assert.equal(storage.getItem("user"), null);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

test("protected routes reject expired tokens and render for the matching active account", () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map();
  globalThis.localStorage = { getItem: (key) => values.get(key) || null };
  const token = (id, exp) => `header.${btoa(JSON.stringify({ id, exp }))}.signature`;
  const renderProtected = () => renderToString(React.createElement(MemoryRouter, null,
    React.createElement(AuthContext.Provider, { value: { user: { id: "protected-user" } } },
      React.createElement(ProtectedRoute, null, React.createElement("span", null, "Private page"))
    )
  ));
  try {
    values.set("token", token("protected-user", Math.floor(Date.now() / 1000) + 60));
    assert.match(renderProtected(), /Private page/);
    values.set("token", token("different-user", Math.floor(Date.now() / 1000) + 60));
    assert.doesNotMatch(renderProtected(), /Private page/);
    values.set("token", token("protected-user", Math.floor(Date.now() / 1000) - 60));
    assert.doesNotMatch(renderProtected(), /Private page/);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

test("profile and edit profile render inside the existing router and auth contexts", () => {
  const profile = renderToString(React.createElement(MemoryRouter, { initialEntries: ["/profile/person-1"] },
    React.createElement(Routes, null,
      React.createElement(Route, { path: "/profile/:id", element: React.createElement(AuthContext.Provider, { value: { user: { id: "viewer-1" } } }, React.createElement(Profile)) })
    )
  ));
  assert.match(profile, /profile-skeleton/);

  const editProfile = renderToString(React.createElement(MemoryRouter, null,
    React.createElement(AuthContext.Provider, { value: { user: { id: "viewer-1" }, setUser() {} } }, React.createElement(EditProfile))
  ));
  assert.match(editProfile, /Loading settings/);
});

test("post detail and saved posts render loading states in the existing router", () => {
  const detail = renderToString(React.createElement(MemoryRouter, { initialEntries: ["/post/post-1"] },
    React.createElement(Routes, null, React.createElement(Route, { path: "/post/:id", element: React.createElement(AuthContext.Provider, { value: { user: { id: "user-1" } } }, React.createElement(PostDetail)) }))
  ));
  assert.match(detail, /Loading post/);
  const saved = renderToString(React.createElement(MemoryRouter, null, React.createElement(SavedPosts)));
  assert.match(saved, /Loading saved posts/);
});

test("follow service supports follow, unfollow, and cancelling a request", async (t) => {
  const calls = [];
  t.mock.method(api, "post", async (url) => { calls.push(["post", url]); return { data: {} }; });
  t.mock.method(api, "delete", async (url) => { calls.push(["delete", url]); return { data: {} }; });
  await followService.followUser("person-2");
  await followService.unfollowUser("person-2");
  await followService.cancelFollowRequest("person-2");
  assert.deepEqual(calls, [
    ["post", "/follow/person-2"],
    ["delete", "/follow/person-2"],
    ["delete", "/follow/requests/person-2"],
  ]);
});
