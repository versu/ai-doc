import { accountRouter, defineApp, router, toolAnnotations, withApprovals } from "apps"
import { mcpRouter } from "apps/mcp"
import { always } from "apps/operations/approval"
import { headers, provider, urls } from "./provider.js"

// Each member links their own accounts, and each tool takes the account to use.
export default defineApp({ user: { accounts: { service: provider.many() } } }, async ({ user, signal, cache }) => ({
  tools: await accountRouter(
    user?.accounts.service ?? [],
    async (account) => {
      const mount = async (url: string) =>
        withApprovals(
          await mcpRouter({ url, account, cache, headers: headers(account), signal }),
          // 読み取り専用と明示されていないツール（送信・予定作成・共有・削除など）はすべて承認制にする
          (tool) => (toolAnnotations(tool)?.readOnlyHint === true ? undefined : always()),
        )
      return router({
        gmail: await mount(urls.gmail),
        calendar: await mount(urls.calendar),
        drive: await mount(urls.drive),
      })
    },
    { signal },
  ),
}))
