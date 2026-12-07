import { h, iconEl } from '../utils/dom.js';
import { icons } from './icons.js';

const FILTER_LANGS = [
  { value: 'all', label: 'すべて' },
  { value: 'python', label: 'Python' },
  { value: 'processing', label: 'Processing' },
];

// 左ペイン折りたたみ時の初期表示タグ上限（使用頻度上位）
const COLLAPSED_TAG_LIMIT = 5;

/**
 * 左ペイン上部の検索バー・言語フィルタ・タグチップバーをマウントする。
 * 検索入力欄はリスト本体と分離して維持し、入力中にフォーカスが外れないようにする。
 * @param {HTMLElement} container
 * @param {{
 *   onQueryChange: (q: string) => void,
 *   onLanguageChange: (lang: string) => void,
 *   onTagToggle: (tag: string) => void,
 * }} handlers
 */
export function mountFilterBar(container, { onQueryChange, onLanguageChange, onTagToggle }) {
  // ---- 検索バー ----
  const searchInput = h('input', {
    id: 'f-search',
    type: 'search',
    class: 'search-box__input',
    placeholder: 'タイトル・タグ・メモ・コードを検索',
    'aria-label': 'スニペットを検索',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const clearBtn = h(
    'button',
    {
      type: 'button',
      class: 'search-box__clear',
      'aria-label': '検索をクリア',
      hidden: true,
      onClick: () => {
        searchInput.value = '';
        clearBtn.hidden = true;
        onQueryChange('');
        searchInput.focus();
      },
    },
    iconEl(icons.close),
  );
  searchInput.addEventListener('input', () => {
    clearBtn.hidden = searchInput.value.length === 0;
    onQueryChange(searchInput.value);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchInput.value) {
      e.preventDefault();
      searchInput.value = '';
      clearBtn.hidden = true;
      onQueryChange('');
    }
  });

  const searchBox = h('div', { class: 'search-box' }, iconEl(icons.search, 'search-box__icon'), searchInput, clearBtn);

  // ---- 言語フィルタ（タイル型ボタングループ / select 不使用） ----
  let currentLang = 'all';
  const langTiles = FILTER_LANGS.map((opt) =>
    h(
      'button',
      {
        type: 'button',
        class: `filter-tile filter-tile--${opt.value}`,
        role: 'radio',
        'aria-checked': String(opt.value === currentLang),
        tabindex: opt.value === currentLang ? '0' : '-1',
        dataset: { value: opt.value },
        onClick: () => onLanguageChange(opt.value),
      },
      opt.label,
    ),
  );
  const langGroup = h(
    'div',
    { class: 'filter-tiles', role: 'radiogroup', 'aria-label': '言語で絞り込み' },
    langTiles,
  );
  langGroup.addEventListener('keydown', (e) => {
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const backward = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!forward && !backward) return;
    e.preventDefault();
    const idx = Math.max(0, FILTER_LANGS.findIndex((l) => l.value === currentLang));
    const next = FILTER_LANGS[(idx + (forward ? 1 : -1) + FILTER_LANGS.length) % FILTER_LANGS.length];
    onLanguageChange(next.value);
    const nextEl = langTiles.find((t) => t.dataset.value === next.value);
    nextEl?.focus();
  });

  // ---- タグ絞り込みバー（省スペース折りたたみ対応） ----
  let tagsExpanded = false;
  let lastFilterTag = null;
  let lastTags = [];

  const tagListEl = h('div', {
    id: 'tag-filter-list',
    class: 'tag-filter__list',
    role: 'group',
    'aria-label': 'タグで絞り込み',
  });
  const tagToggleLabel = h('span', {});
  const tagToggleBtn = h(
    'button',
    {
      type: 'button',
      class: 'tag-filter__toggle',
      'aria-expanded': 'false',
      'aria-controls': 'tag-filter-list',
      hidden: true,
      onClick: () => {
        tagsExpanded = !tagsExpanded;
        renderTagSection();
      },
    },
    iconEl(icons.chevronDown, 'tag-filter__chev'),
    tagToggleLabel,
  );
  const tagSection = h('div', { class: 'tag-filter', hidden: true }, tagListEl, tagToggleBtn);

  function renderTagSection() {
    const tags = lastTags;
    if (tags.length === 0) {
      tagSection.hidden = true;
      tagListEl.replaceChildren();
      tagToggleBtn.hidden = true;
      return;
    }

    tagSection.hidden = false;
    const hasMore = tags.length > COLLAPSED_TAG_LIMIT;
    let visibleTags = tags;

    if (hasMore && !tagsExpanded) {
      const top = tags.slice(0, COLLAPSED_TAG_LIMIT);
      const active = lastFilterTag ? tags.find((t) => t.name === lastFilterTag) : null;
      // 折りたたみ時でも選択中タグが必ず見えるようにする
      if (active && !top.some((t) => t.name === active.name)) {
        visibleTags = [active, ...tags.filter((t) => t.name !== active.name).slice(0, COLLAPSED_TAG_LIMIT - 1)];
      } else {
        visibleTags = top;
      }
    }

    tagListEl.classList.toggle('is-expanded', hasMore && tagsExpanded);
    tagListEl.replaceChildren(
      ...visibleTags.map((t) => {
        const active = lastFilterTag === t.name;
        return h(
          'button',
          {
            type: 'button',
            class: 'tag-chip',
            'aria-pressed': String(active),
            onClick: () => onTagToggle(t.name),
          },
          iconEl(icons.tag, 'tag-chip__icon'),
          h('span', { class: 'tag-chip__name' }, t.name),
          h('span', { class: 'tag-chip__count' }, String(t.count)),
        );
      }),
    );

    if (hasMore) {
      tagToggleBtn.hidden = false;
      tagToggleBtn.setAttribute('aria-expanded', String(tagsExpanded));
      const hiddenCount = tags.length - visibleTags.length;
      tagToggleLabel.textContent = tagsExpanded ? '折りたたむ' : `他 ${hiddenCount} 件を表示`;
    } else {
      tagToggleBtn.hidden = true;
      tagsExpanded = false;
    }
  }

  container.replaceChildren(searchBox, langGroup, tagSection);

  return {
    /**
     * 状態と抽出済みタグ一覧をUIに同期する。
     * @param {{searchQuery: string, filterLanguage: string, filterTag: string | null}} state
     * @param {Array<{name: string, count: number}>} tags
     */
    sync(state, tags) {
      if (searchInput.value !== state.searchQuery && document.activeElement !== searchInput) {
        searchInput.value = state.searchQuery;
      }
      clearBtn.hidden = state.searchQuery.length === 0;

      currentLang = state.filterLanguage;
      langTiles.forEach((tile) => {
        const on = tile.dataset.value === currentLang;
        tile.setAttribute('aria-checked', String(on));
        tile.tabIndex = on ? 0 : -1;
      });

      lastFilterTag = state.filterTag;
      lastTags = tags;
      renderTagSection();
    },
  };
}
