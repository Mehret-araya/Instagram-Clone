import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";

const Connections = () => {
  const { id, relation } = useParams();
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (requestedPage) => {
    const { data } = await api.get(`/users/${id}/${relation}?page=${requestedPage}&limit=30`);
    setUsers((items) => requestedPage === 1 ? data.users || [] : [...items, ...(data.users || [])]);
    setPage(requestedPage);
    setHasMore(Boolean(data.hasMore));
  }, [id, relation]);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      load(1).catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Could not load accounts."); }).finally(() => { if (active) setLoading(false); });
    });
    return () => { active = false; };
  }, [load]);
  const more = async () => { setLoadingMore(true); try { await load(page + 1); } catch { setError("Could not load more accounts."); } finally { setLoadingMore(false); } };
  return <main className="page connections-page"><h1>{relation === "followers" ? "Followers" : "Following"}</h1>{error && <p role="alert">{error}</p>}{loading ? <p>Loading accounts…</p> : users.length ? <div className="connections-list">{users.map((account) => <Link key={account._id} to={`/profile/${account._id}`}><span className="connection-avatar">{account.profilePicture ? <img src={account.profilePicture} alt="" /> : account.username?.[0]?.toUpperCase()}</span><span><strong>@{account.username}</strong><small>{account.bio || (account.isPrivate ? "Private account" : "On Instagram Clone")}</small></span></Link>)}</div> : <p>No accounts to show.</p>}{hasMore && <button type="button" disabled={loadingMore} onClick={more}>{loadingMore ? "Loading…" : "Load more"}</button>}</main>;
};

export default Connections;
