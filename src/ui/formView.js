import { h, iconEl } from '../utils/dom.js';
import { icons } from './icons.js';
import { backButton } from './detailView.js';
import { LANGUAGES, DEFAULT_LANGUAGE, INDENT_OPTIONS, TITLE_MAX_LENGTH, defaultIndentFor } from '../constants.js';
import { parseTags, formatTagsInput, areTagsEqual } from '../utils/tags.js';
import { buildProcessingTemplate } from '../utils/processingTest.js';

const FIELD_ORDER = ['title', 'language', 'code'];
const CODE_TABS = [
  { key: 'main', label: '本体コード' },
  { key: 'test', label: 'テストコード（任意）' },
];

function insertAtCursor(textarea, text) {
  textarea.focus();
  // execCommand('insertText') はブラウザの「元に戻す」履歴を保持できる
  const ok = typeof document.execCommand === 'function' && document.execCommand('insertText', false, text);
  if (!ok) {
    textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, 'end');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

/**
 * 右ペイン全体を新規作成／編集フォームに切り替える。
 * @param {HTMLElement} container
 * @param {{
 *   mode: 'create'|'edit',
 *   initial: {title?: string, language?: string, code?: string, test_code?: string, tags?: string[], memo?: string},
 *   existingTags?: string[],
 *   onSubmit: (values: {title: string, language: string, code: string, test_code: string, tags: string[], memo: string}) => void,
 *   onCancel: () => void,
 *   onBack: () => void,
 *   onDirtyChange: (dirty: boolean) => void,
 * }} opts
 */
export function mountForm(container, { mode, initial, existingTags = [], onSubmit, onCancel, onBack, onDirtyChange }) {
  const snapshot = {
    title: initial.title ?? '',
    language: initial.language ?? DEFAULT_LANGUAGE,
    code: initial.code ?? '',
    test_code: initial.test_code ?? '',
    tags: parseTags(initial.tags),
    memo: initial.memo ?? '',
  };
  let language = snapshot.language;
  let indentSize = defaultIndentFor(language);
  let activeCodeTab = 'main';
  let dirty = false;
  let saving = false;

  // ---- タイトル ----
  const titleInput = h('input', {
    id: 'f-title',
    class: 'input',
    type: 'text',
    name: 'title',
    maxlength: String(TITLE_MAX_LENGTH),
    autocomplete: 'off',
    placeholder: '例: リストを逆順に並べ替える',
    'aria-describedby': 'f-title-error',
  });
  titleInput.value = snapshot.title;
  const titleError = h('p', { id: 'f-title-error', class: 'field__error', hidden: true });

  // ---- 言語（タイル型ボタングループ / role=radiogroup） ----
  const tiles = LANGUAGES.map((lang) =>
    h(
      'button',
      {
        type: 'button',
        class: `tile tile--${lang.value}`,
        role: 'radio',
        'aria-checked': String(lang.value === language),
        tabindex: lang.value === language ? '0' : '-1',
        dataset: { value: lang.value },
        onClick: () => selectLanguage(lang.value, true),
      },
      iconEl(icons.check, 'tile__check'),
      h('span', {}, lang.label),
    ),
  );
  const tileGroup = h(
    'div',
    { class: 'tiles', role: 'radiogroup', 'aria-labelledby': 'f-lang-label', 'aria-describedby': 'f-lang-error' },
    tiles,
  );
  tileGroup.addEventListener('keydown', (e) => {
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const backward = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!forward && !backward) return;
    e.preventDefault();
    const idx = Math.max(0, LANGUAGES.findIndex((l) => l.value === language));
    const next = LANGUAGES[(idx + (forward ? 1 : -1) + LANGUAGES.length) % LANGUAGES.length];
    selectLanguage(next.value, true);
  });
  const langError = h('p', { id: 'f-lang-error', class: 'field__error', hidden: true });

  function selectLanguage(value, focus) {
    language = value;
    tiles.forEach((tile) => {
      const on = tile.dataset.value === value;
      tile.setAttribute('aria-checked', String(on));
      tile.tabIndex = on ? 0 : -1;
      if (on && focus) tile.focus();
    });
    // 言語切替時はその言語の推奨インデント幅に自動リセットする（dirty には影響させない）
    setIndentSize(defaultIndentFor(value));
    syncTemplateBtnVisibility();
    clearError('language');
    checkDirty();
  }

  // ---- インデント幅（ミニタイル型切替 / role=radiogroup） ----
  const indentTiles = INDENT_OPTIONS.map((size) =>
    h(
      'button',
      {
        type: 'button',
        class: 'indent-tile',
        role: 'radio',
        'aria-checked': String(size === indentSize),
        'aria-label': `インデント スペース${size}つ`,
        tabindex: size === indentSize ? '0' : '-1',
        dataset: { size: String(size) },
        onClick: () => setIndentSize(size, true),
      },
      String(size),
    ),
  );
  const indentGroup = h(
    'div',
    { class: 'indent-switch__group', role: 'radiogroup', 'aria-labelledby': 'f-indent-label' },
    indentTiles,
  );
  indentGroup.addEventListener('keydown', (e) => {
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const backward = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!forward && !backward) return;
    e.preventDefault();
    const idx = Math.max(0, INDENT_OPTIONS.indexOf(indentSize));
    const next = INDENT_OPTIONS[(idx + (forward ? 1 : -1) + INDENT_OPTIONS.length) % INDENT_OPTIONS.length];
    setIndentSize(next, true);
  });

  // ---- コード入力（本体コード / テストコード タブ切替） ----
  const codeInput = h('textarea', {
    id: 'f-code',
    class: 'textarea',
    name: 'code',
    rows: '14',
    wrap: 'off',
    spellcheck: 'false',
    autocapitalize: 'off',
    autocomplete: 'off',
    placeholder: 'ここにコードを入力・貼り付け',
    'aria-describedby': 'f-code-hint f-code-error',
  });
  codeInput.value = snapshot.code;
  codeInput.style.tabSize = String(indentSize);

  const testCodeInput = h('textarea', {
    id: 'f-test-code',
    class: 'textarea',
    name: 'test_code',
    rows: '14',
    wrap: 'off',
    spellcheck: 'false',
    autocapitalize: 'off',
    autocomplete: 'off',
    placeholder: '動作確認用の呼び出しコードを入力（任意）',
    'aria-label': 'テストコード（任意）',
    'aria-describedby': 'f-code-hint f-test-code-hint',
    hidden: true,
  });
  testCodeInput.value = snapshot.test_code;
  testCodeInput.style.tabSize = String(indentSize);

  const testTabDot = iconEl(icons.dot, 'code-tab__dot');
  testTabDot.hidden = snapshot.test_code.trim().length === 0;

  const codeTabs = CODE_TABS.map((t) =>
    h(
      'button',
      {
        type: 'button',
        id: `f-tab-${t.key}`,
        class: 'code-tab',
        role: 'tab',
        'aria-selected': String(t.key === activeCodeTab),
        'aria-controls': t.key === 'main' ? 'f-code' : 'f-test-code',
        tabindex: t.key === activeCodeTab ? '0' : '-1',
        dataset: { tab: t.key },
        onClick: () => switchCodeTab(t.key),
      },
      h('span', {}, t.label),
      t.key === 'test' ? testTabDot : null,
    ),
  );
  const codeTabList = h(
    'div',
    { class: 'code-tabs', role: 'tablist', 'aria-label': 'コード入力タブ' },
    codeTabs,
  );
  codeTabList.addEventListener('keydown', (e) => {
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const backward = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!forward && !backward) return;
    e.preventDefault();
    const idx = Math.max(0, CODE_TABS.findIndex((t) => t.key === activeCodeTab));
    const next = CODE_TABS[(idx + (forward ? 1 : -1) + CODE_TABS.length) % CODE_TABS.length];
    switchCodeTab(next.key, true);
  });

  const testCodeHint = h(
    'p',
    { id: 'f-test-code-hint', class: 'field__hint', hidden: true },
    '詳細画面から本体コードと連結してプレビュー・コピーできます。',
  );
  const codeHint = h(
    'p',
    { id: 'f-code-hint', class: 'field__hint' },
    `Tab キーでインデント（スペース${indentSize}つ）を挿入します。Esc の後に Tab で次の項目へ移動できます。`,
  );
  const codeError = h('p', { id: 'f-code-error', class: 'field__error', hidden: true });

  // Processing かつテストコードタブ選択時のみ表示するテンプレート挿入ボタン
  const templateInsertBtn = h(
    'button',
    {
      type: 'button',
      class: 'btn btn--accent-outline template-btn',
      hidden: true,
      onClick: () => {
        if (testCodeInput.value.trim().length > 0) {
          const ok = window.confirm('現在のテストコードを上書きしてテンプレートを挿入しますか？');
          if (!ok) return;
        }
        const { text, cursorOffset } = buildProcessingTemplate(indentSize);
        testCodeInput.value = text;
        testTabDot.hidden = false;
        checkDirty();
        testCodeInput.focus();
        testCodeInput.setSelectionRange(cursorOffset, cursorOffset);
      },
    },
    iconEl(icons.plus),
    h('span', {}, 'setup/draw 挿入'),
  );

  function syncTemplateBtnVisibility() {
    templateInsertBtn.hidden = !(language === 'processing' && activeCodeTab === 'test');
  }

  function switchCodeTab(tab, focusTab = false) {
    activeCodeTab = tab;
    codeTabs.forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
      if (on && focusTab) btn.focus();
    });
    codeInput.hidden = tab !== 'main';
    testCodeInput.hidden = tab !== 'test';
    testCodeHint.hidden = tab !== 'test';
    syncTemplateBtnVisibility();
  }
  syncTemplateBtnVisibility();

  function setIndentSize(size, focus = false) {
    indentSize = size;
    indentTiles.forEach((tile) => {
      const on = Number(tile.dataset.size) === size;
      tile.setAttribute('aria-checked', String(on));
      tile.tabIndex = on ? 0 : -1;
      if (on && focus) tile.focus();
    });
    codeInput.style.tabSize = String(size);
    testCodeInput.style.tabSize = String(size);
    codeHint.textContent = `Tab キーでインデント（スペース${size}つ）を挿入します。Esc の後に Tab で次の項目へ移動できます。`;
  }

  // Tab でインデント挿入（本体・テスト両方の textarea で共有）。Esc 直後の Tab はフォーカス移動
  function bindIndentKeydown(textarea) {
    let tabReleased = false;
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        tabReleased = true;
        return;
      }
      if (e.key !== 'Tab') {
        if (e.key !== 'Shift') tabReleased = false;
        return;
      }
      if (tabReleased || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      insertAtCursor(textarea, ' '.repeat(indentSize));
    });
    textarea.addEventListener('blur', () => {
      tabReleased = false;
    });
  }
  bindIndentKeydown(codeInput);
  bindIndentKeydown(testCodeInput);

  // ---- 任意項目（タグ・補足メモ / 折りたたみ式） ----
  const tagsInput = h('input', {
    id: 'f-tags',
    class: 'input',
    type: 'text',
    name: 'tags',
    autocomplete: 'off',
    placeholder: '例: 描画, ループ アニメーション',
    'aria-describedby': 'f-tags-hint',
  });
  tagsInput.value = formatTagsInput(snapshot.tags);

  const tagsPreview = h('div', { class: 'tags-preview', 'aria-live': 'polite' });
  function renderTagsPreview() {
    const parsed = parseTags(tagsInput.value);
    if (parsed.length === 0) {
      tagsPreview.hidden = true;
      tagsPreview.replaceChildren();
      return;
    }
    tagsPreview.hidden = false;
    tagsPreview.replaceChildren(...parsed.map((t) => h('span', { class: 'mini-tag' }, t)));
  }
  renderTagsPreview();

  // 既存タグ候補サジェスト（1タップで追加・解除のトグル）
  const suggestChips = [];
  function syncSuggestionChips() {
    if (suggestChips.length === 0) return;
    const selectedSet = new Set(parseTags(tagsInput.value));
    for (const { btn, iconWrap, tag } of suggestChips) {
      const on = selectedSet.has(tag);
      btn.setAttribute('aria-pressed', String(on));
      iconWrap.innerHTML = on ? icons.check : icons.plus;
    }
  }
  function toggleSuggestedTag(tag) {
    const current = parseTags(tagsInput.value);
    const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
    tagsInput.value = formatTagsInput(next);
    renderTagsPreview();
    syncSuggestionChips();
    updateOptionalSummary();
    checkDirty();
  }

  const uniqueExistingTags = parseTags(existingTags);
  const tagSuggestionsEl =
    uniqueExistingTags.length > 0
      ? h(
          'div',
          { class: 'tag-suggestions' },
          h('span', { class: 'tag-suggestions__label' }, '登録済みのタグから選択'),
          h(
            'div',
            { class: 'tag-suggestions__list', role: 'group', 'aria-label': '登録済みのタグ候補' },
            uniqueExistingTags.map((tag) => {
              const iconWrap = iconEl(icons.plus, 'suggest-chip__icon');
              const btn = h(
                'button',
                {
                  type: 'button',
                  class: 'suggest-chip',
                  'aria-pressed': 'false',
                  onClick: () => toggleSuggestedTag(tag),
                },
                iconWrap,
                h('span', {}, tag),
              );
              suggestChips.push({ btn, iconWrap, tag });
              return btn;
            }),
          ),
        )
      : null;
  syncSuggestionChips();

  const memoInput = h('textarea', {
    id: 'f-memo',
    class: 'textarea textarea--memo',
    name: 'memo',
    rows: '4',
    placeholder: '用途や使い方、注意点などをメモ（任意）',
  });
  memoInput.value = snapshot.memo;

  // 新規作成時は閉じて低摩擦に、編集時に既存のタグやメモがあれば自動で開く
  let optionalOpen = snapshot.tags.length > 0 || snapshot.memo.trim().length > 0;
  const optionalSummary = h('span', { class: 'optional-toggle__meta' });
  function updateOptionalSummary() {
    const tagCount = parseTags(tagsInput.value).length;
    const hasMemo = memoInput.value.trim().length > 0;
    const parts = [];
    if (tagCount > 0) parts.push(`タグ ${tagCount}`);
    if (hasMemo) parts.push('メモあり');
    optionalSummary.textContent = parts.join(' / ');
  }
  updateOptionalSummary();

  const optionalPanel = h(
    'div',
    { id: 'f-optional-panel', class: 'optional-panel', hidden: !optionalOpen },
    h(
      'div',
      { class: 'field' },
      h('label', { class: 'field__label', for: 'f-tags' }, 'タグ', h('span', { class: 'opt' }, '任意')),
      tagsInput,
      tagSuggestionsEl,
      tagsPreview,
      h('p', { id: 'f-tags-hint', class: 'field__hint' }, 'カンマまたはスペース区切りで複数入力できます。'),
    ),
    h(
      'div',
      { class: 'field' },
      h('label', { class: 'field__label', for: 'f-memo' }, '補足メモ', h('span', { class: 'opt' }, '任意')),
      memoInput,
    ),
  );

  const optionalToggle = h(
    'button',
    {
      type: 'button',
      class: 'optional-toggle',
      'aria-expanded': String(optionalOpen),
      'aria-controls': 'f-optional-panel',
      onClick: () => {
        optionalOpen = !optionalOpen;
        optionalToggle.setAttribute('aria-expanded', String(optionalOpen));
        optionalPanel.hidden = !optionalOpen;
      },
    },
    h(
      'span',
      { class: 'optional-toggle__title' },
      iconEl(icons.tag, 'optional-toggle__icon'),
      h('span', {}, 'タグ・補足メモ（任意）'),
    ),
    h('span', { class: 'optional-toggle__right' }, optionalSummary, iconEl(icons.chevronDown, 'optional-toggle__chev')),
  );

  const optionalSection = h('div', { class: 'optional-section' }, optionalToggle, optionalPanel);

  // ---- 未保存（dirty）検知 ----
  function currentValues() {
    return {
      title: titleInput.value,
      language,
      code: codeInput.value,
      test_code: testCodeInput.value,
      tags: parseTags(tagsInput.value),
      memo: memoInput.value,
    };
  }
  function checkDirty() {
    const c = currentValues();
    const next =
      c.title !== snapshot.title ||
      c.language !== snapshot.language ||
      c.code !== snapshot.code ||
      c.test_code !== snapshot.test_code ||
      !areTagsEqual(c.tags, snapshot.tags) ||
      c.memo !== snapshot.memo;
    if (next !== dirty) {
      dirty = next;
      onDirtyChange(dirty);
    }
  }
  titleInput.addEventListener('input', () => {
    clearError('title');
    checkDirty();
  });
  codeInput.addEventListener('input', () => {
    clearError('code');
    checkDirty();
  });
  testCodeInput.addEventListener('input', () => {
    testTabDot.hidden = testCodeInput.value.trim().length === 0;
    checkDirty();
  });
  tagsInput.addEventListener('input', () => {
    renderTagsPreview();
    syncSuggestionChips();
    updateOptionalSummary();
    checkDirty();
  });
  memoInput.addEventListener('input', () => {
    updateOptionalSummary();
    checkDirty();
  });

  // ---- エラー表示 ----
  const errorEls = { title: titleError, language: langError, code: codeError };
  const fieldEls = { title: titleInput, language: tileGroup, code: codeInput };

  function clearError(key) {
    errorEls[key].hidden = true;
    errorEls[key].replaceChildren();
    fieldEls[key].removeAttribute('aria-invalid');
  }

  function showErrors(errors) {
    let first = null;
    for (const key of FIELD_ORDER) {
      const message = errors[key];
      if (!message) {
        clearError(key);
        continue;
      }
      errorEls[key].replaceChildren(iconEl(icons.alert), h('span', {}, message));
      errorEls[key].hidden = false;
      fieldEls[key].setAttribute('aria-invalid', 'true');
      first ??= key;
    }
    if (first === 'language') {
      (tiles.find((t) => t.tabIndex === 0) ?? tiles[0]).focus();
    } else if (first === 'code') {
      switchCodeTab('main');
      codeInput.focus();
    } else if (first) {
      fieldEls[first].focus();
    }
  }

  // ---- フッター（保存・キャンセル） ----
  const saveLabel = h('span', {}, mode === 'create' ? '登録する' : '保存する');
  const saveIcon = iconEl(icons.save);
  const saveBtn = h('button', { type: 'submit', class: 'btn btn--primary' }, saveIcon, saveLabel);
  const cancelBtn = h(
    'button',
    { type: 'button', class: 'btn', onClick: () => onCancel() },
    iconEl(icons.close),
    h('span', {}, 'キャンセル'),
  );

  const form = h(
    'form',
    { class: 'form', novalidate: true, 'aria-labelledby': 'f-heading' },
    backButton(() => onBack()),
    h(
      'header',
      { class: 'form__header' },
      h('h2', { id: 'f-heading', class: 'form__title' }, mode === 'create' ? '新規スニペット' : 'スニペットを編集'),
      h('p', { class: 'form__hint' }, 'Ctrl + S（Mac は Command + S）でも保存できます'),
    ),
    h(
      'div',
      { class: 'field' },
      h('label', { class: 'field__label', for: 'f-title' }, 'タイトル', h('span', { class: 'req' }, '必須')),
      titleInput,
      titleError,
    ),
    h(
      'div',
      { class: 'field' },
      h('span', { id: 'f-lang-label', class: 'field__label' }, '言語', h('span', { class: 'req' }, '必須')),
      tileGroup,
      langError,
    ),
    h(
      'div',
      { class: 'field field--grow' },
      h(
        'div',
        { class: 'field__head' },
        h('label', { class: 'field__label', for: 'f-code' }, 'コード', h('span', { class: 'req' }, '必須')),
        h(
          'div',
          { class: 'indent-switch' },
          h('span', { id: 'f-indent-label', class: 'indent-switch__label' }, 'インデント'),
          indentGroup,
        ),
      ),
      h('div', { class: 'code-tabs-bar' }, codeTabList, templateInsertBtn),
      codeInput,
      testCodeInput,
      testCodeHint,
      codeHint,
      codeError,
    ),
    optionalSection,
    h('div', { class: 'form__footer' }, cancelBtn, saveBtn),
  );

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (saving) return;
    onSubmit(currentValues());
  });
  form.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else saveBtn.click();
    }
  });

  container.replaceChildren(form);
  titleInput.focus({ preventScroll: true });

  return {
    showErrors,
    setSaving(on) {
      saving = on;
      saveBtn.disabled = on;
      cancelBtn.disabled = on;
      saveBtn.setAttribute('aria-busy', String(on));
      saveIcon.replaceChildren();
      if (on) {
        saveIcon.append(h('span', { class: 'spinner', 'aria-hidden': 'true' }));
        saveLabel.textContent = '保存中...';
      } else {
        saveIcon.innerHTML = icons.save;
        saveLabel.textContent = mode === 'create' ? '登録する' : '保存する';
      }
    },
  };
}
