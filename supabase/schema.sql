-- =========================================================
-- Python/Processing コードスニペット管理・動作確認ツール: snippets テーブル（ドキュメント用リファレンス）
--
-- 注意:
--   * Supabase 上には既に public.snippets テーブルと RLS ポリシーが作成済み。
--     このファイルは構成を記録するための参考資料であり、実際の定義は Supabase 側を正とする。
--   * 将来拡張用カラム（test_code / memo / tags / is_pinned / copy_count / run_count）の
--     型・デフォルト値は想定値。第1週のアプリはこれらを読み書きしない。
--   * 新しい環境に再構築する場合のみ、内容を確認したうえで SQL Editor で実行すること。
-- =========================================================

create table if not exists public.snippets (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  language    text not null check (language in ('python', 'processing')),
  code        text not null,
  -- 将来拡張用（第1週では未使用・デフォルト値あり）
  test_code   text,
  memo        text,
  tags        text[] not null default '{}',
  is_pinned   boolean not null default false,
  copy_count  integer not null default 0,
  run_count   integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- アプリは UPDATE 時に updated_at を明示的に送信するため、トリガーは任意。
-- (参考) トリガーで自動更新する場合:
-- create or replace function public.set_updated_at() returns trigger
-- language plpgsql as $$
-- begin
--   new.updated_at = now();
--   return new;
-- end;
-- $$;
-- create trigger snippets_set_updated_at
--   before update on public.snippets
--   for each row execute function public.set_updated_at();

-- ---------------------------------------------------------
-- RLS（案A: 認証なし・個人利用 N=1 前提で anon に全操作を許可）
--   大学演習の要件（公開 URL から認証なしで動作確認できること）に合わせた方針。
--   anon キーはブラウザに公開されるため、URL を知る第三者も読み書き可能である点に留意。
--   機密情報（パスワード・API キー等）をスニペットに保存しないこと。
-- ---------------------------------------------------------
alter table public.snippets enable row level security;

-- テーブル権限（RLS ポリシーとは別に必要。未設定だと 42501 permission denied になる）
grant select, insert, update, delete on table public.snippets to anon;

create policy "anon can select snippets" on public.snippets
  for select to anon using (true);

create policy "anon can insert snippets" on public.snippets
  for insert to anon with check (true);

create policy "anon can update snippets" on public.snippets
  for update to anon using (true) with check (true);

create policy "anon can delete snippets" on public.snippets
  for delete to anon using (true);
