const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 30;

export const encodeFeedCursor = (post) => Buffer.from(JSON.stringify({
  v: 1,
  t: post.createdAt.getTime(),
  i: post._id.toString(),
})).toString("base64url");

export const parseFeedPagination = (query = {}) => {
  if (query.page !== undefined) return { error: "page pagination is not supported; use the cursor returned by the feed" };
  let limit = DEFAULT_LIMIT;
  if (query.limit !== undefined) {
    if (typeof query.limit !== "string" || !/^\d+$/.test(query.limit)) {
      return { error: "limit must be a whole number between 1 and 30" };
    }
    limit = Number(query.limit);
    if (limit < 1 || limit > MAX_LIMIT) {
      return { error: "limit must be a whole number between 1 and 30" };
    }
  }

  let cursor = null;
  if (query.cursor !== undefined) {
    if (typeof query.cursor !== "string" || query.cursor.length > 200) {
      return { error: "cursor is invalid" };
    }
    try {
      const value = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8"));
      if (value?.v !== 1 || !Number.isSafeInteger(value.t) || !Number.isFinite(new Date(value.t).getTime()) || value.t < 0 || !/^[a-f\d]{24}$/i.test(value.i)) {
        return { error: "cursor is invalid" };
      }
      cursor = { createdAt: new Date(value.t), id: value.i };
    } catch {
      return { error: "cursor is invalid" };
    }
  }

  return { limit, cursor };
};

export const buildFeedFilter = (userIds, cursor) => {
  const filter = { user: { $in: userIds } };
  if (cursor) {
    filter.$or = [
      { createdAt: { $lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
    ];
  }
  return filter;
};
