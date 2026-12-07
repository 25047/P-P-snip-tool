import { h, iconEl } from '../utils/dom.js';
import { formatDateTime, countLines } from '../utils/format.js';
import { copyText } from '../utils/clipboard.js';
import { highlightCode } from '../lib/highlighter.js';
import { shouldAutoWrapSetup, buildProcessingTestCode } from '../utils/processingTest.js';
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

/** 行番号＋シンタックスハイライト付きのコードビューア要素を生成する */
function buildCodeViewer(code, language, ariaLabel = 'コード') {
  const { html: highlightedHtml, lineCount } = highlightCode(code, language);
  const gutterEl = h(
    'div',
    { class: 'code-viewer__gutter', 'aria-hidden': 'true' },
    Array.from({ length: lineCount }, (_, i) => h('span', { class: 'code-viewer__ln' }, String(i + 1))),
  );
  const codeEl = h('code', { class: `language-${language}` });
  codeEl.innerHTML = highlightedHtml;
  return h(
    'div',
    { class: 'code-viewer' },
    gutterEl,
    h('pre', { class: 'code-block', tabindex: '0', 'aria-label': ariaLabel }, codeEl),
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
export function renderSnippetView(
  container,
  snippet,
  { onBack, onEdit, onDelete, onTogglePin, onCopyFailed, onTagClick },
) {
  const hasTestCode = Boolean((snippet.test_code ?? '').trim());
  const isProcessingTest = snippet.language === 'processing' && hasTestCode;
  const isPythonTest = snippet.language === 'python' && hasTestCode;

  // Processing 向け自動ラップ状態（永続化なし。setup() が含まれていれば初期 OFF、なければ ON）
  let wrapInSetup = isProcessingTest ? shouldAutoWrapSetup(snippet.code, snippet.test_code) : false;
  let activeCodeTab = 'main'; // 'main' | 'preview' | 'test'

  // ---- 本体コピーボタン（渡す文字列は必ず元のプレーンテキスト生コード） ----
  const copyIcon = iconEl(icons.copy);
  const copyLabel = h('span', {}, isProcessingTest ? '本体コピー' : 'コピー');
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
    copyLabel.textContent = done ? 'コピーしました' : isProcessingTest ? '本体コピー' : 'コピー';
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

  // ---- Processing向け「テスト用コード付きコピー」ボタン ----
  let testCopyBtn = null;
  if (isProcessingTest) {
    const testCopyIcon = iconEl(icons.flask);
    const testCopyLabel = h('span', {}, 'テスト用コード付きコピー');
    testCopyBtn = h(
      'button',
      { type: 'button', class: 'btn btn--accent-outline copy-btn', 'aria-live': 'polite' },
      testCopyIcon,
      testCopyLabel,
    );
    let testCopiedTimer = null;
    const setTestCopied = (done) => {
      testCopyBtn.classList.toggle('is-copied', done);
      testCopyIcon.innerHTML = done ? icons.check : icons.flask;
      testCopyLabel.textContent = done ? 'コピーしました' : 'テスト用コード付きコピー';
    };
    testCopyBtn.addEventListener('click', async () => {
      const combined = buildProcessingTestCode(snippet.code, snippet.test_code, { wrapInSetup });
      const ok = await copyText(combined);
      if (!ok) {
        onCopyFailed?.();
        return;
      }
      setTestCopied(true);
      clearTimeout(testCopiedTimer);
      testCopiedTimer = setTimeout(() => setTestCopied(false), COPIED_FEEDBACK_MS);
    });
  }

  // ---- ピン留め・編集・削除ボタン ----
  const pinned = Boolean(snippet.is_pinned);
  const pinBtn = h(
    'button',
    {
      type: 'button',
      class: 'btn pin-btn',
      'aria-pressed': String(pinned),
      onClick: () => onTogglePin?.(snippet.id, !pinned),
    },
    iconEl(icons.pin, 'pin-btn__icon'),
    h('span', {}, pinned ? 'ピン留め中' : 'ピン留め'),
  );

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

  // ---- コード表示領域（テストコードがある場合は切替タブ＋自動ラップトグル付き） ----
  const codeSlot = h('div', { class: 'code-panel__slot' });
  let codeControlsEl = null;

  function renderCodeSlot() {
    if (isProcessingTest && activeCodeTab === 'preview') {
      const combined = buildProcessingTestCode(snippet.code, snippet.test_code, { wrapInSetup });
      codeSlot.replaceChildren(buildCodeViewer(combined, 'processing', 'テスト用連結プレビュー'));
      return;
    }
    if (isPythonTest && activeCodeTab === 'test') {
      codeSlot.replaceChildren(buildCodeViewer(snippet.test_code, 'python', 'テストコード'));
      return;
    }
    codeSlot.replaceChildren(buildCodeViewer(snippet.code, snippet.language, '本体コード'));
  }

  if (isProcessingTest || isPythonTest) {
    const tabDefs = isProcessingTest
      ? [
          { key: 'main', label: '本体コード' },
          { key: 'preview', label: 'テスト用連結プレビュー' },
        ]
      : [
          { key: 'main', label: '本体コード' },
          { key: 'test', label: 'テストコード' },
        ];

    const tabBtns = tabDefs.map((t) =>
      h(
        'button',
        {
          type: 'button',
          class: 'code-tab',
          role: 'tab',
          'aria-selected': String(t.key === activeCodeTab),
          tabindex: t.key === activeCodeTab ? '0' : '-1',
          dataset: { tab: t.key },
          onClick: () => selectTab(t.key),
        },
        t.label,
      ),
    );
    const tabList = h('div', { class: 'code-tabs', role: 'tablist', 'aria-label': 'コード表示切替' }, tabBtns);

    function selectTab(key, focus = false) {
      activeCodeTab = key;
      tabBtns.forEach((btn) => {
        const on = btn.dataset.tab === key;
        btn.setAttribute('aria-selected', String(on));
        btn.tabIndex = on ? 0 : -1;
        if (on && focus) btn.focus();
      });
      renderCodeSlot();
    }

    tabList.addEventListener('keydown', (e) => {
      const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
      const backward = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
      if (!forward && !backward) return;
      e.preventDefault();
      const idx = Math.max(0, tabDefs.findIndex((t) => t.key === activeCodeTab));
      const next = tabDefs[(idx + (forward ? 1 : -1) + tabDefs.length) % tabDefs.length];
      selectTab(next.key, true);
    });

    let wrapSwitch = null;
    if (isProcessingTest) {
      const wrapBtn = h(
        'button',
        {
          type: 'button',
          class: 'wrap-switch',
          role: 'switch',
          'aria-checked': String(wrapInSetup),
          onClick: () => {
            wrapInSetup = !wrapInSetup;
            wrapBtn.setAttribute('aria-checked', String(wrapInSetup));
            renderCodeSlot();
          },
        },
        h('span', { class: 'wrap-switch__track', 'aria-hidden': 'true' }, h('span', { class: 'wrap-switch__thumb' })),
        h('span', { class: 'wrap-switch__label' }, 'void setup() 自動ラップ'),
      );
      wrapSwitch = wrapBtn;
    }

    codeControlsEl = h('div', { class: 'code-panel__bar' }, tabList, wrapSwitch);
  }

  renderCodeSlot();

  container.replaceChildren(
    h(
      'article',
      { class: 'detail' },
      backButton(onBack),
      h(
        'header',
        { class: 'detail__header' },
        h(
          'div',
          { class: 'detail__top-row' },
          h('div', { class: 'detail__badges' }, languageBadge(snippet.language)),
          pinBtn,
        ),
        heading,
        h(
          'p',
          { class: 'detail__meta' },
          `更新 ${formatDateTime(snippet.updated_at)}`,
          h('span', { class: 'detail__meta-sep', 'aria-hidden': 'true' }, '/'),
          `${lines} 行`,
          hasTestCode ? h('span', { class: 'detail__meta-sep', 'aria-hidden': 'true' }, '/') : null,
          hasTestCode ? 'テストコードあり' : null,
        ),
        tagsEl,
      ),
      h(
        'div',
        { class: 'detail__actions' },
        h('div', { class: 'detail__actions-primary' }, copyBtn, testCopyBtn, editBtn),
        h('div', { class: 'detail__actions-danger' }, deleteBtn),
      ),
      memoEl,
      h('section', { class: 'code-panel', 'aria-label': 'コード表示' }, codeControlsEl, codeSlot),
    ),
  );

  const busyTargets = [copyBtn, testCopyBtn, pinBtn, editBtn, deleteBtn].filter(Boolean);

  return {
    setBusy(busy) {
      busyTargets.forEach((b) => (b.disabled = busy));
    },
    focusHeading() {
      heading.focus({ preventScroll: true });
    },
  };
}

export { backButton };
