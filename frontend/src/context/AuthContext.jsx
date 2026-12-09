import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContextValue";
import socket from "../services/socket";
import { isValidAuthSession, loadAuthSession, normalizeSessionUser, readTokenExpiry } from "./authSession";

const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(() => loadAuthSession());
  const sessionRef = useRef(session);
  const { user, token } = session;
  const userId = user?._id || user?.id;
  const sessionValid = isValidAuthSession(token, user);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    socket.disconnect();
    const nextSession = { token: null, user: null };
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, []);

  const login = useCallback((userData) => {
    const nextUser = normalizeSessionUser(userData);
    const nextToken = localStorage.getItem("token");
    if (!isValidAuthSession(nextToken, nextUser)) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      throw new Error("The sign-in session is invalid or expired. Please try again.");
    }
    localStorage.setItem("user", JSON.stringify(nextUser));
    const nextSession = { token: nextToken, user: nextUser };
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, []);

  const setUser = useCallback((value) => {
    const previous = sessionRef.current;
    const candidate = typeof value === "function" ? value(previous.user) : value;
    const nextUser = normalizeSessionUser(candidate);
    if (!nextUser || !isValidAuthSession(previous.token, nextUser)) return;
    localStorage.setItem("user", JSON.stringify(nextUser));
    const nextSession = { ...previous, user: nextUser };
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener("auth:unauthorized", onUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", onUnauthorized);
  }, [logout]);

  useEffect(() => {
    if (!sessionValid) {
      if (token) {
        const timeout = window.setTimeout(logout, 0);
        return () => window.clearTimeout(timeout);
      }
      socket.disconnect();
      return undefined;
    }

    const expiresAt = readTokenExpiry(token);
    const timeout = window.setTimeout(logout, Math.max(0, expiresAt - Date.now()));
    const onRevoked = () => logout();
    socket.on("sessionRevoked", onRevoked);
    socket.auth = { token };
    const join = () => socket.emit("join");
    socket.on("connect", join);
    socket.connect();
    if (socket.connected) join();

    return () => {
      window.clearTimeout(timeout);
      socket.off("connect", join);
      socket.off("sessionRevoked", onRevoked);
      socket.disconnect();
    };
  }, [logout, sessionValid, token, userId]);

  useEffect(() => {
    const syncOtherTab = (event) => {
      if (event.key === "token" && event.newValue === null) {
        logout();
        return;
      }
      if (event.key !== "user") return;
      const next = loadAuthSession();
      sessionRef.current = next;
      setSession(next);
    };
    window.addEventListener("storage", syncOtherTab);
    return () => window.removeEventListener("storage", syncOtherTab);
  }, [logout]);

  return <AuthContext.Provider value={{ user, setUser, login, logout }}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
