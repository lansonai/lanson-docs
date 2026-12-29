---
title: Lanson Live MCP
description: Connect Lanson Live meeting transcripts, AI audio/video transcription, and the Live workspace directly to ChatGPT, Claude, Cursor, and other MCP clients.
---

**Lanson Live MCP** is LansonAI's hosted Model Context Protocol (MCP) server for **Lanson Live**. It gives AI assistants focused access to search and read your meeting transcripts, transcribe audio/video media into `txt`, `srt`, `vtt`, or `json`, and launch the interactive Lanson Live workspace.

## Server endpoint

| Property | Value |
| --- | --- |
| **MCP Endpoint** | `https://ctx.lansonai.com/live/mcp` |
| **Transport** | Stateless Streamable HTTP |
| **Authentication** | OAuth 2.0 / 2.1 (PKCE) via `https://auth.lansonai.com` |
| **Required Scope** | `live:read` |
| **OAuth Metadata** | `https://ctx.lansonai.com/.well-known/oauth-protected-resource/live/mcp` |
| **Discovery** | `initialize` and `tools/list` work anonymously; `tools/call` enforces OAuth `live:read` |
| **Glama Directory** | [Lanson Live MCP on Glama](https://glama.ai/mcp/connectors/io.github.lansonai/lanson-live) |

## Connect your AI client

### ChatGPT (Apps / Connectors)

1. Open **ChatGPT → Settings → Connectors** (or Apps) and choose **Add custom MCP connector**.
2. Enter the server URL:
   ```text
   https://ctx.lansonai.com/live/mcp
   ```
3. Complete the OAuth PKCE sign-in flow with your Lanson account (`auth.lansonai.com`) for `live:read`.

### Cursor / Windsurf / Streamable HTTP clients

Add the hosted server to your MCP configuration (for example `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "lanson-live": {
      "url": "https://ctx.lansonai.com/live/mcp"
    }
  }
}
```

When you invoke a tool for the first time, the client will trigger the OAuth PKCE browser authorization flow (`auth.lansonai.com`) for `live:read`.

### Claude Code

```bash
claude mcp add --transport http lanson-live https://ctx.lansonai.com/live/mcp
```

## Available tools (6 tools)

| Tool | Required Scope | Description |
| --- | --- | --- |
| `get_profile` | Any valid token | Return the signed-in Lanson account represented by this connection. |
| `search_transcripts` | `live:read` | Search Lanson Live transcripts across titles, summaries, and transcript bodies. |
| `get_transcript` | `live:read` | Retrieve the full transcript for a Lanson Live session (timestamps, translations, summary, and audio info). |
| `list_recent_sessions` | `live:read` | List recent Lanson Live recording sessions. |
| `transcribe_audio` | `live:read` | Transcribe audio/video URLs or Live sessions into `txt`, `srt`, `vtt`, or `json`. |
| `open_live_workspace` | `live:read` | Open the interactive Lanson Live library, reader, or transcription UI. |

## Security & privacy

- **Per-call token verification**: Every `tools/call` request verifies `iss`, `aud` (RFC 8707 resource), `exp`, and required scopes (`live:read`) before touching any data.
- **Strict user isolation**: All queries are scoped strictly to the authenticated JWT `sub`—caller-supplied user IDs are never trusted.
