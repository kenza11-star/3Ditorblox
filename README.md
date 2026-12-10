# 3Ditorblox backend v0.1

Backend only. One Vercel project, two routes: /api/studio (human frontend) and /api/mcp (AI). A private shared studio workspace; not a public multi-tenant service. No frontend URL is required. Node.js 22, Supabase PostgREST, official MCP SDK, Roblox Open Cloud.

## Deploy
1. Import this repository into Vercel. Framework preset Other, repository root as root directory, Node.js 22. No separate frontend or build command is required for the two JavaScript functions.
2. In your dedicated Supabase project, run sql/setup.sql in SQL Editor if the schema is not already installed. No Supabase Auth users or member rows are needed. The existing schema remains compatible. Disable public signups if not used by another application.
3. Set variables from .env.example in Vercel project Settings > Environment Variables. Keep secrets server-side. SUPABASE_SERVICE_ROLE_KEY accepts legacy service_role or new secret key. SUPABASE_ANON_KEY is not needed. Generate two independent 64-character hex tokens using openssl rand -hex 32 twice, one for STUDIO_AUTH_TOKEN and one for MCP_AUTH_TOKEN. Both must be at least 32 characters and cannot be equal. Leave Roblox IDs absent until a place exists. STUDIO_ALLOWED_ORIGINS is optional; authentication still required for all project operations.
4. Deploy. GET /api/studio should return status reachable. This does not verify Supabase or Roblox. Send the studio bearer token and call capabilities and create_project to verify database.
5. In Creator Dashboard, create a private test experience and obtain Universe ID and Place ID. Set both ENV variables, redeploy, and call roblox_place as owner. Use a key scoped to this test experience; revoke the overly broad key after replacing it.
6. Build a test map, export RBXLX, inspect it, make a backup of the target place, and publish first with mode Saved. Use Published only after verifying the saved version. Never publish automatically.

## Authentication
No account registration, email/password login, or membership setup. This is a private single-workspace deployment. Enter STUDIO_AUTH_TOKEN in the frontend at runtime and keep it in memory; send it as Authorization: Bearer <token>. Never hardcode it in frontend source, public environment variables, URLs, or localStorage. This token grants full manual editor access including confirmed publishing. Keep it private; a collaborator developing the frontend can use a separate development backend with its own token instead. MCP uses a different fixed random bearer token with restricted editing capabilities; no publishing, deletion or restore. Rotate compromised tokens immediately. Restrict allowed frontend origins when deployed. Native MCP clients generally send no Origin. Clients requiring OAuth or not supporting custom bearer headers are not directly supported.

## Status and limitations
Implemented: persistent scenes, revision-based conflict detection, batched instance operations, Luau source editing, snapshot history, RBXLX subset export, owner-confirmed Roblox v1 publishing, revision-based frontend polling (direct authenticated Supabase Realtime is not available in token-only mode), private MCP tools. Supported classes listed by capabilities. No native terrain, full GUI or MeshPart serialization, runtime physics/playtest, live Studio editing, Roblox asset upload, public multi-tenant isolation, distributed rate limiting or OAuth discovery. Assets can be referenced by rbxassetid in supported properties (Sound, Decal, SpecialMesh). The serializer is a limited implementation and has not been verified inside Roblox. New Roblox experiences and Place IDs must be obtained via Roblox; a key alone cannot publish to a nonexistent place. Deployment and database/Roblox live calls require your configuration. Do not use for public production before security and engine testing. Vercel Hobby is subject to its noncommercial terms and resource limits.

## Tests
npm install
npm run check
npm test

GitHub Actions runs these on pushes. A lockfile must be generated and committed after successful dependency installation. See FRONTEND_INTEGRATION.md and MCP_SETUP.md.

## References
- https://create.roblox.com/docs/cloud/reference/domains/apis
- https://create.roblox.com/docs/cloud/guides/usage-place-publishing
- https://github.com/modelcontextprotocol/typescript-sdk
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://vercel.com/docs/functions

## Visual extension contract v0.2
Call MCP `material_catalog` and `build_guide` before building; `apply_material` supports bulk application with bounded overrides. Create `StudioEnvironment` under Lighting and `StudioEmitter` under a Part or Attachment using existing revision-checked operations. Properties persist in scene JSON (no SQL migration). Native Material, Color and lights export; custom PBR fields and Studio visual nodes are explicitly omitted from RBXLX. No custom shader code or external URL ingestion. AI deletion/publish restrictions remain.

## v0.3 — Poly Haven material library
Live CC0 catalog search, validated asset IDs, map manifest selection, bulk apply_texture and reset_material. No credentials required. TRblox renders map references; native export still omits browser-only properties. Powered by Poly Haven (https://polyhaven.com/our-api). Requests use TRblox User-Agent and bounded in-process caching.

## v0.4 Native Roblox export bridge
Existing projects are unchanged. StudioEnvironment translates to native Lighting properties and BloomEffect, StudioEmitter to ParticleEmitter (approximate). Optional approved Roblox image asset IDs (RobloxColorMap, RobloxNormalMap, RobloxRoughnessMap, RobloxMetalnessMap) plus RobloxStudsPerTile produce deduplicated MaterialVariant objects under MaterialService. Poly Haven URLs are not uploaded or embedded. Browser-only PBR falls back to the existing base material without IDs. native_export_report lists warnings, including disabled scripts. Publish remains owner-only with exact target/revision confirmation. No engine is embedded in the browser; test actual engine via Roblox client after a user-approved publish to an eligible private experience. No new ENV or SQL migration. Native engine acceptance and asset moderation unverified. See https://create.roblox.com/docs/cloud/guides/usage-place-publishing and https://create.roblox.com/docs/reference/engine/classes/MaterialVariant.

## v0.5 Cinematic timelines
MCP animation_catalog, set_timeline and expand_map. StudioSequence tracks support absolute transforms, color, light brightness, camera, R6-style actor joint poses and particle parameters; validated bounded keyframes. StudioActor is preview-only. Optional NativeEnabled exports one fixed server Luau timeline (anchored parts and lights only, no arbitrary injected code, ObjectValue refs). Camera/actors/particle tracks stay browser-only. Scripts authored via MCP are source only and existing defaults remain disabled. Map expansion adds up to 100 floor chunks per operation under existing 3000-instance/2.5MB limits. No migration or new credentials. Native engine execution unverified.

## V1.0 foundation
New advanced_catalog, audit_scene, generate_world, box_boolean, extrude_polygon, build_rig tools. Native GUI, Beam/Trail, Motor6D/AnimationController/Animator, Sound rolloff fields. StudioGeometry is bounded editable preview geometry with optional approved Roblox SpecialMesh ID. StudioLogic supports opt-in Start/Touch server rules for door, checkpoint, attributes and sound. This is not full mesh CSG, native voxel terrain, official R15 avatar, animation upload or native browser engine. Native place acceptance unverified. Existing scenes and limits unchanged.

Approved animation IDs can be bound to articulated models; build_rig creates a disabled PlayAnimation logic rule, which may be explicitly enabled. The generated script uses Animator:LoadAnimation with error handling. The asset's rig/joint compatibility and permission must be tested in Roblox. No automatic animation uploads.

## V2.1 free AI 3D
No fal or OpenAI provider integration or keys. Legacy paid routes reject before network access. MCP generation_catalog and prepare_character_recipe return validated local procedural parameters; AI can use existing geometry and rig tools for direct scene authoring. Local GLB import retains hierarchy/materials/animations. The procedural character builder is stylized, not neural image reconstruction or a certified R15 avatar. Original GLB import into Roblox Studio remains manual. No SQL changes or map migration.

## V3 general 3D workspace
Shared editable primitive/prop meshes, 25 additional PBR presets, mesh vertex/mirror/smooth/subdivide tools and real committed AI build stages. Use apply_build_stage once per phase (1–50 operations); no artificial waiting or invented progress. StudioBuildStage metadata is browser-only and omitted from Roblox export. No migration or new API keys. General mesh export to Roblox still requires approved asset IDs; not full Blender topology/rigging.

## V3.1 Clay modeling foundation
12 additional editable starter meshes; four neutral, segmented mannequin recipes; nine bounded deformation tools (localized smooth-falloff brushes and global shape operations). No extra API keys or schema migration. Mesh coordinates stay normalized; no voxel remeshing, topology fusion, anatomical reconstruction or automatic rigging. Use StudioGeometry and adjust parent transforms for proportions.

## V3.2 Expanded starter library
Eight additional editable base meshes (grid plane, hex prism, frustum, rounded slab, eye, finger, limb and ear), and localized inflate/pinch operations. Shared frontend/MCP catalog, no additional paid services, migration or existing scene changes. Inflate is radial, not full Blender normal-based sculpt; coordinates remain bounded.

## V3.3 Named model interchange
list_scene_models reads synced model names, source format, geometry IDs and animation names. Editable StudioGeometry is readable/sculptable by MCP; full StudioAsset binaries remain local. SourceFormat/SourceName/AnimationNames are optional editor-only metadata. No new SQL or credentials.

## V4 topology foundation
Indexed triangle inspection, move selected vertices/edges/faces, split a shared edge, extrude/inset one triangle, merge/weld, flip/delete faces, bounded ordered modifier evaluation (subdivision, smoothing, reflection, weld, solidify). All writes use existing revision validation. No schema or token change. Not quad modeling, voxel remesh, general CSG or a full Blender modifier engine.

## V5–V8 foundation
Shared humanoid rig recipe and skin weights, persisted UV projection controls, bounded static cloth baking, mesh audit and dry-run/atomic mesh workflow. No new credentials or migration. Browser-side GLB rig construction remains local. Full Blender features (retargeting, general IK, shader graphs, dynamic cloth collisions, etc.) are not claimed.

## V8.1 Code Studio
Editor-only StudioCode stores JavaScript function bodies, with MCP catalog/list/create/update tools. Scripts are never executed server-side, never exported as Roblox scripts, and cannot run automatically on remote updates. Explicit browser execution produces GLB data in an isolated worker. No schema migration or new credentials.

## Universal MCP OAuth (optional)

The existing /api/mcp endpoint and MCP_AUTH_TOKEN Bearer / x-api-key authentication are unchanged. OAuth is additive and disabled by default. No token rotation, project migration or anonymous tool access. Only public MCP tool metadata is visible before OAuth login when enabled.

Use an established OAuth 2.1 authorization server (for example Auth0) with S256 PKCE, CIMD or DCR, interactive user consent and RFC 8707 resource support. Configure its API identifier/audience as `https://3ditorblox.vercel.app/api/mcp`, RS256 or ES256 access-token signatures, and grant `trblox:edit` only to the studio owner's authorized account. Enable the resource-parameter compatibility profile and registration method as required by the provider. Do not use an ID token, client credentials grant or public no-auth mode. Follow the provider's actual discovery metadata; do not invent client credentials.

Vercel environment variables (add without modifying any existing tokens):
- MCP_OAUTH_ENABLED=true (enable only when the following values are ready)
- MCP_OAUTH_ISSUER: exact authorization-server issuer from discovery
- MCP_OAUTH_JWKS_URL: exact HTTPS JWKS URL from discovery (same origin)
- MCP_OAUTH_OWNER_SUB: exact subject identifier for the one authorized user (not an email)

Protected resource discovery: /.well-known/oauth-protected-resource/api/mcp. OAuth access tokens must have the exact MCP resource audience, required scope, valid signature and expiry, and owner's subject. OAuth grants MCP editor only; human-owner REST endpoints remain unchanged. Existing MCP_AUTH_TOKEN must remain configured. For ChatGPT select URL server, OAuth and provider-supported automatic registration; manual client ID/secret must be issued by the provider. Client plan and platform policies still apply. Test in preview with an appropriately configured OAuth provider before deploying. Existing static-token clients require no change. No real OAuth provider is provisioned by this patch; its setup and production end-to-end verification are required.
