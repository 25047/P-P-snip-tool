import { supabase, supabaseConfigError } from '../lib/supabaseClient.js';
import { LANGUAGE_VALUES, TITLE_MAX_LENGTH } from '../constants.js';
import { parseTags } from '../utils/tags.js';

const TABLE = 'snippets';
// 第3週で扱うカラム（copy_count / run_count は DB のデフォルト値に任せる）
const COLUMNS = 'id,title,language,code,test_code,tags,memo,is_pinned,created_at,updated_at';
const REQUEST_TIMEOUT_MS = 15000;

/**
 * 入力値のバリデーション。エラーがなければ空オブジェクトを返す。
 * @param {{title?: string, language?: string, code?: string}} input
 */
export function validateSnippet(input) {
  const errors = {};
  const title = (input.title ?? '').trim();
  if (!title) errors.title = 'タイトルを入力してください。';
  else if (title.length > TITLE_MAX_LENGTH) errors.title = `タイトルは${TITLE_MAX_LENGTH}文字以内で入力してください。`;

  if (!LANGUAGE_VALUES.includes(input.language)) errors.language = '言語を選択してください。';

  if (!(input.code ?? '').trim()) errors.code = 'コードを入力してください。';
  return errors;
}

function toPayload(input) {
  const memo = (input.memo ?? '').trim();
  const rawTestCode = input.test_code ?? '';
  return {
    title: input.title.trim(),
    language: input.language,
    // コードはインデントや末尾改行を保持するため加工しない
    code: input.code,
    test_code: rawTestCode.trim() ? rawTestCode : null,
    tags: parseTags(input.tags),
    memo: memo ? memo : null,
  };
}

function withTimeout(query) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return query.abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));
  }
  return query;
}

function toUserMessage(action, err, status) {
  const msg = String(err?.message ?? err ?? '');
  const code = err?.code;

  if (/AbortError|TimeoutError|aborted/i.test(msg)) {
    return `${action}に失敗しました。通信がタイムアウトしました。しばらくしてから、もう一度お試しください。`;
  }
  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(msg)
  ) {
    return `${action}に失敗しました。ネットワーク接続を確認してから、もう一度お試しください。`;
  }
  // 42501 は RLS 違反・テーブル権限不足（GRANT 未設定）の両方。401 で返るため API キー判定より先に評価する
  if (code === '42501' || status === 403) {
    return `${action}に失敗しました。データベースのアクセス権限（anon ロールへの GRANT と RLS ポリシー）を確認してください。`;
  }
  if (status === 401 || /Invalid API key|JWT/i.test(msg)) {
    return `${action}に失敗しました。Supabase の接続キー（VITE_SUPABASE_ANON_KEY）を確認してください。`;
  }
  if (code === '42P01' || code === 'PGRST205') {
    return `${action}に失敗しました。snippets テーブルが見つかりません。`;
  }
  if (code === '23514' || code === '23502') {
    return `${action}に失敗しました。入力内容がデータベースの制約を満たしていません。`;
  }
  return `${action}に失敗しました。時間をおいて、もう一度お試しください。`;
}

/**
 * Supabase 呼び出しを共通の { data, error } 形式に正規化する。
 * error は { message: 表示用の日本語メッセージ, kind?: 'config' | 'not_found', cause?: 元のエラー }。
 */
async function run(action, buildQuery) {
  if (!supabase) {
    return { data: null, error: { kind: 'config', message: supabaseConfigError } };
  }
  try {
    const { data, error, status } = await withTimeout(buildQuery(supabase.from(TABLE)));
    if (error) {
      console.error(`[snippets] ${action} failed:`, error);
      if (error.code === 'PGRST116') {
        return {
          data: null,
          error: { kind: 'not_found', message: '対象のスニペットが見つかりません。すでに削除された可能性があります。', cause: error },
        };
      }
      return { data: null, error: { message: toUserMessage(action, error, status), cause: error } };
    }
    return { data, error: null };
  } catch (err) {
    console.error(`[snippets] ${action} threw:`, err);
    return { data: null, error: { message: toUserMessage(action, err), cause: err } };
  }
}

/** 一覧取得（更新日時の新しい順） */
export function listSnippets() {
  return run('一覧の取得', (q) => q.select(COLUMNS).order('updated_at', { ascending: false }));
}

/** 新規作成 */
export function createSnippet(input) {
  return run('登録', (q) => q.insert(toPayload(input)).select(COLUMNS).single());
}

/** 更新（updated_at はトリガーの有無に関わらず明示的に更新する） */
export function updateSnippet(id, input) {
  return run('保存', (q) =>
    q
      .update({ ...toPayload(input), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(COLUMNS)
      .single(),
  );
}

/** ピン留め状態の切替（updated_at は更新しない） */
export function togglePinSnippet(id, isPinned) {
  return run('ピン留めの更新', (q) =>
    q
      .update({ is_pinned: Boolean(isPinned) })
      .eq('id', id)
      .select(COLUMNS)
      .single(),
  );
}

/** 削除（削除された行を返させ、0件なら not_found として扱う） */
export async function deleteSnippet(id) {
  const result = await run('削除', (q) => q.delete().eq('id', id).select('id'));
  if (!result.error && (!Array.isArray(result.data) || result.data.length === 0)) {
    return {
      data: null,
      error: { kind: 'not_found', message: '対象のスニペットが見つかりません。すでに削除された可能性があります。' },
    };
  }
  return result;
}
