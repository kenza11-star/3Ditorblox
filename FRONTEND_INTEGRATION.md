# Frontend integration

All studio operations are POST https://YOUR-BACKEND.vercel.app/api/studio with Content-Type: application/json and Authorization: Bearer <STUDIO_AUTH_TOKEN>. GET on same route is an unauthenticated reachability check. No frontend deployment URL is required.

Body: {"action":"list_projects","args":{}}. Success: {"ok":true,"data":...}. Error: {"ok":false,"error":{"code":"...","message":"..."}}. HTTP 401 missing/invalid token, 403 unauthorized operation, 404 missing entity, 409 conflict or missing place config, 413 size limit, 502 upstream unavailable.

## Actions
- capabilities {} -> supported classes, keys, coordinate convention, role.
- list_projects {} -> metadata array (latest 100).
- create_project {name} -> project row.
- get_project {projectId} -> {id,name,revision,scene:{instances:[...]},created_at,updated_at}.
- get_scene_tree {projectId} -> {projectId,revision,instances} without properties.
- get_instance {projectId,instanceId} -> {revision,instance}.
- apply_scene_operations {projectId,expectedRevision,operations} -> {projectId,revision,created,instanceCount}.
- rename_project {projectId,expectedRevision,name}.
- validate_project {projectId}.
- create_snapshot {projectId,expectedRevision,label?}.
- list_versions {projectId}.
- restore_snapshot {projectId,expectedRevision,versionId,confirm:"RESTORE"} (owner only).
- export_place {projectId} -> {filename,revision,xml}. Convert XML string to Blob for download.
- roblox_place {} (owner only).
- publish_place {projectId,expectedRevision,mode:"Saved" or "Published",confirm:"Saved PLACE_ID REV N" or "Published PLACE_ID REV N"} (owner only).

## Scene format
Instances contain id (UUID), name, className, parentId (UUID or null for roots), service (boolean), properties (object). Required root services: Workspace, Lighting, ReplicatedStorage, ServerStorage, ServerScriptService, StarterGui, StarterPack, StarterPlayer, SoundService. Roots are immutable. Coordinates: studs, Y up; Orientation degrees Y-X-Z; Size XYZ; Color normalized RGB. Use capabilities for supported class/property names. The backend rejects unknown properties rather than silently discarding them.

Example (replace UUIDs and revision with actual values):
```json
{"action":"apply_scene_operations","args":{"projectId":"00000000-0000-4000-8000-000000000001","expectedRevision":0,"operations":[{"type":"create","className":"Part","parentId":"00000000-0000-4000-8000-000000000002","name":"Floor","properties":{"Position":[0,0,0],"Size":[64,1,64],"Anchored":true,"Color":[0.25,0.55,0.3],"Material":"Grass"}}]}}
```
Operation types: create {type,className,parentId,id?,name?,properties?}; update {type,id,parentId?,name?,properties?}; duplicate {type,id,parentId?}; delete {type,id,confirm:true}. Deletion recursively removes subtree, only human frontend. Client-generated UUIDs can be used to reference parents created earlier in same batch. Max 500 operations, 3000 instances, 2.5 MB scene. Each successful batch increments revision once. On 409 fetch latest and let user resolve conflicts; don't blindly retry. Script/LocalScript created disabled by default; set Disabled false deliberately after reviewing source. No server-side execution.

## Authentication and synchronization
No account or Supabase Auth is required. Provide a private runtime token input and pass its value to client/studio.ts through getAccessToken. Keep it in memory, not source code, browser persistence or public build variables. Do not expose the Roblox key, Supabase service-role key or MCP token to the browser. The studio token allows confirmed publishing, so do not distribute it to untrusted users.
Poll list_projects every 3–5 seconds while the editor is visible, compare revision and fetch get_project when the active project's revision changes. Pause polling when hidden; refresh on resume and after a successful mutation. Reconcile pending local changes and handle 409 rather than blindly retrying. For projects outside the first 100 returned by list_projects, poll get_project directly. Direct Supabase Realtime subscriptions are disabled for this accountless mode; never use the service-role key in the browser to enable them.

## Publish
Keep the publish button unavailable until IDs are configured. Display actual place information, project revision, and confirmation prompt. Do not display success on timeout or non-2xx. User must independently inspect the saved/published place in Roblox Creator Dashboard. API uploads replace place contents, not merge them.
