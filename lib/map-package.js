import {defaults,validateScene,nativeReport} from './scene.js';
import {fail,object,string} from './http.js';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function prepareMapPackage(input){
 object(input,'map package');if(input.format!=='trblox-map'||input.version!==1)fail(400,'Unsupported map package version');
 const name=string(input.name,'map name',100).trim();object(input.scene,'scene');
 if(!Array.isArray(input.scene.instances)||input.scene.instances.length>3000)fail(400,'Maximum 3000 scene instances');
 // Reject unknown fields and normalize the scene, not the project/database metadata.
 const scene={instances:input.scene.instances.map(n=>{
 object(n,'instance');if(typeof n.service!=='boolean'||typeof n.id!=='string'||!UUID.test(n.id)||(!n.service&&(typeof n.parentId!=='string'||!UUID.test(n.parentId))))fail(400,'Invalid instance ID or service flag');
 object(n.properties,'properties');const properties=structuredClone(n.properties);
 return {id:n.id,name:n.name,className:n.className,parentId:n.parentId,service:n.service,properties};
 })};
 validateScene(scene);
 for(const n of scene.instances){if(n.service)continue;n.properties={...defaults(n.className),...n.properties};
 if(['Script','LocalScript'].includes(n.className))n.properties.Disabled=true;
 if(n.className==='StudioLogic')n.properties.Enabled=false;
 if(n.className==='StudioSequence')n.properties.NativeEnabled=false;}
 validateScene(scene);
 return {name,scene,report:nativeReport(scene)};
}
export function assertPrivateUniverse(universe,ids){
 if(!universe||universe.visibility!=='PRIVATE'||universe.path!=='universes/'+ids.universeId)fail(409,'Private experience could not be verified. No upload performed.','PRIVATE_REQUIRED');
}
export function privateExportBlockers(scene){
 const report=nativeReport(scene),c=report.counts,blockers=[];
 if(c.meshFallbacks)blockers.push(c.meshFallbacks+' custom meshes lack Roblox asset IDs');
 if(c.pbrFallbacks)blockers.push(c.pbrFallbacks+' parts lack native PBR texture IDs');
 if(c.actors)blockers.push(c.actors+' preview-only actors require native Roblox characters');
 if(c.previewTracks)blockers.push(c.previewTracks+' preview-only animation tracks');
 if(!scene.instances.some(n=>n.className==='SpawnLocation'))blockers.push('No SpawnLocation');
 return blockers;
}
