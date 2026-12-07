// Processing 向けテスト用コード連結・void setup() 自動ラップの純粋関数群

function normalizeNewlines(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n');
}

/** 文字列リテラルやコメント内の誤検知を抑えるため、行コメント・ブロックコメントを簡易除去する */
function stripComments(text) {
  return normalizeNewlines(text)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

/** コード内に void setup( の定義が含まれているか判定する */
export function hasSetupDefinition(text) {
  return /\bvoid\s+setup\s*\(/.test(stripComments(text));
}

/**
 * 自動ラップの初期値を判定する。
 * 本体コードまたはテストコードに既に void setup( があれば false（そのまま連結）、なければ true（自動ラップ）。
 */
export function shouldAutoWrapSetup(code, testCode) {
  return !(hasSetupDefinition(code) || hasSetupDefinition(testCode));
}

/** テストコード内に noLoop() 呼び出しが既に含まれているか判定する */
export function hasNoLoopCall(testCode) {
  return /\bnoLoop\s*\(\s*\)/.test(stripComments(testCode));
}

/**
 * 空行以外の各行頭に指定スペース数のインデントを付与する（空行には余計なスペースを入れない）。
 */
export function indentLines(text, spaces = 2) {
  const pad = ' '.repeat(spaces);
  return normalizeNewlines(text)
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : `${pad}${line}`))
    .join('\n');
}

/**
 * Processing の本体コードとテスト用コードを連結・整形する。
 * @param {string} code
 * @param {string} testCode
 * @param {{ wrapInSetup?: boolean, indentSize?: number }} [options]
 * @returns {string}
 */
export function buildProcessingTestCode(code, testCode, { wrapInSetup = true, indentSize = 2 } = {}) {
  const base = normalizeNewlines(code).replace(/\s+$/, '');
  const test = normalizeNewlines(testCode).replace(/^\n+|\s+$/g, '');

  if (!test) return base;

  if (!wrapInSetup) {
    return `${base}\n\n\n${test}`;
  }

  const indented = indentLines(test, indentSize);
  const pad = ' '.repeat(indentSize);
  const noLoopLine = hasNoLoopCall(test) ? '' : `\n${pad}noLoop();`;
  return `${base}\n\n\nvoid setup() {\n${indented}${noLoopLine}\n}`;
}
