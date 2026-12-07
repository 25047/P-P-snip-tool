// テストコードの単純連結・Processing 向けテンプレート生成の純粋関数群

function normalizeNewlines(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n');
}

/**
 * 本体コードとテストコードを空行（\n\n）でそのまま連結する（Processing / Python 共通）。
 * テストコードが空（または空白のみ）の場合は本体コードのみを返す。
 * @param {string} code
 * @param {string} testCode
 * @returns {string}
 */
export function combineSnippetCode(code, testCode) {
  const base = normalizeNewlines(code).replace(/\s+$/, '');
  const test = normalizeNewlines(testCode).replace(/^\n+|\s+$/g, '');
  if (!test) return base;
  return `${base}\n\n${test}`;
}

/**
 * Processing テストコード用の setup/draw テンプレートと、
 * void draw(){ 内側の空行（インデント末尾）のカーソル位置を返す。
 * @param {number} [indentSize=2]
 * @returns {{ text: string, cursorOffset: number }}
 */
export function buildProcessingTemplate(indentSize = 2) {
  const pad = ' '.repeat(indentSize);
  const beforeCursor = `void setup(){\n${pad}noLoop();\n}\n\nvoid draw(){\n${pad}`;
  const text = `${beforeCursor}\n}`;
  return { text, cursorOffset: beforeCursor.length };
}
