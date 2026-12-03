import Prism from 'prismjs/components/prism-core.js';
import 'prismjs/components/prism-clike.js';
import 'prismjs/components/prism-java.js';
import 'prismjs/components/prism-python.js';

const GRAMMAR_MAP = {
  python: 'python',
  // Processing は Java ベースの構文
  processing: 'java',
};

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * コード文字列を Prism でハイライト済みの HTML 文字列へ変換する。
 * 未知の言語やエラー時はエスケープ済みのプレーンテキストにフォールバックする。
 * @param {string} code
 * @param {string} language
 * @returns {{ html: string, lineCount: number }}
 */
export function highlightCode(code, language) {
  const text = String(code ?? '');
  const prismLang = GRAMMAR_MAP[language];
  const grammar = prismLang ? Prism.languages[prismLang] : null;
  let html;
  if (grammar) {
    try {
      html = Prism.highlight(text, grammar, prismLang);
    } catch (err) {
      console.warn('[highlighter] Prism.highlight failed, falling back to plain text:', err);
      html = escapeHtml(text);
    }
  } else {
    html = escapeHtml(text);
  }
  const lineCount = text === '' ? 1 : text.replace(/\n$/, '').split('\n').length;
  return { html, lineCount };
}
