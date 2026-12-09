import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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

  // Get conversation
  const fetchMessages = useCallback(async () => {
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
const handleMessagesRead = (data) => {
  if (data.readerId === userId) setMessages((previous) => previous.map((message) => (message.sender?._id || message.sender) === (user?._id || user?.id) ? { ...message, isRead: true } : message));
};
const handleUserOnline = (data) => { if (data.userId === userId) setOnline(true); };
const handleUserOffline = (data) => { if (data.userId === userId) setOnline(false); };

socket.on(
  "receiveMessage",
  handleReceiveMessage
);
socket.on("messageSent", handleMessageSent);
socket.on("messageError", handleMessageError);
socket.on("messagesRead", handleMessagesRead);
socket.on("userOnline", handleUserOnline);
socket.on("userOffline", handleUserOffline);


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
  socket.off("userTyping", handleUserTyping);
  socket.off("userStoppedTyping", handleUserStoppedTyping);
};

}, [fetchMessages, user, userId]);

  //handle send message 

const handleSend = async (e) => {
  e.preventDefault();

  if (!text.trim()) {
    return;
  }

  if (!user?._id) {
    return;
  }

  socket.emit("sendMessage", {
    receiver: userId,
    text: text.trim(),
  });

  setError("");
  setText("");
};

  if (!userId) return <ConversationList />;
      

  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "30px auto",
        padding: "20px",
      }}
    >
      <h1>{conversationUser?.username ? `Messages with @${conversationUser.username}` : "Messages"}</h1>
      <p>{online ? "Online" : "Offline"}</p>
      {error && <p role="alert">{error}</p>}

      {loading && (
        <p>Loading messages...</p>
      )}

      <div
        style={{
          border: "1px solid #ddd",
          borderRadius: "10px",
          padding: "15px",
          minHeight: "300px",
          marginBottom: "15px",
        }}
      >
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
              style={{
                padding: "10px",
                marginBottom: "8px",
                marginLeft: sent ? "auto" : 0,
                maxWidth: "82%",
                backgroundColor: sent ? "color-mix(in srgb, var(--accent) 20%, var(--surface))" : "color-mix(in srgb, var(--muted) 12%, var(--surface))",
                borderRadius: "8px",
              }}
            >
              <p>{message.text}</p>
              <small>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{sent ? ` · ${message.isRead ? "Read" : "Sent"}` : ""}</small>
            </div>
            ); })()
          ))
        )}
      </div>

      <form onSubmit={handleSend}>
        <input
  type="text"
  placeholder="Type a message..."
  value={text}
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
  style={{
    width: "75%",
    padding: "12px",
    boxSizing: "border-box",
  }}
/>
        <button
          type="submit"
          style={{
            width: "25%",
            padding: "12px",
          }}
        >
          Send
        </button>
      </form>
    </div>
  );
};

const ConversationList = () => {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  useEffect(() => {
    api.get("/messages").then(({ data }) => setConversations(data.conversations || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);
  return <main className="page"><h1>Messages</h1>{loading ? <p>Loading conversations…</p> : conversations.length ? conversations.map(({ user, lastMessage, unread }) => <button className="conversation-row" key={user._id} onClick={() => navigate(`/messages/${user._id}`)}><strong>{user.username}</strong><span>{lastMessage.text}</span>{unread > 0 && <b>{unread}</b>}</button>) : <p>No conversations yet. Visit Explore and message someone.</p>}</main>;
};

export default Messages;

