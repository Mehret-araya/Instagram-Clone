import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import socket from "../services/socket";
import { AuthContext } from "../context/AuthContextValue";

const Messages = () => {
  const { user } = useContext(AuthContext);
  const { userId } = useParams();

  const [messages, setMessages] = useState([]);
  const [conversationUser, setConversationUser] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [messagePage, setMessagePage] = useState(1);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [connected, setConnected] = useState(socket.connected);
  const [sending, setSending] = useState(false);

  // Get conversation
  const fetchMessages = useCallback(async () => {
    setError("");
    setMessages([]);
    setConversationUser(null);
    try {
      setLoading(true);

      const response = await api.get(`/messages/${userId}?page=1&limit=50`);

      setMessages(
        response.data.messages || []
      );
      setConversationUser(response.data.conversationUser);
      setMessagePage(1);
      setHasOlderMessages(Boolean(response.data.hasMore));

    } catch (error) {
      setError(error.response?.data?.message || "Could not load this conversation.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadOlderMessages = async () => {
    if (loadingOlder || !hasOlderMessages) return;
    setLoadingOlder(true);
    try {
      const { data } = await api.get(`/messages/${userId}?page=${messagePage + 1}&limit=50`);
      setMessages((items) => [...data.messages, ...items]);
      setMessagePage((value) => value + 1);
      setHasOlderMessages(Boolean(data.hasMore));
    } catch { setError("Could not load older messages."); }
    finally { setLoadingOlder(false); }
  };

  
  
useEffect(() => {
  const token = localStorage.getItem("token");

  if (!user?._id || !token) {
    return;
  }

  socket.auth = { token };

  if (!socket.connected) {
    socket.connect();
  }

  const handleConnect = () => {
    socket.emit("join");
    if (userId) socket.emit("checkOnline", { userId });
  };

  socket.on("connect", handleConnect);

  if (socket.connected) {
    handleConnect();
  }

  if (userId) {
    queueMicrotask(fetchMessages);
  }

const handleReceiveMessage = (message) => {
  const senderId = typeof message.sender === "string" ? message.sender : message.sender?._id;
  if (senderId !== userId) return;
  setMessages((prev) => prev.some((item) => item._id === message._id) ? prev : [...prev, message]);
  socket.emit("markRead", { senderId: userId });
};

const handleMessageSent = (message) => {
  const receiverId = typeof message.receiver === "string" ? message.receiver : message.receiver?._id;
  if (receiverId !== userId) return;
  setMessages((prev) => prev.some((item) => item._id === message._id) ? prev : [...prev, message]);
};

const handleMessageError = (payload) => setError(payload?.message || "Message could not be sent.");
const handleSocketConnect = () => { setConnected(true); setError(""); };
const handleSocketDisconnect = () => setConnected(false);
const handleConnectError = () => { setConnected(false); setError("Messaging connection lost. Reconnecting…"); };
const handleMessagesRead = (data) => {
  if (data.readerId === userId) setMessages((previous) => previous.map((message) => (message.sender?._id || message.sender) === (user?._id || user?.id) ? { ...message, isRead: true } : message));
};
const handleUserOnline = (data) => { if (data.userId === userId) setOnline(true); };
const handleUserOffline = (data) => { if (data.userId === userId) setOnline(false); };
const handlePresence = (data) => { if (data.userId === userId) setOnline(Boolean(data.online)); };

socket.on(
  "receiveMessage",
  handleReceiveMessage
);
socket.on("messageSent", handleMessageSent);
socket.on("messageError", handleMessageError);
socket.on("messagesRead", handleMessagesRead);
socket.on("userOnline", handleUserOnline);
socket.on("userOffline", handleUserOffline);
socket.on("presence", handlePresence);
socket.on("connect", handleSocketConnect);
socket.on("disconnect", handleSocketDisconnect);
socket.on("connect_error", handleConnectError);


// User is typing
const handleUserTyping = (data) => {
  if (data.senderId === userId) {
    setTyping(true);
  }
};


// User stopped typing
const handleUserStoppedTyping = (data) => {
  if (data.senderId === userId) {
    setTyping(false);
  }
};


socket.on(
  "userTyping",
  handleUserTyping
);

socket.on(
  "userStoppedTyping",
  handleUserStoppedTyping
);


return () => {
  socket.off("connect", handleConnect);
  socket.off("receiveMessage", handleReceiveMessage);
  socket.off("messageSent", handleMessageSent);
  socket.off("messageError", handleMessageError);
  socket.off("messagesRead", handleMessagesRead);
  socket.off("userOnline", handleUserOnline);
  socket.off("userOffline", handleUserOffline);
  socket.off("presence", handlePresence);
  socket.off("connect", handleSocketConnect);
  socket.off("disconnect", handleSocketDisconnect);
  socket.off("connect_error", handleConnectError);
  socket.off("userTyping", handleUserTyping);
  socket.off("userStoppedTyping", handleUserStoppedTyping);
};

}, [fetchMessages, user, userId]);

  //handle send message 

const handleSend = async (e) => {
  e.preventDefault();

  if (!text.trim() || sending) {
    return;
  }

  if (!user?._id) {
    return;
  }

  if (!socket.connected) { setError("Messaging is reconnecting. Your message has not been sent yet."); return; }
  setError("");
  setSending(true);
  socket.timeout(10000).emit("sendMessage", {
    receiver: userId,
    text: text.trim(),
  }, (timeoutError, result) => {
    setSending(false);
    if (timeoutError) { setError("The server did not confirm this message. Check the conversation before retrying."); return; }
    if (result?.error) { setError(result.error); return; }
    const message = result?.message;
    if (message) setMessages((previous) => previous.some((item) => item._id === message._id) ? previous : [...previous, message]);
    setText("");
    socket.emit("stopTyping", { receiverId: userId });
  });
};

  if (!userId) return <ConversationList />;
      

  return (
    <div
      className="page messages-page"
    >
      <h1>{conversationUser?.username ? `Messages with @${conversationUser.username}` : "Messages"}</h1>
      <p>{online ? "Online" : "Offline"} · {connected ? "Connected" : "Reconnecting…"}</p>
      {error && <p role="alert">{error} {loading === false && <button type="button" onClick={fetchMessages}>Retry loading</button>}</p>}

      {loading && (
        <p>Loading messages...</p>
      )}

      <div className="message-history">
        {hasOlderMessages && <button type="button" disabled={loadingOlder} onClick={loadOlderMessages}>{loadingOlder ? "Loading…" : "Load earlier messages"}</button>}
        {typing && (
  <p>
    User is typing...
  </p>
)}
        {messages.length === 0 ? (
          <p>No messages yet.</p>
        ) : (
          messages.map((message) => (
            (() => { const sent = (message.sender?._id || message.sender) === (user?._id || user?.id); return (
            <div
              key={message._id}
              className={`message-bubble${sent ? " message-outgoing" : " message-incoming"}`}
            >
              <p>{message.text}</p>
              <small>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{sent ? ` · ${message.isRead ? "Read" : message.isDelivered ? "Delivered" : "Sent"}` : ""}</small>
            </div>
            ); })()
          ))
        )}
      </div>

      <form onSubmit={handleSend}>
        <input
  type="text"
  aria-label="Message"
  placeholder="Type a message..."
  value={text}
  maxLength={1000}
  disabled={!conversationUser}
  onChange={(e) => {
    const value = e.target.value;

    setText(value);

    if (user?._id) {
      if (value.trim()) {
        socket.emit("typing", {
          senderId: user._id,
          receiverId: userId,
        });
      } else {
        socket.emit("stopTyping", {
          senderId: user._id,
          receiverId: userId,
        });
      }
    }
  }}
  className="message-input"
/>
        <button className="message-send" disabled={!conversationUser || !connected || !text.trim() || sending} type="submit">
          {sending ? "Sending…" : "Send"}
        </button>
      </form>
    </div>
  );
};

const ConversationList = () => {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(socket.connected);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/messages");
      setConversations(data.conversations || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load conversations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onConnect = () => { setConnected(true); void load(); };
    const onDisconnect = () => setConnected(false);
    const onConnectError = () => { setConnected(false); setError("Messaging connection lost. Reconnecting…"); };
    const onIncoming = () => { void load(); };
    const onSent = () => { void load(); };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("receiveMessage", onIncoming);
    socket.on("messageSent", onSent);
    queueMicrotask(() => { void load(); });

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("receiveMessage", onIncoming);
      socket.off("messageSent", onSent);
    };
  }, [load]);

  return <main className="page messages-page"><h1>Messages</h1><p role="status">{connected ? "Live" : "Reconnecting…"}</p>{error && <p role="alert">{error} <button type="button" onClick={load}>Retry</button></p>}{loading ? <p role="status">Loading conversations…</p> : conversations.length ? conversations.map(({ user, lastMessage, unread }) => <button className="conversation-row" key={user._id} type="button" onClick={() => navigate(`/messages/${user._id}`)}><strong>@{user.username}</strong><span>{lastMessage.text}</span><small>{new Date(lastMessage.createdAt).toLocaleString()}</small>{unread > 0 && <b aria-label={`${unread} unread messages`}>{unread}</b>}</button>) : !error && <p>No conversations yet. <Link to="/explore">Explore people and start a message.</Link></p>}</main>;
};

export default Messages;

