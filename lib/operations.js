import {nativePull} from './native-sync.js';
import {randomUUID} from 'node:crypto';
import {db,getProject,changeProject,owner,editor} from './db.js';
import {fail,object,string,uuid,revision} from './http.js';
import {initialScene,applyOperations,exportRbxlx,capabilityInfo,validateScene,nativeReport} from './scene.js';
import {sceneModelCatalog} from './model-catalog.js';
import {auditScene} from './advanced.js';
import * as ai3d from './ai3d.js';
import {configuredIds,robloxPlace,publishPlace,robloxPrivateTarget} from './roblox.js';
import {prepareMapPackage,privateExportBlockers} from './map-package.js';
const projectMeta='id,name,revision,created_at,updated_at';
export async function dispatch(action,a,actor){
 object(a,'args');
 if(action==='capabilities')return {...capabilityInfo(),robloxConfigured:!!configuredIds(),role:actor.role,projectDelete:actor.kind==='human'&&actor.role==='owner',naturalWorld:true,mapPackage:true,privatePlace:true,nativeSync:{version:1,format:'rbxlx',direction:'cloud-to-native',runtimeRemote:false},ai3d:ai3d.catalog()};
 if(action==='generation_catalog')return ai3d.catalog();
 if(action==='prepare_character_recipe')return ai3d.draft(a);
 if(['prepare_3d_generation','get_generation_job','submit_3d_generation','cancel_generation_job','refine_3d_prompt'].includes(action))return ai3d.disabled();
 if(action==='list_projects')return db('studio_projects',{query:{select:projectMeta,order:'updated_at.desc',limit:'100'}});
 if(action==='import_map_package'){
   editor(actor);if(actor.kind!=='human')fail(403,'Human import required');const prepared=prepareMapPackage(a.package);
   const rows=await db('studio_projects',{method:'POST',body:{id:randomUUID(),name:prepared.name,scene:prepared.scene,revision:0}});if(!rows?.[0])fail(502,'Map save could not be verified');return rows[0];
 }
 if(action==='roblox_private_target'){owner(actor);return robloxPrivateTarget();}
 if(action==='create_project'){
   editor(actor);const rows=await db('studio_projects',{method:'POST',body:{id:randomUUID(),name:string(a.name,'project name',100),scene:initialScene(),revision:0}});return rows[0];
 }
 if(action==='roblox_place'){owner(actor);return robloxPlace();}
 if(action==='delete_project')owner(actor);
 const id=uuid(a.projectId,'project ID');
 const p=await getProject(id);
 if(action==='get_project')return p;
 if(action==='get_scene_tree')return {projectId:id,revision:p.revision,instances:p.scene.instances.map(({properties,...n})=>n)};
 if(action==='get_instance'){const n=p.scene.instances.find(n=>n.id===uuid(a.instanceId));if(!n)fail(404,'Instance not found');return {revision:p.revision,instance:n};}
 if(action==='list_scene_models'){const query=typeof a.query==='string'?a.query.slice(0,100):'';return {...sceneModelCatalog(p.scene,query),revision:p.revision};}
 if(action==='audit_scene'){return {...auditScene(p.scene),revision:p.revision};}
 if(action==='native_export_report'){validateScene(p.scene);return {...nativeReport(p.scene),revision:p.revision};}
 if(action==='native_sync_pull'){validateScene(p.scene);return nativePull(p,a.knownRevision,scene=>({xml:exportRbxlx(scene),compatibility:nativeReport(scene)}),fail);}
 if(action==='export_place')return {filename:p.name.replace(/[^a-z0-9_-]+/gi,'_')+'.rbxlx',revision:p.revision,xml:exportRbxlx(p.scene),compatibility:nativeReport(p.scene)};
 if(action==='validate_project'){validateScene(p.scene);return {valid:true,revision:p.revision,instanceCount:p.scene.instances.length,scope:'internal validation only; Roblox engine compatibility unverified'};}
 if(action==='list_versions')return db('studio_versions',{query:{project_id:'eq.'+id,select:'id,revision,label,created_at',order:'created_at.desc',limit:'100'}});
 editor(actor);
 if(action==='apply_scene_operations'){
   const expected=revision(a.expectedRevision);
   if(p.revision!==expected)fail(409,'Revision changed','REVISION_CONFLICT');
   if(actor.kind==='mcp'&&Array.isArray(a.operations)&&a.operations.some(x=>x?.type==='delete'))fail(403,'Deletion is available only through the authenticated frontend','HUMAN_REQUIRED');
   const {scene,created}=applyOperations(p.scene,a.operations);const next=await changeProject(p,{scene},expected);return {projectId:id,revision:next.revision,created,instanceCount:scene.instances.length};
 }
 if(action==='delete_project'){
   const expected=revision(a.expectedRevision);if(p.revision!==expected)fail(409,'Revision changed','REVISION_CONFLICT');if(a.confirm!=='DELETE '+id)fail(400,'Explicit project deletion confirmation required');
   const published=await db('studio_publish_history',{query:{project_id:'eq.'+id,select:'id',limit:'1'}});if(published?.length)fail(409,'Published project history must be retained; this project cannot be deleted');
   const rows=await db('studio_projects',{method:'DELETE',query:{id:'eq.'+id,revision:'eq.'+expected,select:'id'}});if(!rows?.length)fail(409,'Concurrent edit; reload project','REVISION_CONFLICT');return {id,deleted:true};
 }
 if(action==='rename_project'){const next=await changeProject(p,{name:string(a.name,'name',100)},revision(a.expectedRevision));return {id,revision:next.revision,name:next.name};}
 if(action==='create_snapshot'){
   const expected=revision(a.expectedRevision);if(p.revision!==expected)fail(409,'Revision changed','REVISION_CONFLICT');
   const rows=await db('studio_versions',{method:'POST',body:{project_id:id,revision:p.revision,label:string(a.label??'Snapshot','label',100),scene:p.scene,name:p.name}});const {scene,...meta}=rows[0];return meta;
 }
 if(action==='restore_snapshot'){
   owner(actor);if(a.confirm!=='RESTORE')fail(400,'Type RESTORE to confirm');const rows=await db('studio_versions',{query:{id:'eq.'+uuid(a.versionId),project_id:'eq.'+id,select:'*',limit:'1'}});if(!rows.length)fail(404,'Snapshot not found');
   validateScene(rows[0].scene);const next=await changeProject(p,{scene:rows[0].scene,name:rows[0].name},revision(a.expectedRevision));return {id,revision:next.revision};
 }
 if(action==='publish_private_place'){
   owner(actor);const expected=revision(a.expectedRevision);if(p.revision!==expected)fail(409,'Revision changed','REVISION_CONFLICT');
   const ids=configuredIds();if(!ids)fail(409,'Roblox place is not configured');if(a.confirm!=='PRIVATE '+ids.placeId+' REV '+expected)fail(400,'Explicit private target and revision confirmation required');
   const blockers=privateExportBlockers(p.scene);if(blockers.length)fail(409,'Resolve native compatibility before upload: '+blockers.join('; '),'NATIVE_BLOCKERS');
   await robloxPrivateTarget();
   const result=await publishPlace(p,'Published');
   try{await db('studio_publish_history',{method:'POST',body:{project_id:id,revision:expected,mode:'Published',place_id:ids.placeId,version_number:result.versionNumber,user_id:actor.id??null}});}catch{return {...result,auditWarning:'Roblox accepted private place upload but local history write failed. Do not retry automatically.'};}
   return result;
 }
 if(action==='publish_place'){
   owner(actor);const expected=revision(a.expectedRevision);if(p.revision!==expected)fail(409,'Revision changed','REVISION_CONFLICT');
   const ids=configuredIds();if(!ids)fail(409,'Roblox place is not configured');
   if(!['Saved','Published'].includes(a.mode))fail(400,'mode must be Saved or Published');
   if(a.confirm!==a.mode+' '+ids.placeId+' REV '+expected)fail(400,'Explicit target and revision confirmation required');
   // Publish the exact inspected snapshot; do not automatically retry.
   const result=await publishPlace(p,a.mode);
   try{await db('studio_publish_history',{method:'POST',body:{project_id:id,revision:expected,mode:a.mode,place_id:ids.placeId,version_number:result.versionNumber,user_id:actor.id??null}});}catch{return {...result,auditWarning:'Roblox accepted publish but local history write failed. Do not retry automatically.'};}
   return result;
 }
 fail(404,'Unknown operation','UNKNOWN_ACTION');
}
