/** Parses ?limit=&offset= from a request query, with sane bounds. */
function parsePagination(query, { defaultLimit = 50, maxLimit = 200 } = {}) {
  let limit = parseInt(query.limit, 10);
  let offset = parseInt(query.offset, 10);

  if (!Number.isFinite(limit) || limit <= 0) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  if (!Number.isFinite(offset) || offset < 0) offset = 0;

  return { limit, offset };
}

module.exports = { parsePagination };
