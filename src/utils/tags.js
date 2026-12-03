/**
 * タグ入力文字列（カンマ・全角読点・半角/全角スペース区切り）を配列へパースする。
 * 先頭の '#' を除去し、空要素・重複を取り除いて入力順を維持する。
 * @param {string | string[] | null | undefined} raw
 * @returns {string[]}
 */
export function parseTags(raw) {
  const parts = Array.isArray(raw) ? raw.map((x) => String(x ?? '')) : String(raw ?? '').split(/[\s,、]+/);
  const seen = new Set();
  const result = [];
  for (const part of parts) {
    const clean = part.trim().replace(/^#+/, '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

/**
 * タグ配列をフォーム入力用の文字列に整形する。
 * @param {string[] | null | undefined} tags
 * @returns {string}
 */
export function formatTagsInput(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return '';
  return tags.join(', ');
}

/**
 * 2つのタグ配列が順序・内容ともに一致するか判定する（未保存ガード用）。
 * @param {string[]} a
 * @param {string[]} b
 */
export function areTagsEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
