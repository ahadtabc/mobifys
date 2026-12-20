// Query & Pagination Helpers: reusable building blocks for search regexes and pagination

export const escapeRegex = (value = '') =>
  String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const buildSearchRegex = (term = '', { exact = false } = {}) => {
  const clean = String(term || '').trim();
  if (!clean) return null;
  const pattern = exact ? `^${escapeRegex(clean)}$` : escapeRegex(clean);
  return new RegExp(pattern, 'i');
};

export const parsePagination = (page = 1, limit = 10, maxLimit = 50) => {
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const perPage = Math.min(maxLimit, Math.max(1, parseInt(limit, 10) || 10));
  return {
    page: currentPage,
    limit: perPage,
    skip: (currentPage - 1) * perPage,
  };
};

export const buildPaginationMeta = (total = 0, page = 1, limit = 10) => ({
  total,
  page,
  limit,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
