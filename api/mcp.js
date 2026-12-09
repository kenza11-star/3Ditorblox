import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {z} from 'zod';
import {cors,jsonBody,errorResponse,fail,HttpError} from '../lib/http.js';
import {mcpActor} from '../lib/db.js';
import {dispatch} from '../lib/operations.js';
import {MATERIAL_LIBRARY,PART_EXT,ENV_EXT,EMITTER_EXT,BUILD_GUIDE,extDefaults} from '../lib/visual-contract.js';
import {searchMaterials,materialManifest} from '../lib/polyhaven.js';
import {CHANNELS,EASINGS,mapTiles} from '../lib/timeline.js';
const id=z.string().uuid(),rev=z.number().int().nonnegative(),props=z.record(z.unknown());
function serverFor(actor){
 const server=new McpServer({name:'3ditorblox',version:'0.5.0'});
 function tool(name,description,schema,run){
   server.registerTool(name,{description,inputSchema:schema},async args=>{
     try{const data=await run(args);return {content:[{type:'text',text:JSON.stringify(data)}]};}
     catch(e){return {isError:true,content:[{type:'text',text:JSON.stringify({code:e instanceof HttpError?e.code:'INTERNAL_ERROR',message:e instanceof HttpError?e.message:'Unexpected server error'})}]};}
   });
 }
 const add=(name,description,schema)=>tool(name,description,schema,args=>dispatch(name,args,actor));
 add('capabilities','List supported classes, properties, limits and coordinates.',{});
 tool('material_catalog','Read material presets, PBR parameter ranges, environment and particle settings. Studio visual extensions are rendered in TRblox, not native Roblox export.',{},async()=>({presets:MATERIAL_LIBRARY,partProperties:PART_EXT,environment:ENV_EXT,emitter:EMITTER_EXT}));
 tool('build_guide','Read player dimensions, collision size, studs, recommended doors/rooms/roads and playtest guidance before designing maps.',{},async()=>BUILD_GUIDE);
 tool('apply_material','Apply a PBR material preset to up to 500 existing parts, with optional supported property overrides. Native material and color export; PBR overrides are TRblox only.',{projectId:id,expectedRevision:rev,instanceIds:z.array(id).min(1).max(500),preset:z.enum(Object.keys(MATERIAL_LIBRARY)),overrides:props.optional()},({projectId,expectedRevision,instanceIds,preset,overrides})=>{if(overrides&&Object.keys(overrides).some(k=>!Object.hasOwn(PART_EXT,k)&&!['Color','Material','Transparency','Reflectance'].includes(k)))fail(400,'Only material properties may be overridden');return dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[...new Set(instanceIds)].map(id=>({type:'update',id,properties:{...MATERIAL_LIBRARY[preset],...overrides}}))},actor);});
 tool('search_materials','Search live Poly Haven CC0 texture catalog by keywords. Use returned asset ID with apply_texture.',{query:z.string().max(120).optional(),offset:z.number().int().min(0).max(10000).optional()},async({query,offset})=>{try{return await searchMaterials(query,offset,24);}catch{fail(502,'Poly Haven catalog unavailable');}});
 tool('apply_texture','Apply real Poly Haven maps to existing parts. Uses source asset ID, not arbitrary URLs. Browser PBR maps; use update_instance with RobloxColorMap, RobloxNormalMap, RobloxRoughnessMap, RobloxMetalnessMap and RobloxStudsPerTile to bind already uploaded Roblox image IDs. Preserves native Material unless specified.',{projectId:id,expectedRevision:rev,instanceIds:z.array(id).min(1).max(500),assetId:z.string().regex(/^[a-z0-9][a-z0-9_-]{0,79}$/),resolution:z.enum(['1k','2k']).default('1k'),tiling:z.number().min(.25).max(16).default(1),material:z.string().optional()},async({projectId,expectedRevision,instanceIds,assetId,resolution,tiling,material})=>{let manifest;try{manifest=await materialManifest(assetId,resolution);}catch{fail(400,'Poly Haven asset unavailable or has no supported maps');}const properties={...extDefaults(PART_EXT),PBREnabled:true,PBRAsset:assetId,PBRResolution:resolution,PBRScale:tiling,PBRRoughness:manifest.maps.roughness?1:.65,PBRMetalness:manifest.maps.metalness?1:0,Color:[1,1,1],...(material?{Material:material}:{})};return dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[...new Set(instanceIds)].map(id=>({type:'update',id,properties}))},actor);});
 tool('reset_material','Remove PBR and external texture references from existing parts without deleting objects. Optionally also reset native material/color/transparency.',{projectId:id,expectedRevision:rev,instanceIds:z.array(id).min(1).max(500),resetNative:z.boolean().default(false)},({projectId,expectedRevision,instanceIds,resetNative})=>dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[...new Set(instanceIds)].map(id=>({type:'update',id,properties:{...extDefaults(PART_EXT),...(resetNative?{Material:'Plastic',Color:[.64,.64,.64],Transparency:0,Reflectance:0}:{})}}))},actor));
 tool('animation_catalog','Read timeline track channels and limits; create StudioActor/StudioSequence under Workspace. Keyframes use seconds, absolute property values, destination easing. Native autoplay opt-in supports anchored parts and lights only.',{},async()=>({channels:CHANNELS,easings:EASINGS,track:{target:'instance UUID or camera',channel:'channel name',keys:[{time:0,value:[0,0,0],ease:'Smooth'}]},limits:{duration:180,tracks:48,keys:1500,actors:16},logic:'Use create_script/update_script for Luau source; browser never runs arbitrary scripts.'}));
 tool('set_timeline','Create or update a sequence atomically. Tracks are validated; use scene UUIDs, no arbitrary code. NativeEnabled is opt-in; camera/actor/VFX tracks preview-only.',{projectId:id,expectedRevision:rev,sequenceId:id.optional(),name:z.string().min(1).max(100).default('Cinematic'),duration:z.number().min(.1).max(180),loop:z.boolean().default(false),nativeEnabled:z.boolean().default(false),tracks:z.array(z.object({target:z.string().max(36),channel:z.enum(Object.keys(CHANNELS)),keys:z.array(z.object({time:z.number(),value:z.union([z.number(),z.array(z.number()).length(3)]),ease:z.enum(EASINGS).optional()})).min(1).max(120)})).max(48)},async({projectId,expectedRevision,sequenceId,name,duration,loop,nativeEnabled,tracks})=>{const p=await dispatch('get_project',{projectId},actor),ws=p.scene.instances.find(n=>n.service&&n.className==='Workspace');if(sequenceId&&!p.scene.instances.some(n=>n.id===sequenceId&&n.className==='StudioSequence'))fail(400,'Not a StudioSequence');return dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[{type:sequenceId?'update':'create',...(sequenceId?{id:sequenceId}:{className:'StudioSequence',parentId:ws.id}),name,properties:{Duration:duration,Loop:loop,NativeEnabled:nativeEnabled,Tracks:tracks}}]},actor);});
 tool('expand_map','Add up to 100 anchored ground chunks without deleting existing objects. Origin is center of first tile at ground surface; X/Z grid, studs. Inspect existing bounds first; avoid overlap.',{projectId:id,expectedRevision:rev,origin:z.array(z.number()).length(3),columns:z.number().int().min(1).max(100),rows:z.number().int().min(1).max(100),tileSize:z.number().min(8).max(512),material:z.string().default('Grass'),color:z.array(z.number().min(0).max(1)).length(3).default([.35,.53,.27])},async({projectId,expectedRevision,...args})=>{const p=await dispatch('get_project',{projectId},actor),ws=p.scene.instances.find(n=>n.service&&n.className==='Workspace');let operations;try{operations=mapTiles(args,ws.id);}catch(e){fail(400,e.message);}return dispatch('apply_scene_operations',{projectId,expectedRevision,operations},actor);});
 add('list_projects','List projects in the private studio workspace.',{});
 add('create_project','Create an empty scene with standard Roblox service roots.',{name:z.string().min(1).max(100)});
 add('get_project','Read complete scene including properties and revision.',{projectId:id});
 add('get_scene_tree','Read lightweight instance hierarchy.',{projectId:id});
 add('get_instance','Read a single instance.',{projectId:id,instanceId:id});
 const op=z.object({type:z.enum(['create','update','duplicate']),id:id.optional(),className:z.string().optional(),name:z.string().optional(),parentId:id.optional(),properties:props.optional()});
 add('apply_scene_operations','Atomically create, update, duplicate or reparent up to 500 instances. Use latest revision. Supply client UUIDs for cross-operation parent references. Deletion is human-only.',{projectId:id,expectedRevision:rev,operations:z.array(op).min(1).max(500)});
 tool('create_instance','Create a supported instance. Call capabilities for property schema.',{projectId:id,expectedRevision:rev,className:z.string(),parentId:id,name:z.string().optional(),properties:props.optional()},({projectId,expectedRevision,...op})=>dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[{type:'create',...op}]},actor));
 tool('update_instance','Update properties, name or parent.',{projectId:id,expectedRevision:rev,instanceId:id,name:z.string().optional(),parentId:id.optional(),properties:props.optional()},({projectId,expectedRevision,instanceId,...op})=>dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[{type:'update',id:instanceId,...op}]},actor));
 tool('create_script','Create a disabled Script/LocalScript or a ModuleScript with Luau source. No code is executed by this backend.',{projectId:id,expectedRevision:rev,parentId:id,className:z.enum(['Script','LocalScript','ModuleScript']),name:z.string(),source:z.string().max(100000)},({projectId,expectedRevision,source,...op})=>dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[{type:'create',...op,properties:{Source:source}}]},actor));
 tool('update_script','Update Luau source only; does not execute it.',{projectId:id,expectedRevision:rev,instanceId:id,source:z.string().max(100000)},async ({projectId,expectedRevision,instanceId,source})=>{const x=await dispatch('get_instance',{projectId,instanceId},actor);if(!['Script','LocalScript','ModuleScript'].includes(x.instance.className))fail(400,'Instance is not a script');return dispatch('apply_scene_operations',{projectId,expectedRevision,operations:[{type:'update',id:instanceId,properties:{Source:source}}]},actor);});
 add('native_export_report','Inspect native Roblox export translation, texture fallbacks and warnings. Read-only; does not publish or verify asset moderation.',{projectId:id});
 add('validate_project','Validate internal scene consistency; not a Roblox engine test.',{projectId:id});
 add('create_snapshot','Save an immutable project snapshot.',{projectId:id,expectedRevision:rev,label:z.string().max(100).optional()});
 add('list_versions','List project snapshots.',{projectId:id});
 tool('export_place','Validate export and report size. Download the RBXLX through authenticated studio API to avoid huge AI responses.',{projectId:id},async args=>{const x=await dispatch('export_place',args,actor);return {filename:x.filename,revision:x.revision,bytes:Buffer.byteLength(x.xml),downloadAction:'export_place on /api/studio'};});
 return server;
}
export default async function handler(req,res){
 let server,transport;
 try{
  if(cors(req,res,true))return;
  const actor=mcpActor(req);
  if(req.method!=='POST'){res.setHeader('Allow','POST, OPTIONS');fail(405,'Stateless MCP accepts POST only');}
  const body=await jsonBody(req);
  server=serverFor(actor);
  transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
  res.on('close',()=>{void transport.close().catch(()=>{});void server.close().catch(()=>{});});
  await server.connect(transport);
  await transport.handleRequest(req,res,body);
 }catch(e){errorResponse(res,e);}
}
