// 言語の定義（DB の language カラムは小文字の 'python' | 'processing'）
export const LANGUAGES = [
  { value: 'python', label: 'Python', defaultIndent: 4 },
  { value: 'processing', label: 'Processing', defaultIndent: 2 },
];

export const LANGUAGE_VALUES = LANGUAGES.map((l) => l.value);

export const DEFAULT_LANGUAGE = 'python';

export const INDENT_OPTIONS = [2, 4];

export const TITLE_MAX_LENGTH = 200;

export function languageLabel(value) {
  return LANGUAGES.find((l) => l.value === value)?.label ?? String(value ?? '');
}

export function defaultIndentFor(language) {
  return LANGUAGES.find((l) => l.value === language)?.defaultIndent ?? 4;
}
