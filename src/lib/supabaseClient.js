import { createClient } from '@supabase/supabase-js';

// 接続情報は Vite の環境変数から読み込む（.env / Vercel Environment Variables）。
// anon キーはブラウザに公開される前提のキー。service_role キーは絶対にここへ置かないこと。
const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

// supabase-js にはプロジェクトのベース URL（https://<ref>.supabase.co）を渡す必要がある。
// REST エンドポイント（.../rest/v1/）が設定されていても動くよう、末尾を正規化する。
const url = rawUrl.replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');

let client = null;
let configError = null;

if (!url || !anonKey) {
  configError =
    'Supabase の接続設定が見つかりません。.env（ローカル）または Vercel の環境変数に VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY を設定してください。';
} else {
  try {
    client = createClient(url, anonKey, {
      // 認証は使用しないため、セッション保存・自動更新は無効化
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  } catch (err) {
    console.error('[supabase] createClient failed:', err);
    configError = 'Supabase の接続設定が不正です。VITE_SUPABASE_URL の形式を確認してください。';
  }
}

export const supabase = client;
export const supabaseConfigError = configError;
export const isSupabaseConfigured = client !== null;
