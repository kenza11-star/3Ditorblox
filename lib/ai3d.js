import {fail} from './http.js';
import {characterRecipe,defaults} from './character-recipe.js';
export function catalog(){return {mode:'free-local-mcp',configured:true,paidProviders:false,characterRecipe:defaults,styles:['stylized','block','robot'],clips:['Idle','Walk','Run','Jump'],workflow:'Use prepare_character_recipe and paste JSON into AI 3D, or use build_rig / extrude_polygon / apply_scene_operations for map geometry. Import externally created GLB locally. No image reconstruction model is included.',roblox:'Original GLB import separately; not certified R15.'};}
export function draft(a){try{return characterRecipe(a);}catch(e){fail(400,e.message);}}
export function disabled(){fail(410,'Paid generation providers have been removed. Use local character builder or existing MCP geometry tools.','PAID_PROVIDER_DISABLED');}
