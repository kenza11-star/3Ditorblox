import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import handler from '../api/mcp.js';
test('MCP initialize and tools/list with stateless HTTP',async()=>{
 process.env.MCP_AUTH_TOKEN='b'.repeat(64);
 const server=createServer(handler);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const headers={authorization:'Bearer '+process.env.MCP_AUTH_TOKEN,'content-type':'application/json',accept:'application/json, text/event-stream'};
 try{
  const req=(method,params,id=1)=>fetch(url,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
  const r=await req('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'test',version:'1'}});assert.equal(r.status,200);assert.ok((await r.json()).result.serverInfo);
  const t=await req('tools/list',{});assert.equal(t.status,200);const result=await t.json();assert.ok(result.result.tools.some(x=>x.name==='create_instance'));for(const name of ['material_catalog','build_guide','apply_material','search_materials','search_polyhaven','apply_hdri','place_polyhaven_model','apply_texture','reset_material','native_export_report','native_sync_status','animation_catalog','set_timeline','expand_map','advanced_catalog','audit_scene','generate_world','environment_catalog','create_environment_asset','generate_environment','box_boolean','extrude_polygon','build_rig','generation_catalog','prepare_character_recipe','create_playable_character','character_controls_catalog','set_character_controls','avatar_playtest_catalog','set_avatar_profile','set_player_view','audit_world_geometry','mesh_catalog','create_mesh_primitive','insert_mesh_asset','edit_mesh_geometry','apply_build_stage','clay_catalog','create_clay_base','create_mannequin','sculpt_mesh','list_scene_models','inspect_topology','edit_topology','apply_mesh_modifiers','humanoid_rig_recipe','audit_mesh','mesh_workflow','code_studio_catalog','list_code_scripts','create_code_script','update_code_script'])assert.ok(result.result.tools.some(x=>x.name===name));assert.ok(!result.result.tools.some(x=>x.name==='publish_place'));
  const apiKeyHeaders={'x-api-key':process.env.MCP_AUTH_TOKEN,'content-type':'application/json',accept:'application/json, text/event-stream'};
  for(const [method,params] of [['initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'header-test',version:'1'}}],['tools/list',{}]]){const a=await fetch(url,{method:'POST',headers:apiKeyHeaders,body:JSON.stringify({jsonrpc:'2.0',id:2,method,params})});assert.equal(a.status,200);assert.ok((await a.json()).result);}
  const wrong=await fetch(url,{method:'POST',headers:{...apiKeyHeaders,'x-api-key':'wrong'},body:'{}'});assert.equal(wrong.status,401);
  const bad=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(bad.status,401);
 }finally{await new Promise(resolve=>server.close(resolve));delete process.env.MCP_AUTH_TOKEN;}
});
