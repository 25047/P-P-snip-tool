import { h, iconEl } from '../utils/dom.js';
import { formatDateTime, countLines } from '../utils/format.js';
import { copyText } from '../utils/clipboard.js';
import { highlightCode } from '../lib/highlighter.js';
import { icons } from './icons.js';
import { languageBadge } from './badge.js';

const COPIED_FEEDBACK_MS = 1600;

function backButton(onBack) {
  return h(
    'button',
    { type: 'button', class: 'btn btn--ghost back-btn only-mobile', onClick: onBack },
    iconEl(icons.arrowLeft),
    h('span', {}, '一覧に戻る'),
  );
}

/**
 * 右ペイン：未選択・空状態・エラー時のプレースホルダー。
 * @param {HTMLElement} container
 * @param {{variant?: 'default'|'error'|'loading', icon?: string, title: string, text?: string, action?: HTMLElement}} opts
 */
export function renderPlaceholder(container, { variant = 'default', icon = icons.code, title, text, action }) {
  container.replaceChildren(
    h(
      'div',
      { class: `placeholder placeholder--${variant}` },
      variant === 'loading'
        ? h('div', { class: 'placeholder__icon' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }))
        : h('div', { class: 'placeholder__icon' }, iconEl(icon)),
      h('p', { class: 'placeholder__title' }, title),
      text ? h('p', { class: 'placeholder__text' }, text) : null,
      action ?? null,
    ),
  );
}

/**
 * 右ペイン：スニペット詳細。
 * @returns {{ setBusy: (busy: boolean) => void, focusHeading: () => void }}
 */
export function renderSnippetView(container, snippet, { onBack, onEdit, onDelete, onCopyFailed, onTagClick }) {
  // コピーボタン（完了時にチェックマークへ短時間切替。渡す文字列は必ず元のプレーンテキスト生コード）
  const copyIcon = iconEl(icons.copy);
  const copyLabel = h('span', {}, 'コピー');
  const copyBtn = h(
    'button',
    { type: 'button', class: 'btn btn--primary copy-btn', 'aria-live': 'polite' },
    copyIcon,
    copyLabel,
  );
  let copiedTimer = null;
  const setCopied = (done) => {
    copyBtn.classList.toggle('is-copied', done);
    copyIcon.innerHTML = done ? icons.check : icons.copy;
    copyLabel.textContent = done ? 'コピーしました' : 'コピー';
  };
  copyBtn.addEventListener('click', async () => {
    const ok = await copyText(snippet.code);
    if (!ok) {
      onCopyFailed?.();
      return;
    }
    setCopied(true);
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
  });

  const editBtn = h(
    'button',
    { type: 'button', class: 'btn', onClick: onEdit },
    iconEl(icons.edit),
    h('span', {}, '編集'),
  );
  const deleteBtn = h(
    'button',
    { type: 'button', class: 'btn btn--danger', onClick: onDelete },
    iconEl(icons.trash),
    h('span', {}, '削除'),
  );

  const heading = h('h2', { class: 'detail__title', tabindex: '-1' }, snippet.title);
  const lines = countLines(snippet.code);

  // タグ（入力されている場合のみ表示。クリックでそのタグで絞り込み）
  const tags = Array.isArray(snippet.tags) ? snippet.tags.filter(Boolean) : [];
  const tagsEl =
    tags.length > 0
      ? h(
          'div',
          { class: 'detail__tags', 'aria-label': 'タグ' },
          tags.map((tag) =>
            h(
              'button',
              {
                type: 'button',
                class: 'detail-tag',
                title: `タグ「${tag}」で絞り込む`,
                onClick: () => onTagClick?.(tag),
              },
              iconEl(icons.tag, 'detail-tag__icon'),
              h('span', {}, tag),
            ),
          ),
        )
      : null;

  // 補足メモ（入力されている場合のみ表示）
  const memoText = (snippet.memo ?? '').trim();
  const memoEl = memoText
    ? h(
        'section',
        { class: 'detail-memo', 'aria-label': '補足メモ' },
        h('div', { class: 'detail-memo__head' }, iconEl(icons.note, 'detail-memo__icon'), h('span', {}, '補足メモ')),
        h('p', { class: 'detail-memo__body' }, snippet.memo),
      )
    : null;

  // シンタックスハイライト＋行番号ガター
  const { html: highlightedHtml, lineCount } = highlightCode(snippet.code, snippet.language);
  const gutterEl = h(
    'div',
    { class: 'code-viewer__gutter', 'aria-hidden': 'true' },
    Array.from({ length: lineCount }, (_, i) => h('span', { class: 'code-viewer__ln' }, String(i + 1))),
  );
  const codeEl = h('code', { class: `language-${snippet.language}` });
  codeEl.innerHTML = highlightedHtml;
  const codeViewer = h(
    'div',
    { class: 'code-viewer' },
    gutterEl,
    h('pre', { class: 'code-block', tabindex: '0', 'aria-label': 'コード' }, codeEl),
  );

  container.replaceChildren(
    h(
      'article',
      { class: 'detail' },
      backButton(onBack),
      h(
        'header',
        { class: 'detail__header' },
        h('div', { class: 'detail__badges' }, languageBadge(snippet.language)),
        heading,
        h(
          'p',
          { class: 'detail__meta' },
          `更新 ${formatDateTime(snippet.updated_at)}`,
          h('span', { class: 'detail__meta-sep', 'aria-hidden': 'true' }, '/'),
          `${lines} 行`,
        ),
        tagsEl,
      ),
      h(
        'div',
        { class: 'detail__actions' },
        h('div', { class: 'detail__actions-primary' }, copyBtn, editBtn),
        h('div', { class: 'detail__actions-danger' }, deleteBtn),
      ),
      memoEl,
      codeViewer,
    ),
  );

  return {
    setBusy(busy) {
      [copyBtn, editBtn, deleteBtn].forEach((b) => (b.disabled = busy));
    },
    focusHeading() {
      heading.focus({ preventScroll: true });
    },
  };
}

export { backButton };
