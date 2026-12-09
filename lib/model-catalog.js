// Only synced metadata and editable scene geometry. No access to browser-local files.
export function sceneModelCatalog(scene,query=''){
 const map=new Map(scene.instances.map(n=>[n.id,n])),q=query.trim().toLowerCase(),models=[];
 for(const n of scene.instances){if(!['StudioGeometry','StudioAsset'].includes(n.className))continue;const parent=map.get(n.parentId);if(!parent)continue;const p=n.properties||{},group=map.get(parent.parentId),name=parent.name,sourceName=p.SourceName||'',format=p.SourceFormat||'';
 if(q&&![name,n.name,sourceName,format,group?.name||''].some(x=>x.toLowerCase().includes(q)))continue;
 const editable=n.className==='StudioGeometry';
 models.push({name,modelId:parent.id,meshId:n.id,groupName:group?.name||'',sourceName,format,mode:editable?'editable_mesh':'local_full_model',position:parent.properties.Position,size:parent.properties.Size,orientation:parent.properties.Orientation,triangles:editable?(p.Indices?.length||0)/3:undefined,vertices:editable?(p.Vertices?.length||0)/3:undefined,animations:editable?undefined:p.AnimationNames||'',clip:editable?undefined:p.Clip||'',assetKey:editable?undefined:p.AssetKey,aiMeshEditable:editable,localFileRequired:!editable});
 }return {total:models.length,models:models.slice(0,200),truncated:models.length>200,note:'Editable meshes: inspect meshId with get_instance, then sculpt_mesh/edit_mesh_geometry. Full models: original files live in browser storage; AI can edit named parent transforms and choose listed clips, not read or reconstruct local binary geometry. No upload to AI provider.'};
}
