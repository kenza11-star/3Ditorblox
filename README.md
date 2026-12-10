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

## V10 natural world
MCP generate_world defaults to Natural: connected editable terrain with sculpted trees, rocks and PBR surfaces; Fantasy and Alpine biomes added. City and explicit Blocks preserve legacy behavior. Human-owner-only delete_project requires exact ID and revision; published history blocks deletion. No MCP deletion tool. No URL or authentication change. Browser rendering requires the V10 frontend.

## V11 environment authoring
Modular editable tree, grass, fern, flowers, rock, log, ruin, and building recipes; detailed Forest, River, City, Ruins and Meadow scene generators. MCP exposes environment_catalog, create_environment_asset, generate_environment. Bounded procedural geometry, no automatic fog, no external asset downloads, no photogrammetry or Unreal equivalence. Native export requires actual mesh asset IDs.

### V11 dev.2
Detailed world generation is default for supported forest/city sizes; explicit Blocks remains available. Foliage has double-sided surfaces with subtle shader wind, water has animated normal ripples in browser preview. These effects are not baked into native Roblox exports. No automatic smoke or fog.

## V12 Poly Haven
The MCP tools search_polyhaven, apply_hdri and place_polyhaven_model expose all public catalog types and persistent provider references. Existing apply_texture maps remain supported. Preview uses bounded 1K/2K files and glTF dependencies; no bulk mirroring. Powered by Poly Haven · CC0. AmbientOcclusion and AORadius opt into browser SSAO; no automatic fog. Native Roblox export requires separate native assets.

## V14 playable characters
`create_playable_character` persists an editable procedural humanoid directly. `set_player_view` configures the next user-started local playtest. `audit_world_geometry` reports geometry and HDRI use. No authentication changes or native Roblox humanoid export.

Detailed Fantasy generation supports 32–768 studs per region with real terrain relief, meandering water, a collidable bridge and spawn. Larger scenes require a different terrain workflow; no photographic backdrop is generated.

`set_player_view` also records a revision-scoped POV request. An open editor with Follow MCP POV enabled can follow it while editing or playing. Requests already present when a project opens do not auto-start play.

## V15 character controls
`character_controls_catalog` lists bounded movement settings and supported abilities. `set_character_controls` persists a complete configuration per actor; `create_playable_character` accepts optional `controls`. Legacy actors retain default jump and sprint. Fire/Aura are fictional visuals, Dash is movement, Animation uses an existing clip. No arbitrary script execution or native Roblox ability export.

## V16 imported avatar playtest
`set_avatar_profile` saves local GLB ID, named locomotion clips and optional non-graphic arcade wave mode per actor. GLB binary remains in browser storage and must be imported on each device. Eight custom abilities supported. No arbitrary executable scripts or native Roblox export.

## Optional MCP OAuth (current backend)
OAuth is disabled unless MCP_OAUTH_ENABLED=true. Existing MCP_AUTH_TOKEN and STUDIO_AUTH_TOKEN are unchanged. Set MCP_OAUTH_ISSUER and MCP_OAUTH_JWKS_URL to verified HTTPS provider metadata, and MCP_OAUTH_OWNER_SUB to the authorized Auth0 user_id. The API audience is https://3ditorblox.vercel.app/api/mcp and required scope is trblox:edit. Never authorize arbitrary subjects or client credentials. Exposes RFC 9728 resource metadata at /.well-known/oauth-protected-resource/api/mcp and the root discovery path. Provider must support the resource parameter, PKCE and the registered client token endpoint auth method. OAuth requires provider setup and actual login verification. No secrets in source.

## V20 map package and private place
Authenticated human editor may import a complete validated `trblox-map` v1 scene into a new project in one DB insert, preserving scene references and disabling imported script execution and native logic/timelines. `roblox_private_target` verifies configured universe visibility with Open Cloud Get Universe and place identity. `publish_private_place` requires owner confirmation and revision, verifies PRIVATE again, and rejects missing native mesh IDs, preview-only actors/tracks, PBR fallbacks and missing spawn. It never activates or changes audience. Requires `universe:read`, place read/write and configured API key/IDs. Existing publish API is unchanged. Real Roblox acceptance, asset ownership and moderation remain unverified.

## V21 native handoff
Authenticated `native_sync_pull` on /api/studio accepts projectId and optional knownRevision; returns unchanged without XML if equal, or latest RBXLX, revision, exact byte count, SHA-256 and compatibility warnings. Future revisions return 409. MCP `native_sync_status` returns metadata only, never the full XML; its auth is unchanged. Read-only cloud-to-native handoff, not remote runtime or two-way synchronization. No schema migration or new environment variables.
