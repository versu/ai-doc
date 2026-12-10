---
name: notion
description: Notion（プライベート用・仕事用の 2 つのワークスペース）への接続方法。ページ・データベースの検索、閲覧、作成、更新、ファイルの添付など、Notion を読み書きするときに最初に読む。「Notionで検索して」「Notionのページを見て」「Notionに追加して」「Notionにページ作って」「仕事用Notionの〜」で使用。
---

# Notion

Notion への接続方法だけをまとめる。どのページに何を書くかは、別に指示される。

## 絶対遵守事項

- ページ・データベース・コメントを**作成・更新・削除する前に、書き込む先と内容をユーザーに示して承認を得る**（共有されているページもあり、書き込みは他の人にも見えるため）
- 接続や認証のエラーは、自分で設定を直そうとせず、エラーの内容をそのままユーザーに伝える

## 接続方法

Notion には、MCP サーバー `executor`（[Executor](https://executor.sh/)）を通じて接続する。
認証は自動で付くので、認証のための操作は要らない。Notion の API キーも使わない。ブラウザで Notion の画面を操作しない。

使うツールは Executor の汎用ツールだけ:

| ツール | 使いどころ |
|--------|------------|
| `mcp__executor__search` | Notion のツールを探す。ツールの `path`、入力の型、`accountId` が返る |
| `mcp__executor__describe` | ツールの説明と入出力の型を全部見る。引数の名前を推測しない |
| `mcp__executor__call` | ツールを 1 回、または独立した複数回呼ぶ |
| `mcp__executor__execute` | 前の結果を次の呼び出しに使うとき、大きな結果を絞ってから受け取るときに、JavaScript で処理を書く |

`mcp__executor__notion_private` と `mcp__executor__notion_work` は使わない。
今の Claude Code から呼ぶと、Executor の不具合で必ず「Mcp-Name header does not match request parameters」になる。

### ワークスペースの選び方

| ワークスペース | Executor のアプリ | 使う場面 |
|----------------|-------------------|----------|
| プライベート用 | `notion-private` | 個人の記録・趣味・家族のこと。「仕事用」と言われなければこちら |
| 仕事用 | `notion-work` | 「仕事用」「仕事の」と言われたとき、仕事の内容のとき |

どちらか迷うときは、ユーザーに聞く。

### 呼び出し方

1. `search` でツールを探す。結果の `namespaces` に、アプリごとの `accountId`（`acc_...`）がある

   ```json
   { "query": "notion search" }
   ```

2. `call` で、`path` と `{ accountId, input }` を渡す。`accountId` は省略できない

   ```json
   {
     "calls": {
       "path": "tools[\"notion-private\"][\"notion-search\"]",
       "input": { "accountId": "<search で得た acc_...>", "input": { "query": "spots" } }
     }
   }
   ```

3. 検索してから中身を読むなど、続けて呼ぶときは `execute` にまとめる

   ```javascript
   const { namespaces } = await tools.search({ query: "notion search" });
   const acc = namespaces.find((n) => n.path.includes("notion-private")).accounts.match(/acc_[0-9a-f-]+/)[0];
   const found = await tools["notion-private"]["notion-search"]({ accountId: acc, input: { query: "spots" } });
   const page = found.structuredContent.results[0];
   const detail = await tools["notion-private"]["notion-fetch"]({ accountId: acc, input: { id: page.id } });
   return detail.structuredContent.text;
   ```

`call` や `execute` が承認待ち（approval-required）や入力待ち（input-required）を返したら、内容をユーザーに示し、`mcp__executor__resume` で続ける。同じ呼び出しをやり直さない（二重に書き込まれることがある）。

### よく使うツール

ツール名は `tools["notion-private"]["<ツール名>"]` の `<ツール名>` の部分。入力の型は `describe` で確かめる。

| したいこと | ツール |
|------------|--------|
| ページ・データベースを探す | `notion-search` |
| ページ・データベースの中身を読む | `notion-fetch` |
| データベースの行を条件で取り出す | `notion-query-data-sources` |
| ページを作る（データベースの行の追加も） | `notion-create-pages` |
| ページのプロパティ・本文を書き換える | `notion-update-page` |
| データベースの列などを変える | `notion-update-data-source` |
| コメントを読む・書く | `notion-get-comments`・`notion-create-comment` |
| ページを移動する・ゴミ箱に入れる・戻す | `notion-move-pages`・`notion-delete-pages`・`notion-restore-pages` |

### ファイルを添付する

ローカルのファイル（PDF・画像など。20 MiB まで）は、次の手順でページに添付する。

1. `notion-create-file-upload` に `{ "filename": "paper.pdf" }` を渡す。アップロード先の `upload_url` と、付けるヘッダー `upload_headers` が返る
2. `upload_url` に、ファイルを `file` フィールドに入れた multipart/form-data の POST を 1 回だけ送る。`upload_headers` のヘッダーをすべて付ける

   ```bash
   curl -sS -X POST "$UPLOAD_URL" -H "<upload_headers の名前>: <値>" -F "file=@paper.pdf"
   ```

3. 応答の `markdown_source` または `suggested_markdown` を、`notion-update-page` や `notion-create-pages` の本文に入れる

アップロードしただけのファイルは、ページに置かないと期限切れで消える。手順 3 まで続けて行う。
200 KiB までのテキスト（Markdown・CSV・HTML など）は、`notion-create-attachment` に `content` で渡してもよい。

## うまくいかないとき

| 症状 | 対処 |
|------|------|
| `Mcp-Name header does not match request parameters` | `notion_private`・`notion_work` を呼んでいる。`call` か `execute` で呼び直す |
| `Expected object {accountId, input}` | `input` を `{ accountId, input: {...} }` の形にする |
| 401・403、`executor` がツールに出てこない | Executor の認証の問題。ユーザーに伝える |
| ページが見つからない | もう一方のワークスペースでも探す。それでもなければ、ページの URL をユーザーに聞く |
