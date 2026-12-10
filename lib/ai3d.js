import {fail} from './http.js';
import {characterRecipe,defaults} from './character-recipe.js';
export function catalog(){return {mode:'free-local-mcp',configured:true,paidProviders:false,characterRecipe:defaults,styles:['stylized','block','robot'],clips:['Idle','Walk','Run','Jump'],workflow:'Use create_playable_character to persist a procedural 3D actor directly. Use set_player_view for next Play camera. prepare_character_recipe remains for local GLB export. Use build_rig / extrude_polygon / apply_scene_operations for map geometry. Import externally created GLB locally. No image reconstruction model is included.',roblox:'Original GLB import separately; not certified R15.'};}
export function draft(a){try{return characterRecipe(a);}catch(e){fail(400,e.message);}}
export function disabled(){fail(410,'Paid generation providers have been removed. Use local character builder or existing MCP geometry tools.','PAID_PROVIDER_DISABLED');}
