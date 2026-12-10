import { isIP } from "node:net";
import { ipKeyGenerator } from "express-rate-limit";

export const getRateLimitKey = (req, { production = process.env.NODE_ENV === "production" } = {}) => {
  const cloudflareClientIp = req.get?.("cf-connecting-ip") || req.headers?.["cf-connecting-ip"];
  if (production && typeof cloudflareClientIp === "string" && isIP(cloudflareClientIp)) {
    return ipKeyGenerator(cloudflareClientIp);
  }

  return typeof req.ip === "string" && isIP(req.ip) ? ipKeyGenerator(req.ip) : "unknown-client";
};
