import { h, iconEl } from '../utils/dom.js';
import { formatDateTime } from '../utils/format.js';
import { icons } from './icons.js';
import { languageBadge } from './badge.js';

const MAX_ITEM_TAGS = 3;

/**
 * 左ペイン：一覧・空状態・検索0件・読み込み中・エラーを描画する。
 * @param {HTMLElement} container
 * @param {{
 *   status: string,
 *   snippets: Array<object>,
 *   filteredSnippets: Array<object>,
 *   selectedId: string | null,
 *   errorMessage: string | null,
 *   hasFilter: boolean,
 * }} viewState
 * @param {{onSelect: (id: string) => void, onCreate: () => void, onRetry: () => void, onResetFilter: () => void}} handlers
 */
export function renderList(container, viewState, { onSelect, onCreate, onRetry, onResetFilter }) {
  const { status, snippets, filteredSnippets, selectedId, errorMessage, hasFilter } = viewState;

  if (status === 'idle' || status === 'loading') {
    container.replaceChildren(
      h(
        'div',
        { class: 'list-loading', 'aria-busy': 'true', 'aria-label': '読み込み中' },
        h('div', { class: 'skeleton' }),
        h('div', { class: 'skeleton' }),
        h('div', { class: 'skeleton' }),
      ),
    );
    return;
  }

  if (status === 'error') {
    container.replaceChildren(
      h(
        'div',
        { class: 'placeholder placeholder--error placeholder--compact' },
        h('div', { class: 'placeholder__icon' }, iconEl(icons.alert)),
        h('p', { class: 'placeholder__title' }, '一覧を読み込めませんでした'),
        h('p', { class: 'placeholder__text' }, errorMessage ?? ''),
        h(
          'button',
          { type: 'button', class: 'btn', onClick: onRetry },
          iconEl(icons.refresh),
          h('span', {}, '再読み込み'),
        ),
      ),
    );
    return;
  }

  if (snippets.length === 0) {
    container.replaceChildren(
      h(
        'div',
        { class: 'placeholder placeholder--compact' },
        h('div', { class: 'placeholder__icon' }, iconEl(icons.code)),
        h('p', { class: 'placeholder__title' }, 'まだスニペットがありません'),
        h(
          'p',
          { class: 'placeholder__text' },
          'よく使う Python / Processing のコードを登録して、ワンクリックでコピーできるようにしましょう。',
        ),
        h(
          'button',
          { type: 'button', class: 'btn btn--primary', onClick: onCreate },
          iconEl(icons.plus),
          h('span', {}, '最初のスニペットを作成'),
        ),
      ),
    );
    return;
  }

  if (filteredSnippets.length === 0 && hasFilter) {
    container.replaceChildren(
      h(
        'div',
        { class: 'placeholder placeholder--compact' },
        h('div', { class: 'placeholder__icon' }, iconEl(icons.search)),
        h('p', { class: 'placeholder__title' }, '条件に一致するスニペットがありません'),
        h('p', { class: 'placeholder__text' }, '検索キーワードや言語・タグの絞り込み条件を変更してみてください。'),
        h(
          'button',
          { type: 'button', class: 'btn', onClick: onResetFilter },
          iconEl(icons.refresh),
          h('span', {}, '検索条件をリセット'),
        ),
      ),
    );
    return;
  }

  const list = h(
    'ul',
    { class: 'snippet-list' },
    filteredSnippets.map((s) => {
      const selected = s.id === selectedId;
      const tags = Array.isArray(s.tags) ? s.tags.filter(Boolean) : [];
      const shownTags = tags.slice(0, MAX_ITEM_TAGS);
      const restCount = tags.length - shownTags.length;

      return h(
        'li',
        {},
        h(
          'button',
          {
            type: 'button',
            class: s.is_pinned ? 'snippet-item snippet-item--pinned' : 'snippet-item',
            'aria-current': selected ? 'true' : null,
            dataset: { id: s.id },
            onClick: () => onSelect(s.id),
          },
          h(
            'span',
            { class: 'snippet-item__row' },
            languageBadge(s.language),
            h('span', { class: 'snippet-item__title' }, s.title),
            s.is_pinned ? iconEl(icons.pin, 'snippet-item__pin') : null,
          ),
          tags.length > 0
            ? h(
                'span',
                { class: 'snippet-item__tags' },
                shownTags.map((t) => h('span', { class: 'mini-tag' }, t)),
                restCount > 0 ? h('span', { class: 'mini-tag mini-tag--more' }, `+${restCount}`) : null,
              )
            : null,
          h('span', { class: 'snippet-item__meta' }, `更新 ${formatDateTime(s.updated_at)}`),
        ),
      );
    }),
  );
  container.replaceChildren(list);

  const current = list.querySelector('[aria-current="true"]');
  if (current) current.scrollIntoView({ block: 'nearest' });
}
