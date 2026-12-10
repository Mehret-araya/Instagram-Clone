import test from "node:test";
import assert from "node:assert/strict";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import { sendMessage, getConversations, getMessages } from "../controllers/messageController.js";
import { getNotifications, markAsRead } from "../controllers/notificationController.js";
import { authenticateSocket, canSocketSendMessage } from "../socket/socket.js";

const senderId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const recipientId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });

test("message sending uses the authenticated sender and persists a pending delivery receipt", async (t) => {
  const recipient = { _id: recipientId, isPrivate: false, followers: [], blockedUsers: [] };
  t.mock.method(User, "findById", async () => recipient);
  t.mock.method(Message, "create", async (data) => ({ _id: "message-id", ...data, isDelivered: false }));
  t.mock.method(Notification, "create", async (data) => ({ _id: "notification-id", ...data }));
  const res = response();
  await sendMessage({ user: { _id: senderId, blockedUsers: [] }, body: { receiver: recipientId, text: " hello " } }, res, assert.fail);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.sender, senderId);
  assert.equal(res.body.data.text, "hello");
});

test("messages are denied when either side has blocked the other", async (t) => {
  t.mock.method(User, "findById", async () => ({ _id: recipientId, isPrivate: false, followers: [], blockedUsers: [senderId] }));
  t.mock.method(Message, "create", async () => assert.fail("blocked message must not be persisted"));
  const res = response();
  await sendMessage({ user: { _id: senderId, blockedUsers: [] }, body: { receiver: recipientId, text: "hello" } }, res, assert.fail);
  assert.equal(res.statusCode, 404);
});

test("messaging a private account requires an accepted follow", async (t) => {
  const recipient = { _id: recipientId, isPrivate: true, followers: [], blockedUsers: [] };
  t.mock.method(User, "findById", async () => recipient);
  t.mock.method(Message, "create", async () => assert.fail("private message must not be persisted"));
  const res = response();
  await sendMessage({ user: { _id: senderId, blockedUsers: [] }, body: { receiver: recipientId, text: "hello" } }, res, assert.fail);
  assert.equal(res.statusCode, 404);
});

test("accepted followers can message private accounts and inbox lists the first message", async (t) => {
  const recipient = { _id: recipientId, isPrivate: true, followers: [senderId], blockedUsers: [] };
  t.mock.method(User, "findById", async () => recipient);
  t.mock.method(Message, "create", async (data) => ({ _id: "first-message", ...data, isRead: false, isDelivered: false }));
  t.mock.method(Notification, "create", async (data) => ({ _id: "notification-id", ...data }));
  const sendResponse = response();
  await sendMessage({ user: { _id: senderId, blockedUsers: [] }, body: { receiver: recipientId, text: "hello" } }, sendResponse, assert.fail);
  assert.equal(sendResponse.statusCode, 201);

  const firstMessage = { _id: "first-message", sender: recipientId, receiver: senderId, text: "hello", createdAt: new Date(), isRead: false };
  const query = { sort() { return this; }, limit() { return this; }, async lean() { return [firstMessage]; } };
  t.mock.method(Message, "find", () => query);
  t.mock.method(User, "find", () => ({ select: async () => [{ ...recipient, _id: recipientId, isPrivate: false }] }));
  const inboxResponse = response();
  await getConversations({ user: { _id: senderId, blockedUsers: [] } }, inboxResponse, assert.fail);
  assert.equal(inboxResponse.body.conversations.length, 1);
  assert.equal(inboxResponse.body.conversations[0].lastMessage._id, "first-message");
});

test("a sender cannot message a user they have blocked", async (t) => {
  t.mock.method(User, "findById", async () => ({ _id: recipientId, isPrivate: false, followers: [], blockedUsers: [] }));
  t.mock.method(Message, "create", async () => assert.fail("blocked message must not be persisted"));
  const res = response();
  await sendMessage({ user: { _id: senderId, blockedUsers: [recipientId] }, body: { receiver: recipientId, text: "hello" } }, res, assert.fail);
  assert.equal(res.statusCode, 404);
});

test("invalid message history pagination is rejected before read receipts change", async (t) => {
  t.mock.method(Message, "updateMany", async () => assert.fail("invalid request must not mark messages read"));
  const res = response();
  await getMessages({ user: { _id: senderId, blockedUsers: [] }, params: { userId: recipientId }, query: { page: "-1" } }, res, assert.fail);
  assert.equal(res.statusCode, 400);
});

test("notification reads are scoped to the receiver and malformed IDs are rejected", async (t) => {
  t.mock.method(Notification, "findById", async () => ({ _id: "cccccccccccccccccccccccc", receiver: recipientId, isRead: false, async save() {} }));
  let res = response();
  await markAsRead({ user: { _id: senderId }, params: { id: "cccccccccccccccccccccccc" } }, res, assert.fail);
  assert.equal(res.statusCode, 403);
  res = response();
  await markAsRead({ user: { _id: recipientId }, params: { id: "bad-id" } }, res, assert.fail);
  assert.equal(res.statusCode, 400);
});

test("notification pagination rejects invalid values", async (t) => {
  t.mock.method(Notification, "find", () => assert.fail("invalid pagination must not query notifications"));
  const res = response();
  await getNotifications({ user: { _id: recipientId }, query: { page: "1.5" } }, res, assert.fail);
  assert.equal(res.statusCode, 400);
});

test("Socket.IO rejects missing tokens and validates token version for authenticated sockets", async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "messaging-test-signing-secret";
  t.after(() => { if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret; });
  let currentAccount = null;
  t.mock.method(User, "findById", () => ({ select: async () => currentAccount }));
  const runAuth = (token, account) => new Promise((resolve) => {
    currentAccount = account;
    const socket = { handshake: { auth: { token } } };
    authenticateSocket(socket, (error) => resolve({ error, socket }));
  });
  let result = await runAuth(undefined, null);
  assert.match(result.error.message, /Authentication required/);
  const token = jwt.sign({ id: senderId, tokenVersion: 1 }, process.env.JWT_SECRET, { algorithm: "HS256" });
  result = await runAuth(token, { _id: senderId, tokenVersion: 2, blockedUsers: [] });
  assert.match(result.error.message, /Session expired/);
  result = await runAuth(token, { _id: senderId, tokenVersion: 1, blockedUsers: [] });
  assert.equal(result.error, undefined);
  assert.equal(result.socket.user._id, senderId);
});

test("Socket.IO message authorization uses current block and private-follow state", () => {
  const connectedUser = { _id: senderId, blockedUsers: [], tokenVersion: 0 };
  const publicRecipient = { _id: recipientId, blockedUsers: [], isPrivate: false, followers: [] };
  const senderAfterBlock = { ...connectedUser, blockedUsers: [recipientId] };
  assert.equal(canSocketSendMessage(senderAfterBlock, publicRecipient), false);

  const recipientAfterBlock = { ...publicRecipient, blockedUsers: [senderId] };
  assert.equal(canSocketSendMessage(connectedUser, recipientAfterBlock), false);

  const privateRecipient = { ...publicRecipient, isPrivate: true, followers: [] };
  assert.equal(canSocketSendMessage(connectedUser, privateRecipient), false);
  assert.equal(canSocketSendMessage(connectedUser, { ...privateRecipient, followers: [senderId] }), true);
});
