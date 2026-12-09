export const normalizeSessionUser = (user) => {
  if (!user || typeof user !== "object" || Array.isArray(user)) return null;
  const id = user._id || user.id;
  if (typeof id !== "string" || !id) return null;
  return { ...user, _id: id, id };
};

const readTokenClaims = (token) => {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
  } catch {
    return null;
  }
};

export const readTokenExpiry = (token) => {
  const claims = readTokenClaims(token);
  return Number.isFinite(claims?.exp) ? claims.exp * 1000 : null;
};

export const isValidAuthSession = (token, user, now = Date.now()) => {
  const normalizedUser = normalizeSessionUser(user);
  const claims = readTokenClaims(token);
  const expiresAt = Number.isFinite(claims?.exp) ? claims.exp * 1000 : null;
  return Boolean(normalizedUser && expiresAt && expiresAt > now && claims.id === normalizedUser.id);
};

export const loadAuthSession = (storage = globalThis.localStorage, now = Date.now()) => {
  try {
    const token = storage?.getItem("token");
    const storedUser = storage?.getItem("user");
    const user = normalizeSessionUser(storedUser ? JSON.parse(storedUser) : null);
    if (isValidAuthSession(token, user, now)) return { token, user };
  } catch {
    // Invalid storage data is treated as a signed-out session.
  }
  storage?.removeItem("token");
  storage?.removeItem("user");
  return { token: null, user: null };
};
