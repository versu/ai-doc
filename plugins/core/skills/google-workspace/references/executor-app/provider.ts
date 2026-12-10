import { defineProvider, oauth2 } from "apps"
import { mcpHealth } from "apps/mcp"

/** Google Workspace の公式リモート MCP サーバー（サービスごとに1つ） */
export const urls = {
  gmail: "https://gmailmcp.googleapis.com/mcp/v1",
  calendar: "https://calendarmcp.googleapis.com/mcp/v1",
  drive: "https://drivemcp.googleapis.com/mcp/v1",
} as const

/** The headers that send an account's token to the server. */
export const headers = (account: { fields: { access_token: string } }) => ({
  Authorization: "Bearer " + account.fields.access_token,
})

// 3 サーバーは同じ Google の認可サーバー（accounts.google.com）を使うため、
// 1 つのプロバイダにまとめ、1 回のサインインで全サービスのトークンを得る
// ※scopes を変えるとプロバイダが変わり、アカウントの再接続が必要になる
export const provider = defineProvider({
  name: "Google Workspace MCP",
  hosts: ["gmailmcp.googleapis.com", "calendarmcp.googleapis.com", "drivemcp.googleapis.com"],
  auth: {
    oauth: oauth2({
      discover: "https://accounts.google.com",
      scopes: [
        "https://www.googleapis.com/auth/gmail.modify",
        "https://www.googleapis.com/auth/gmail.settings.basic",
        "https://www.googleapis.com/auth/calendar.events",
        "https://www.googleapis.com/auth/calendar.readonly",
        "https://www.googleapis.com/auth/drive",
      ],
      // Google は offline access を指定したときだけ refresh token を発行する
      authorizationParams: { access_type: "offline", prompt: "consent" },
      clientGuide:
        "Create a **Web application** client under [Google Auth Platform > Clients](https://console.cloud.google.com/auth/clients) and check **Use this client for an AI-powered agent**. Enable the Gmail MCP API, Google Calendar MCP API and Google Drive MCP API in the same project.",
    }),
  },
  // Gmail MCP は認証なしでもツール一覧を返すため、この確認ではアカウントを検証しきれない
  health: (check) => mcpHealth(check, { url: urls.gmail, headers: headers(check.account) }),
})
