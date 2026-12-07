import './styles/main.css';
import { getState, setState, subscribe } from './state.js';
import { isSupabaseConfigured, supabaseConfigError } from './lib/supabaseClient.js';
import {
  listSnippets,
  createSnippet,
  updateSnippet,
  togglePinSnippet,
  deleteSnippet,
  validateSnippet,
} from './api/snippets.js';
import { mountFilterBar } from './ui/filterBar.js';
import { renderList } from './ui/listView.js';
import { renderPlaceholder, renderSnippetView } from './ui/detailView.js';
import { mountForm } from './ui/formView.js';
import { initToast, showToast } from './ui/toast.js';
import { icons } from './ui/icons.js';
import { h, iconEl } from './utils/dom.js';
import { extractTags, filterSnippets, hasActiveFilter } from './utils/filter.js';

// ---- DOM 参照 ----
const appEl = document.getElementById('app');
const listFilters = document.getElementById('list-filters');
const listBody = document.getElementById('list-body');
const listCount = document.getElementById('list-count');
const detailPane = document.getElementById('detail-pane');
const newBtn = document.getElementById('btn-new');
const brandIcon = document.getElementById('brand-icon');

newBtn.prepend(iconEl(icons.plus));
brandIcon.append(iconEl(icons.code));
initToast(document.getElementById('toast'));

// ---- 描画用の内部状態 ----
let formApi = null; // マウント中フォームの API
let mountedFormKey = null; // `${mode}:${id}`。同じフォームを再マウントして入力を消さないためのキー
let viewApi = null; // 詳細表示の API
let prevSelectedId = null; // 新規作成キャンセル時に戻る選択
let listScrollY = 0; // モバイルで一覧へ戻った時のスクロール位置

const isFormMode = (mode) => mode === 'create' || mode === 'edit';
const findSnippet = (id) => getState().snippets.find((s) => s.id === id) ?? null;
// ピン留め済み（is_pinned === true）を上部、同一グループ内は updated_at 降順にソート
const sortSnippets = (list) =>
  [...list].sort((a, b) => {
    const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
    if (pinDiff !== 0) return pinDiff;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });

/** スニペット更新後に選択中タグが消滅していれば自動解除するパッチを返す */
function sanitizeFilterTag(snippets, currentFilterTag) {
  if (currentFilterTag === null) return {};
  const exists = snippets.some((s) => Array.isArray(s.tags) && s.tags.includes(currentFilterTag));
  return exists ? {} : { filterTag: null };
}

// ---- 検索・フィルタバー ----
const filterBar = mountFilterBar(listFilters, {
  onQueryChange: (q) => setState({ searchQuery: q }),
  onLanguageChange: (lang) => setState({ filterLanguage: lang }),
  onTagToggle: (tag) => {
    const current = getState().filterTag;
    setState({ filterTag: current === tag ? null : tag });
  },
});

function resetFilters() {
  setState({ searchQuery: '', filterLanguage: 'all', filterTag: null });
}

function filterByTagFromDetail(tag) {
  setState({ filterTag: tag, mobileView: 'list' });
}

// ---- 未保存ガード ----
function confirmDiscardIfDirty() {
  const s = getState();
  if (s.isSaving) return false;
  if (isFormMode(s.mode) && s.isDirty) {
    const ok = window.confirm('保存されていない変更があります。変更を破棄してもよろしいですか？');
    if (!ok) return false;
    setState({ isDirty: false });
  }
  return true;
}

/** フォームから離れる時の遷移先を返す */
function leaveFormPatch() {
  const s = getState();
  if (s.mode === 'edit') return { mode: 'view' };
  const prev = prevSelectedId && findSnippet(prevSelectedId) ? prevSelectedId : null;
  prevSelectedId = null;
  return { mode: prev ? 'view' : 'empty', selectedId: prev };
}

// ---- 操作ハンドラ ----
function selectSnippet(id) {
  const s = getState();
  if (s.mode === 'view' && s.selectedId === id) {
    setState({ mobileView: 'detail' });
    return;
  }
  if (!confirmDiscardIfDirty()) return;
  prevSelectedId = null;
  setState({ selectedId: id, mode: 'view', isDirty: false, mobileView: 'detail' });
}

function startCreate() {
  const s = getState();
  if (s.mode === 'create') {
    setState({ mobileView: 'detail' });
    return;
  }
  if (!confirmDiscardIfDirty()) return;
  prevSelectedId = s.mode === 'edit' || s.mode === 'view' ? s.selectedId : null;
  setState({ mode: 'create', selectedId: null, isDirty: false, mobileView: 'detail' });
}

function startEdit() {
  const s = getState();
  if (s.isSaving || s.mode !== 'view' || !findSnippet(s.selectedId)) return;
  setState({ mode: 'edit', isDirty: false });
}

function cancelForm() {
  if (!confirmDiscardIfDirty()) return;
  const wasCreate = getState().mode === 'create';
  const patch = leaveFormPatch();
  setState({ ...patch, isDirty: false, ...(wasCreate ? { mobileView: 'list' } : {}) });
}

function backToList() {
  if (!confirmDiscardIfDirty()) return;
  const patch = isFormMode(getState().mode) ? leaveFormPatch() : {};
  setState({ ...patch, isDirty: false, mobileView: 'list' });
}

async function handleSubmit(values) {
  const errors = validateSnippet(values);
  if (Object.keys(errors).length > 0) {
    formApi?.showErrors(errors);
    return;
  }

  const { mode, selectedId, filterTag } = getState();
  setState({ isSaving: true });
  formApi?.setSaving(true);

  const { data, error } = mode === 'create' ? await createSnippet(values) : await updateSnippet(selectedId, values);

  if (error) {
    setState({ isSaving: false });
    formApi?.setSaving(false);
    showToast(error.message, 'error');
    return;
  }

  const nextSnippets = sortSnippets([data, ...getState().snippets.filter((s) => s.id !== data.id)]);
  prevSelectedId = null;
  setState({
    snippets: nextSnippets,
    selectedId: data.id,
    mode: 'view',
    isDirty: false,
    isSaving: false,
    ...sanitizeFilterTag(nextSnippets, filterTag),
  });
  showToast(mode === 'create' ? 'スニペットを登録しました' : '変更を保存しました', 'success');
}

async function handleTogglePin(id, nextPinned) {
  const s = getState();
  if (s.isSaving) return;

  setState({ isSaving: true });
  viewApi?.setBusy(true);

  const { data, error } = await togglePinSnippet(id, nextPinned);
  if (error) {
    setState({ isSaving: false });
    viewApi?.setBusy(false);
    showToast(error.message, 'error');
    return;
  }

  const nextSnippets = sortSnippets([data, ...getState().snippets.filter((x) => x.id !== data.id)]);
  setState({ snippets: nextSnippets, isSaving: false });
  showToast(data.is_pinned ? 'スニペットをピン留めしました' : 'ピン留めを解除しました', 'success');
}

async function handleDelete() {
  const s = getState();
  const target = findSnippet(s.selectedId);
  if (!target || s.isSaving) return;
  if (!window.confirm(`「${target.title}」を削除しますか？\nこの操作は取り消せません。`)) return;

  setState({ isSaving: true });
  viewApi?.setBusy(true);
  const { error } = await deleteSnippet(target.id);

  if (error && error.kind !== 'not_found') {
    setState({ isSaving: false });
    viewApi?.setBusy(false);
    showToast(error.message, 'error');
    return;
  }

  const nextSnippets = getState().snippets.filter((x) => x.id !== target.id);
  setState({
    snippets: nextSnippets,
    selectedId: null,
    mode: 'empty',
    isSaving: false,
    mobileView: 'list',
    ...sanitizeFilterTag(nextSnippets, s.filterTag),
  });
  showToast(error ? error.message : 'スニペットを削除しました', error ? 'info' : 'success');
}

async function loadSnippets() {
  if (!isSupabaseConfigured) {
    setState({ status: 'error', errorMessage: supabaseConfigError });
    return;
  }
  setState({ status: 'loading', errorMessage: null });
  const { data, error } = await listSnippets();
  if (error) {
    setState({ status: 'error', errorMessage: error.message });
    showToast(error.message, 'error');
    return;
  }
  const list = sortSnippets(data ?? []);
  const s = getState();
  const keepSelection = isFormMode(s.mode) || (s.selectedId && list.some((x) => x.id === s.selectedId));
  setState({
    snippets: list,
    status: 'ready',
    ...(keepSelection ? {} : { selectedId: null, mode: 'empty' }),
    ...sanitizeFilterTag(list, s.filterTag),
  });
}

// ---- 描画 ----
function renderListPane() {
  const s = getState();
  const active = hasActiveFilter(s);
  const filtered = s.status === 'ready' ? filterSnippets(s.snippets, s) : [];
  const allTags = s.status === 'ready' ? extractTags(s.snippets) : [];

  filterBar.sync(s, allTags);

  if (s.status === 'ready') {
    listCount.textContent = active ? `${filtered.length} / ${s.snippets.length}` : String(s.snippets.length);
  } else {
    listCount.textContent = '';
  }

  renderList(
    listBody,
    {
      status: s.status,
      snippets: s.snippets,
      filteredSnippets: filtered,
      selectedId: s.selectedId,
      errorMessage: s.errorMessage,
      hasFilter: active,
    },
    {
      onSelect: selectSnippet,
      onCreate: startCreate,
      onRetry: loadSnippets,
      onResetFilter: resetFilters,
    },
  );
}

function renderDetailPane() {
  const s = getState();

  if (isFormMode(s.mode)) {
    const key = `${s.mode}:${s.selectedId ?? ''}`;
    if (formApi && mountedFormKey === key) return; // 入力中のフォームは再マウントしない
    viewApi = null;
    const initial = s.mode === 'edit' ? findSnippet(s.selectedId) ?? {} : {};
    formApi = mountForm(detailPane, {
      mode: s.mode,
      initial,
      existingTags: extractTags(s.snippets).map((t) => t.name),
      onSubmit: handleSubmit,
      onCancel: cancelForm,
      onBack: backToList,
      onDirtyChange: (dirty) => setState({ isDirty: dirty }),
    });
    mountedFormKey = key;
    return;
  }

  formApi = null;
  mountedFormKey = null;
  viewApi = null;

  if (s.mode === 'view') {
    const snippet = findSnippet(s.selectedId);
    if (snippet) {
      viewApi = renderSnippetView(detailPane, snippet, {
        onBack: backToList,
        onEdit: startEdit,
        onDelete: handleDelete,
        onTogglePin: handleTogglePin,
        onCopyFailed: () => showToast('コピーできませんでした。コードを選択して手動でコピーしてください。', 'error'),
        onTagClick: filterByTagFromDetail,
      });
      return;
    }
  }

  if (s.status === 'idle' || s.status === 'loading') {
    renderPlaceholder(detailPane, { variant: 'loading', title: '読み込み中...' });
  } else if (s.status === 'error') {
    renderPlaceholder(detailPane, {
      variant: 'error',
      icon: icons.alert,
      title: 'データベースに接続できませんでした',
      text: s.errorMessage ?? '',
    });
  } else if (s.snippets.length === 0) {
    renderPlaceholder(detailPane, {
      title: 'ここにスニペットの詳細が表示されます',
      text: '「新規作成」から最初のスニペットを登録しましょう。',
      action: h(
        'button',
        { type: 'button', class: 'btn btn--primary', onClick: startCreate },
        iconEl(icons.plus),
        h('span', {}, '新規作成'),
      ),
    });
  } else {
    renderPlaceholder(detailPane, {
      icon: icons.list,
      title: 'スニペットを選択してください',
      text: '左の一覧から選ぶと、ここにコードが表示されます。',
    });
  }
}

function syncMobileView(view) {
  if (view === 'detail') {
    listScrollY = window.scrollY;
    appEl.dataset.view = 'detail';
    window.scrollTo(0, 0);
  } else {
    appEl.dataset.view = 'list';
    window.scrollTo(0, listScrollY);
  }
}

const LIST_KEYS = ['snippets', 'status', 'errorMessage', 'selectedId', 'searchQuery', 'filterLanguage', 'filterTag'];
const DETAIL_KEYS = ['snippets', 'status', 'errorMessage', 'selectedId', 'mode'];

subscribe((state, changed) => {
  if (LIST_KEYS.some((k) => changed.has(k))) renderListPane();
  if (DETAIL_KEYS.some((k) => changed.has(k))) renderDetailPane();
  if (changed.has('mobileView')) syncMobileView(state.mobileView);
});

// ---- グローバルイベント ----
newBtn.addEventListener('click', startCreate);

window.addEventListener('beforeunload', (e) => {
  const s = getState();
  if (isFormMode(s.mode) && s.isDirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// ---- 起動 ----
renderListPane();
renderDetailPane();
loadSnippets();
