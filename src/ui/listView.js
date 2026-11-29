import { h, iconEl } from '../utils/dom.js';
import { formatDateTime } from '../utils/format.js';
import { icons } from './icons.js';
import { languageBadge } from './badge.js';

/**
 * 左ペイン：一覧・空状態・読み込み中・エラーを描画する。
 * @param {HTMLElement} container
 * @param {object} state
 * @param {{onSelect: (id: string) => void, onCreate: () => void, onRetry: () => void}} handlers
 */
export function renderList(container, state, { onSelect, onCreate, onRetry }) {
  const { status, snippets, selectedId, errorMessage } = state;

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

  const list = h(
    'ul',
    { class: 'snippet-list' },
    snippets.map((s) => {
      const selected = s.id === selectedId;
      return h(
        'li',
        {},
        h(
          'button',
          {
            type: 'button',
            class: 'snippet-item',
            'aria-current': selected ? 'true' : null,
            dataset: { id: s.id },
            onClick: () => onSelect(s.id),
          },
          h(
            'span',
            { class: 'snippet-item__row' },
            languageBadge(s.language),
            h('span', { class: 'snippet-item__title' }, s.title),
          ),
          h('span', { class: 'snippet-item__meta' }, `更新 ${formatDateTime(s.updated_at)}`),
        ),
      );
    }),
  );
  container.replaceChildren(list);

  const current = list.querySelector('[aria-current="true"]');
  if (current) current.scrollIntoView({ block: 'nearest' });
}
