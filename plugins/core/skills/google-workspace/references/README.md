# 新しい Google アカウントを Executor に接続する手順

読み手：`google-workspace` スキルを使えるようにする人（とその作業を手伝うエージェント）。スキル自体はこの手順を行わない。

エージェントに作業を手伝わせる場合も、ログイン、規約への同意、OAuth の「許可」、アプリの公開の確定は利用者が行う。

`<アカウント>` は `private`、`work` などの識別名。作るものは次の 2 つ。

| アプリ | 用途 | OAuth クライアント |
|---|---|---|
| `google-<アカウント>` | 公式 MCP（Gmail・Calendar・Drive） | 利用者の Google Cloud プロジェクトに作る（A・B） |
| `gmail-<アカウント>-rest` | 受信メールの読み取り | Executor の共通クライアント（C） |

ブラウザの操作は、エージェントのブラウザ操作ツール（Orca の内蔵ブラウザ、Claude in Chrome など）に任せることもできる。

## A. Google Cloud の準備

接続する Google アカウントでログインしたブラウザで行う。

1. **プロジェクトを作る**（https://console.cloud.google.com/projectcreate）。名前は `agent-google-<アカウント>` など。**課金アカウントは紐づけない**（今回の用途は無料枠で足り、紐づけなければ料金が発生しない）
2. **API を有効にする**。次の URL を開き、「次へ」「有効にする」を押す（`<プロジェクトID>` を置き換える）

   ```text
   https://console.cloud.google.com/flows/enableapi?apiid=gmailmcp.googleapis.com,calendarmcp.googleapis.com,drivemcp.googleapis.com,gmail.googleapis.com,calendar-json.googleapis.com,drive.googleapis.com&project=<プロジェクトID>
   ```

3. **Google Auth Platform を設定する**（https://console.cloud.google.com/auth/overview/create?project=<プロジェクトID>）
   - アプリ名（例：`Executor Agent (<アカウント>)`）とサポートメールを入れる
   - 対象：個人の Gmail アカウントは「外部」。Google Workspace の組織アカウントで「内部」を選べるなら「内部」にする（公開の手順が不要になる）
   - 連絡先メールを入れる
   - 「Google API サービス: ユーザーデータに関するポリシー」への同意は**利用者に確認してから**チェックする
4. **OAuth クライアントを作る**（https://console.cloud.google.com/auth/clients/create?project=<プロジェクトID>）
   - 種類：ウェブ アプリケーション
   - 承認済みのリダイレクト URI：`https://executor.sh/api/oauth/callback`
   - **「このクライアントを AI 搭載エージェントに使用する」にチェックする**（Google がエージェントからの利用を見分けるための印）
   - 作成後に表示されるダイアログを**エージェントは読み取らない**（クライアントシークレットが会話に残るため）。閉じるのは利用者に任せ、値は手順 B で利用者が Executor の画面に貼る
5. **対象が「外部」の場合は、公開する**
   - テスト中のままだと、テストユーザー以外はサインインできず、リフレッシュトークンが 7 日で失効することがある
   - 公開には、ブランディングにホームページ・プライバシーポリシー・利用規約のリンクが要る。承認済みドメインに `executor.sh` が入っているので、`https://executor.sh`、`https://executor.sh/privacy`、`https://executor.sh/terms` を入れる
   - 対象のページで「アプリを公開」→「確認」。**確定は利用者に押してもらう**。公開しても他人が利用者のデータにアクセスできるようにはならない（変わるのは、このクライアントでサインインできる人の範囲だけ）と説明する

仕事用のアカウントが Google Workspace の組織に属している場合は、管理者が MCP サーバーや外部アプリへのアクセスを制限していることがある。手順の途中で拒否されたら、管理者への確認を利用者に依頼する。

## B. アプリ `google-<アカウント>` を作って接続する

1. 既存の `google-*` アプリがあれば、Executor の `appManagement.copy`（`from: { app: <既存のアプリID> }`、新しい `name`）でコピーする。無ければ [executor-app/](executor-app/) のファイルで作る（`package.json` の `apps` のバージョンは `framework.release` が返す値に合わせ、`appManagement.create` → `appManagement.deploy`）
2. `appAccounts.userConnect`（`requirement: "service"`）で接続リンクを発行する。返ってくる `redirectUri` が手順 A-4 の値と一致するか確かめる
3. 利用者にリンクを開いてもらい、手順 A-4 のクライアント ID とシークレットを**利用者自身が**フォームに入れる。チャットには貼らせない
4. Google の画面でアカウントを選び、「許可」は利用者が押す

認証の定義（[executor-app/provider.ts](executor-app/provider.ts)）の `name` と `scopes` を変えると別のプロバイダになり、接続済みのアカウントはつなぎ直しになる。アカウントごとに変える必要はない。

## C. アプリ `gmail-<アカウント>-rest` を作って接続する

1. `apps.install`（`entry: "gmail"`、`name: "gmail-<アカウント>-rest"`）でカタログからインストールする
2. `appAccounts.userConnect`（`requirement: "gmail"`）で接続リンクを発行する
3. 接続画面の「OAuth client」で **Automatic**（Executor の共通 Google クライアント）を選ぶ
4. 求める権限が `https://mail.google.com/`（Gmail の完全なアクセス。完全な削除を含む）であることを利用者に伝えてから、「許可」を押してもらう

## D. 確かめる

| 確かめること | 呼ぶツール | 期待する結果 |
|---|---|---|
| カレンダー | `google-<アカウント>` の `calendar.list_calendars` | カレンダーの一覧が返る |
| ドライブ | `google-<アカウント>` の `drive.list_recent_files` | ファイルの一覧が返る |
| 送信済みメール | `google-<アカウント>` の `gmail.search_threads`（`query: "in:sent"`） | スレッドが返る |
| 受信メール | `gmail-<アカウント>-rest` の `api.users.gmailUsersMessagesList`（`q: "in:inbox"`） | メッセージが返る |

確かめるときは、メールの中身を表示せず、件数や取得できたかどうかだけを報告する。
