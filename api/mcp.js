import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {z} from 'zod';
import {cors,jsonBody,errorResponse,fail,HttpError} from '../lib/http.js';
import {mcpActor} from '../lib/db.js';
import {dispatch} from '../lib/operations.js';
import {MATERIAL_LIBRARY,PART_EXT,ENV_EXT,EMITTER_EXT,BUILD_GUIDE} from '../lib/visual-contract.js';
const id=z.string().uuid(),rev=z.number().int().nonnegative(),props=z.record(z.unknown());
function serverFor(actor){
 const server=new McpServer({name:'3ditorblox',version:'0.2.0'});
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
