# MCP setup

Remote URL: https://YOUR-BACKEND.vercel.app/api/mcp
Transport: Streamable HTTP (stateless JSON response mode).
Authorization: Bearer YOUR_MCP_AUTH_TOKEN (configure privately in client).
No token in URL. No GET SSE stream; GET and DELETE return 405.

Example Codex config (store token in environment):
```toml
[mcp_servers.3ditorblox]
url = "https://YOUR-BACKEND.vercel.app/api/mcp"
bearer_token_env_var = "MCP_AUTH_TOKEN"
```

Generic configuration for clients supporting remote HTTP and headers (client syntax differs):
```json
{"mcpServers":{"3ditorblox":{"url":"https://YOUR-BACKEND.vercel.app/api/mcp","headers":{"Authorization":"Bearer YOUR_PRIVATE_TOKEN"}}}}
```
Verify each client supports HTTP and custom headers. ChatGPT and some hosted Claude connectors may require OAuth; this implementation does not supply OAuth discovery or registration. Do not claim universal compatibility. CLI clients can use their supported bearer-token configuration.

Tools: capabilities, list_projects, create_project, get_project, get_scene_tree, get_instance, apply_scene_operations, create_instance, update_instance, create_script, update_script, validate_project, create_snapshot, list_versions, export_place (metadata). Tools edit the persistent editor scene, not Roblox servers directly. AI can construct buildings/maps with batches and supported parts. Publishing, deleting subtrees and restoring snapshots are human-only. No arbitrary Luau cloud execution.

Test discovery with the official MCP Inspector, configure Streamable HTTP URL and bearer header, then initialize and list tools. Test create_project only on your private workspace. Never paste the secret into public issues or chat messages.

## Claude fixed API-key authentication (v0.3.1)
Remove the old custom connector and create a new one with the same remote URL. Select No sign in / Tanpa masuk (or API key in the dedicated setup UI), add header x-api-key with the exact MCP_AUTH_TOKEN as its value, without Bearer prefix. This is an authenticated server even though OAuth is not used. The existing Authorization: Bearer method still works. If both headers are supplied, they must contain the same credential. STUDIO_AUTH_TOKEN cannot authenticate MCP, and x-api-key never authenticates /api/studio. Do not change allowed origins or expose secrets to resolve a connector problem. Claude's mobile connector UI is beta; use Claude Web if setup fails. This backend does not implement OAuth. Hosted connector end-to-end compatibility needs real client testing.
