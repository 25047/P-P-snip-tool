import test from 'node:test';
import assert from 'node:assert/strict';
import { combineSnippetCode, buildProcessingTemplate } from '../src/utils/processingTest.js';

test('combineSnippetCode: Processing の本体とテストコードを \\n\\n でそのまま連結する', () => {
  const code = 'void drawDot(float x, float y) {\n  point(x, y);\n}\n';
  const testCode = 'void setup(){\n  noLoop();\n}\n\nvoid draw(){\n  drawDot(10, 20);\n}';
  const expected =
    'void drawDot(float x, float y) {\n  point(x, y);\n}\n\nvoid setup(){\n  noLoop();\n}\n\nvoid draw(){\n  drawDot(10, 20);\n}';
  assert.equal(combineSnippetCode(code, testCode), expected);
});

test('combineSnippetCode: Python の本体とテストコードを \\n\\n でそのまま連結する', () => {
  const code = 'def add(a, b):\n    return a + b';
  const testCode = 'print(add(2, 3))';
  assert.equal(combineSnippetCode(code, testCode), 'def add(a, b):\n    return a + b\n\nprint(add(2, 3))');
});

test('combineSnippetCode: CRLFをLFに正規化し、空のtest_codeでは本体コードのみ返す', () => {
  assert.equal(combineSnippetCode('int x = 1;\r\n', '   \r\n  '), 'int x = 1;');
  assert.equal(combineSnippetCode('int x = 1;\r\n', '\r\nprintln(x);\r\n'), 'int x = 1;\n\nprintln(x);');
});

test('buildProcessingTemplate: インデント幅2でテンプレートとカーソル位置を生成する', () => {
  const { text, cursorOffset } = buildProcessingTemplate(2);
  const expected = 'void setup(){\n  noLoop();\n}\n\nvoid draw(){\n  \n}';
  assert.equal(text, expected);
  assert.equal(text.slice(0, cursorOffset), 'void setup(){\n  noLoop();\n}\n\nvoid draw(){\n  ');
  assert.equal(text.slice(cursorOffset), '\n}');
});

test('buildProcessingTemplate: インデント幅4でテンプレートとカーソル位置を生成する', () => {
  const { text, cursorOffset } = buildProcessingTemplate(4);
  const expected = 'void setup(){\n    noLoop();\n}\n\nvoid draw(){\n    \n}';
  assert.equal(text, expected);
  assert.equal(text.slice(0, cursorOffset), 'void setup(){\n    noLoop();\n}\n\nvoid draw(){\n    ');
  assert.equal(text.slice(cursorOffset), '\n}');
});
