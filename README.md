# P-P Snip

Python / Processing のコードスニペットを登録・一覧・編集・削除し、ワンクリックでコピーできるツールです。

- フロントエンド: HTML / CSS / JavaScript（ES Modules, Vite）
- データベース: Supabase（PostgreSQL, `@supabase/supabase-js`）
- ホスティング: Vercel

## 機能（第1週 MVP）

- スニペットの登録・一覧・編集・削除（`title` / `language` / `code`）
- ワンクリックコピー（完了時にチェックマーク表示）
- PC: 左一覧 / 右詳細の 2 ペイン。新規作成・編集は右ペインがそのままフォームに切り替わる
- モバイル（768px 未満）: 一覧 / 詳細の切替表示、「一覧に戻る」ボタン
- 未保存の変更がある状態での画面遷移時に破棄確認
- 0 件時のプレースホルダー、通信エラー時の通知

## セットアップ

```bash
npm install
cp .env.example .env   # Windows: copy .env.example .env
# .env に VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY を設定
npm run dev
```

本番ビルドの確認:

```bash
npm run build
npm run preview
```

## Supabase

- テーブル: `public.snippets`（構成は [supabase/schema.sql](supabase/schema.sql) を参照。実際の定義は Supabase 側を正とします）
- アプリが読み書きするカラム: `id`, `title`, `language`（`'python'` / `'processing'`）, `code`, `created_at`, `updated_at`
- 将来拡張用カラム（`test_code`, `memo`, `tags`, `is_pinned`, `copy_count`, `run_count`）は第1週では操作しません
- `VITE_SUPABASE_URL` にはプロジェクトのベース URL（`https://<ref>.supabase.co`）を設定します。末尾に `/rest/v1/` が付いていてもアプリ側で取り除きます

### テーブル権限（GRANT）

RLS ポリシーとは別に、`anon` ロールへのテーブル権限が必要です。`permission denied for table snippets`（42501）が出る場合は SQL Editor で実行してください。

```sql
grant select, insert, update, delete on table public.snippets to anon;
```

### セキュリティ方針（RLS）

本アプリは大学演習の要件（公開 URL から認証なしで動作確認できること）と個人利用（N=1）を前提に、
**ログイン機能を導入せず、RLS で anon ロールに全操作（SELECT / INSERT / UPDATE / DELETE）を許可**しています。

- anon キーはブラウザに配信されるため、公開 URL を知る第三者もデータを閲覧・変更できます
- パスワードや API キーなどの機密情報をスニペットに保存しないでください
- `service_role` キーはフロントエンドや Vercel の `VITE_` 変数に絶対に設定しないでください

## Vercel へのデプロイ

1. リポジトリを Vercel にインポート（Framework Preset: **Vite** が自動検出されます）
   - Build Command: `npm run build` / Output Directory: `dist`
2. Project Settings > Environment Variables に以下を登録（Production / Preview）
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. 環境変数を追加・変更した後は再デプロイが必要です（Vite はビルド時に値を埋め込むため）

## ディレクトリ構成

```
index.html
public/favicon.svg
src/
  main.js               エントリポイント（状態遷移・イベント・描画の制御）
  state.js              状態ストア（selectedId / mode / isDirty など）
  constants.js          言語定義など
  lib/supabaseClient.js Supabase クライアント（環境変数から生成）
  api/snippets.js       CRUD・バリデーション・エラーメッセージ正規化
  ui/                   一覧・詳細・フォーム・トースト・アイコン（SVG）
  utils/                DOM 生成・クリップボード・日付整形
  styles/main.css       デザイントークン・レイアウト・レスポンシブ
supabase/schema.sql     テーブル・RLS のリファレンス
```
