const isProductionBuild = import.meta.env.PROD;
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();

if (isProductionBuild) {
  if (!configuredApiUrl) {
    throw new Error("Set VITE_API_URL to the HTTPS production API base URL ending in /api before building.");
  }

  let parsedApiUrl;
  try { parsedApiUrl = new URL(configuredApiUrl); }
  catch { throw new Error("VITE_API_URL must be a valid HTTPS URL ending in /api."); }

  if (parsedApiUrl.protocol !== "https:" || !parsedApiUrl.pathname.replace(/\/+$/, "").endsWith("/api")) {
    throw new Error("VITE_API_URL must be an HTTPS URL ending in /api.");
  }

  if (configuredSocketUrl) {
    let parsedSocketUrl;
    try { parsedSocketUrl = new URL(configuredSocketUrl); }
    catch { throw new Error("VITE_SOCKET_URL must be an HTTPS Socket.IO origin."); }
    if (parsedSocketUrl.protocol !== "https:" || parsedSocketUrl.pathname !== "/" || parsedSocketUrl.search || parsedSocketUrl.hash) {
      throw new Error("VITE_SOCKET_URL must be an HTTPS origin without a path, query, or fragment.");
    }
  }
}

export const API_URL = configuredApiUrl || "http://localhost:5000/api";
export const SOCKET_URL = configuredSocketUrl || new URL(API_URL).origin;
