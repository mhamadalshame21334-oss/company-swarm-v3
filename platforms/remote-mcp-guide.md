# Remote MCP Guide — Company Voxel Single Office (v3.0.0)

`server/office-server.mjs` exposes all **13 MCP tools** over:
- **Streamable HTTP**: `POST /mcp` (with `GET /mcp` info probe and `DELETE /mcp`)
- **Legacy SSE**: `GET /sse` + `POST /messages?sessionId=<id>`

Set `COMPANY_MCP_TOKEN=<secret>` to require `Authorization: Bearer <secret>` (or `?token=<secret>`).
Set `COMPANY_PROJECT_ROOT=/path/to/repo` so state persists in `<project>/.company/`.

Example client config:
```json
{
  "mcpServers": {
    "company-office": {
      "url": "https://your-host.example/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_COMPANY_MCP_TOKEN"
      }
    }
  }
}
```
