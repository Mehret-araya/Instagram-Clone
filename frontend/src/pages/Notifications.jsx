
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import socket from "../services/socket";

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [pendingRequests, setPendingRequests] = useState([]);

  const fetchNotifications = async (requestedPage = 1) => {
    try {
      const response = await api.get(`/notifications?page=${requestedPage}&limit=20`);
      setHasMore(Boolean(response.data.hasMore));
      setPage(requestedPage);
      setNotifications((items) => {
        const incoming = response.data.notifications || [];
        const known = new Set(incoming.map((item) => item._id));
        return requestedPage === 1
          ? [...incoming, ...items.filter((item) => !known.has(item._id))]
          : [...items, ...incoming.filter((item) => !items.some((current) => current._id === item._id))];
      });
    } catch {
      setError("Could not load notifications.");
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    await fetchNotifications(page + 1);
    setLoadingMore(false);
  };

  useEffect(() => {
    queueMicrotask(fetchNotifications);
    api.get("/follow/requests").then(({ data }) => setPendingRequests(data.requests || [])).catch(() => {});
    const onNotification = (notification) => setNotifications((items) => items.some((item) => item._id === notification._id) ? items : [notification, ...items]);
    socket.on("newNotification", onNotification);
    return () => socket.off("newNotification", onNotification);
  }, []);

  const handleMarkAsRead = async (notificationId) => {
    if (notifications.find((notification) => notification._id === notificationId)?.isRead) return;
    try {
      await api.put(
        `/notifications/${notificationId}/read`
      );
      window.dispatchEvent(new Event("notification-read"));

      setNotifications((previous) =>
        previous.map((notification) =>
          notification._id === notificationId
            ? {
                ...notification,
                isRead: true,
              }
            : notification
        )
      );
    } catch { setError("Could not update notification."); }
  };

  const handleFollowRequest = async (notification, action) => {
    try {
      await api.post(`/follow/requests/${notification.sender?._id}`, { action });
      setPendingRequests((items) => items.filter((item) => item.from?._id !== notification.sender?._id));
      await handleMarkAsRead(notification._id);
      setNotifications((items) => items.filter((item) => item._id !== notification._id));
    } catch (error) {
      window.alert(error.response?.data?.message || "Could not update the follow request.");
    }
  };

  const handlePendingRequest = async (requesterId, action) => {
    try {
      const { data } = await api.post(`/follow/requests/${requesterId}`, { action });
      setPendingRequests((items) => items.filter((item) => item.from?._id !== requesterId));
      setNotifications((items) => items.map((item) => item.type === "follow_request" && item.sender?._id === requesterId ? { ...item, isRead: true } : item));
      for (let index = 0; index < (data.notificationsMarkedRead || 0); index += 1) window.dispatchEvent(new Event("notification-read"));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update the follow request.");
    }
  };

  if (loading) {
    return <h2>Loading notifications...</h2>;
  }

  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "30px auto",
        padding: "20px",
      }}
    >
      <h1>Notifications</h1>
      {error && <p role="alert">{error}</p>}

      <section className="pending-requests" aria-labelledby="pending-requests-title">
        <h2 id="pending-requests-title">Follow requests {pendingRequests.length > 0 && <span>({pendingRequests.length})</span>}</h2>
        {pendingRequests.length === 0 ? <p>No pending requests.</p> : pendingRequests.map((request) => <div className="pending-request-row" key={request.id || request.from?._id}>
          <Link to={`/profile/${request.from?._id}`} className="pending-request-person">{request.from?.profilePicture ? <img src={request.from.profilePicture} alt="" /> : <span>{request.from?.username?.[0]?.toUpperCase()}</span>}<strong>@{request.from?.username}</strong></Link>
          <div className="request-actions"><button type="button" onClick={() => handlePendingRequest(request.from._id, "accept")}>Approve</button><button type="button" onClick={() => handlePendingRequest(request.from._id, "decline")}>Decline</button></div>
        </div>)}
      </section>

      {notifications.length === 0 ? (
        <p>No notifications yet.</p>
      ) : (
        notifications.map((notification) => (
          <div
            key={notification._id}
            onClick={() =>
              handleMarkAsRead(notification._id)
            }
            style={{
              border: "1px solid #ddd",
              borderRadius: "8px",
              padding: "12px",
              marginBottom: "10px",
              cursor: "pointer",
              backgroundColor:
                notification.isRead
                  ? "var(--surface)"
                  : "color-mix(in srgb, var(--accent) 12%, var(--surface))",
            }}
          >
            <strong>
              {notification.sender?.username ||
                "Someone"}
            </strong>

            <p>
              {notification.message}
            </p>

            <small>
              {new Date(
                notification.createdAt
              ).toLocaleString()}
            </small>

            {!notification.isRead && (
              <small
                style={{
                  display: "block",
                  marginTop: "5px",
                  fontWeight: "bold",
                }}
              >
                New
              </small>
            )}
            {notification.type === "follow_request" && !notification.isRead && (
              <div className="request-actions">
                <button type="button" onClick={(event) => { event.stopPropagation(); handleFollowRequest(notification, "accept"); }}>Accept</button>
                <button type="button" onClick={(event) => { event.stopPropagation(); handleFollowRequest(notification, "decline"); }}>Decline</button>
              </div>
            )}
          </div>
        ))
      )}
      {hasMore && <button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "Load more"}</button>}
    </div>
  );
};

export default Notifications;

