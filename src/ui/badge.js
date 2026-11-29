import { h } from '../utils/dom.js';
import { languageLabel, LANGUAGE_VALUES } from '../constants.js';

/** 言語バッジ（Python: アンバー / Processing: ブルー） */
export function languageBadge(language) {
  const known = LANGUAGE_VALUES.includes(language);
  return h('span', { class: `badge badge--${known ? language : 'unknown'}` }, languageLabel(language));
}
