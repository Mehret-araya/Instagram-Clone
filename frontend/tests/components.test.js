import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

let vite;
let CreatePost;
let Home;
let AuthContext;
let api;
let fetchFeedPage;

test("load frontend pages through the Vite React pipeline", async (t) => {
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  t.after(() => vite.close());
  ({ default: CreatePost } = await vite.ssrLoadModule("/src/pages/CreatePost.jsx"));
  ({ default: Home } = await vite.ssrLoadModule("/src/pages/Home.jsx"));
  ({ AuthContext } = await vite.ssrLoadModule("/src/context/AuthContextValue.js"));
  ({ default: api, fetchFeedPage } = await vite.ssrLoadModule("/src/services/api.js"));
  assert.equal(typeof CreatePost, "function");
  assert.equal(typeof Home, "function");
});

test("create post page renders multi-image and hashtag controls", () => {
  const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(CreatePost)));
  assert.match(html, /Select up to 10 images/);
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
