/**
 * スニペット一覧から存在するタグを抽出し、出現回数降順（同数は辞書順）で返す。
 * @param {Array<{tags?: string[]}>} snippets
 * @returns {Array<{name: string, count: number}>}
 */
export function extractTags(snippets) {
  const counts = new Map();
  for (const s of snippets) {
    if (!Array.isArray(s.tags)) continue;
    for (const tag of s.tags) {
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));
}

/**
 * 検索語・言語・タグのAND条件でスニペットを絞り込む。
 * @param {Array<object>} snippets
 * @param {{searchQuery: string, filterLanguage: string, filterTag: string | null}} criteria
 */
export function filterSnippets(snippets, { searchQuery, filterLanguage, filterTag }) {
  const tokens = String(searchQuery ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return snippets.filter((s) => {
    if (filterLanguage && filterLanguage !== 'all' && s.language !== filterLanguage) {
      return false;
    }
    if (filterTag !== null) {
      if (!Array.isArray(s.tags) || !s.tags.includes(filterTag)) return false;
    }
    if (tokens.length > 0) {
      const haystack = [
        s.title ?? '',
        Array.isArray(s.tags) ? s.tags.join(' ') : '',
        s.memo ?? '',
        s.code ?? '',
      ]
        .join('\n')
        .toLowerCase();
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }
    return true;
  });
}

/** いずれかの検索・絞り込み条件が有効かどうか */
export function hasActiveFilter({ searchQuery, filterLanguage, filterTag }) {
  return Boolean(String(searchQuery ?? '').trim()) || (filterLanguage && filterLanguage !== 'all') || filterTag !== null;
}
