export const normalizeLoginIdentifier = (value) =>
  typeof value === "string" ? value.trim().replace(/^@/, "") : "";
