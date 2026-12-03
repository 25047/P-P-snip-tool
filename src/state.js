// アプリ全体の状態を一元管理するシンプルなストア。
// setState で変更されたキーの集合を購読者に通知し、必要なペインだけを再描画する。

const state = {
  snippets: [], // 一覧データ（updated_at 降順）
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  errorMessage: null, // 一覧取得・設定エラーの内容
  selectedId: null, // 選択中スニペットID
  mode: 'empty', // 'empty' | 'view' | 'create' | 'edit'
  isDirty: false, // フォームに未保存の変更があるか
  isSaving: false, // 保存・削除の通信中（二重送信防止）
  mobileView: 'list', // モバイル時の表示: 'list' | 'detail'
  searchQuery: '', // 検索バーの入力文字列
  filterLanguage: 'all', // 'all' | 'python' | 'processing'
  filterTag: null, // 絞り込み中のタグ名（null は未絞り込み）
};

const listeners = new Set();

export function getState() {
  return state;
}

export function setState(patch) {
  const changed = new Set(Object.keys(patch).filter((key) => state[key] !== patch[key]));
  if (changed.size === 0) return;
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(state, changed));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
