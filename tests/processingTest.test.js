import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasSetupDefinition,
  shouldAutoWrapSetup,
  hasNoLoopCall,
  indentLines,
  buildProcessingTestCode,
} from '../src/utils/processingTest.js';

test('hasSetupDefinition: void setup() の有無とコメント除外を判定する', () => {
  assert.equal(hasSetupDefinition('int add(int a, int b) { return a + b; }'), false);
  assert.equal(hasSetupDefinition('void setup() {\n  size(400, 400);\n}'), true);
  assert.equal(hasSetupDefinition('void  setup  ( ) {}'), true);
  assert.equal(hasSetupDefinition('// void setup() {\nint x = 1;'), false);
  assert.equal(hasSetupDefinition('/* void setup() {} */\nint x = 1;'), false);
});

test('shouldAutoWrapSetup: 本体・テストのどちらかに void setup() があれば false', () => {
  assert.equal(shouldAutoWrapSetup('int f(int x) { return x * 2; }', 'println(f(3));'), true);
  assert.equal(shouldAutoWrapSetup('void setup() { size(200, 200); }', 'println(1);'), false);
  assert.equal(shouldAutoWrapSetup('class Box {}', 'void setup() {\n  new Box();\n}'), false);
  assert.equal(shouldAutoWrapSetup('// void setup() は後で書く\nint x = 1;', 'println(x);'), true);
});

test('hasNoLoopCall: noLoop() 呼び出しの有無を判定する', () => {
  assert.equal(hasNoLoopCall('println(1);'), false);
  assert.equal(hasNoLoopCall('println(1);\nnoLoop();'), true);
  assert.equal(hasNoLoopCall('// noLoop();\nprintln(1);'), false);
});

test('indentLines: 空行以外にインデントを付与し空行にはスペースを付けない', () => {
  const input = 'size(200, 200);\n\nbackground(255);';
  assert.equal(indentLines(input, 2), '  size(200, 200);\n\n  background(255);');
});

test('buildProcessingTestCode: ラップON時に空行2つ＋void setup()＋noLoop()で連結する', () => {
  const code = 'int add(int a, int b) {\n  return a + b;\n}\n';
  const testCode = 'println(add(2, 3));\nprintln(add(10, 20));';
  const expected = [
    'int add(int a, int b) {',
    '  return a + b;',
    '}',
    '',
    '',
    'void setup() {',
    '  println(add(2, 3));',
    '  println(add(10, 20));',
    '  noLoop();',
    '}',
  ].join('\n');

  assert.equal(buildProcessingTestCode(code, testCode, { wrapInSetup: true }), expected);
});

test('buildProcessingTestCode: test_code に既に noLoop() がある場合は重複させない', () => {
  const code = 'void drawDot() { point(10, 10); }';
  const testCode = 'size(100, 100);\ndrawDot();\nnoLoop();';
  const result = buildProcessingTestCode(code, testCode, { wrapInSetup: true });
  assert.equal((result.match(/noLoop\(\)/g) ?? []).length, 1);
});

test('buildProcessingTestCode: ラップOFF時は空行2つでそのまま連結する', () => {
  const code = 'class Ball {\n  float x;\n}';
  const testCode = 'void setup() {\n  Ball b = new Ball();\n}';
  const expected = 'class Ball {\n  float x;\n}\n\n\nvoid setup() {\n  Ball b = new Ball();\n}';
  assert.equal(buildProcessingTestCode(code, testCode, { wrapInSetup: false }), expected);
});

test('buildProcessingTestCode: CRLFを正規化し、空のtest_codeでは本体コードのみ返す', () => {
  assert.equal(buildProcessingTestCode('int x = 1;\r\n', '   \r\n  ', { wrapInSetup: true }), 'int x = 1;');
  assert.equal(
    buildProcessingTestCode('int x = 1;\r\n', 'println(x);\r\n', { wrapInSetup: false }),
    'int x = 1;\n\n\nprintln(x);',
  );
});
