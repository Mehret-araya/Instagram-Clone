import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./AuthContextValue";
import socket from "../services/socket";

const AuthProvider = ({ children }) => {
  const userId = user?._id || user?.id;
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");

    if (!savedUser) {
      return null;
    }

    let parsedUser;
    try { parsedUser = JSON.parse(savedUser); } catch { return null; }

    const normalizedUser = {
      ...parsedUser,
      _id: parsedUser._id || parsedUser.id,
      id: parsedUser.id || parsedUser._id,
    };

    return normalizedUser;
  });

  const login = useCallback((userData) => {
    const normalizedUser = {
      ...userData,
      _id: userData._id || userData.id,
      id: userData.id || userData._id,
    };

    setUser(normalizedUser);

    localStorage.setItem(
      "user",
      JSON.stringify(normalizedUser)
    );
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener("auth:unauthorized", onUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", onUnauthorized);
  }, [logout]);

  useEffect(() => {
    const onRevoked = () => logout();
    socket.on("sessionRevoked", onRevoked);
    const token = localStorage.getItem("token");
    if (!userId || !token) {
      socket.disconnect();
      return () => socket.off("sessionRevoked", onRevoked);
    }
    socket.auth = { token };
    const join = () => socket.emit("join");
    socket.on("connect", join);
    socket.connect();
    if (socket.connected) join();
    return () => {
      socket.off("connect", join);
      socket.off("sessionRevoked", onRevoked);
      socket.disconnect();
    };
  }, [logout, userId]);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
