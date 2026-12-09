import {randomUUID} from 'node:crypto';
import {fail,object,string,uuid,isObject} from './http.js';
import {PART_EXT,EXT_CLASSES,extDefaults,validateExt,BUILD_GUIDE} from './visual-contract.js';
import {validateSequences} from './timeline.js';
import {ADVANCED,AUDIO_FIELDS,advancedDefaults,advancedParent,validateAdvanced,validateAdvancedScene} from './advanced.js';
import {nativePlan,nativeReport} from './native-export.js';
export {nativeReport} from './native-export.js';

export const SERVICES=['Workspace','Lighting','ReplicatedStorage','ServerStorage','ServerScriptService','StarterGui','StarterPack','StarterPlayer','SoundService'];
const materials={Plastic:256,SmoothPlastic:272,Neon:288,Wood:512,WoodPlanks:528,Marble:784,Slate:800,Concrete:816,Granite:832,Brick:848,Pebble:864,Cobblestone:880,Rock:896,Sandstone:912,Basalt:788,Metal:1088,DiamondPlate:1056,CorrodedMetal:1040,Foil:1072,Grass:1280,Sand:1296,Fabric:1312,Snow:1328,Mud:1344,Ground:1360,Glass:1568,Ice:1536};
const shapes={Ball:0,Block:1,Cylinder:2};
const num=(min,max)=>v=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail(400,'Numeric property out of range');return v;};
const bool=v=>{if(typeof v!=='boolean')fail(400,'Expected boolean property');return v;};
const vec=(min,max,n=3)=>v=>{if(!Array.isArray(v)||v.length!==n)fail(400,'Invalid vector');return v.map(num(min,max));};
const text=(max=1000)=>v=>{if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(v))fail(400,'Invalid text property');return v;};
const asset=v=>{if(typeof v!=='string'||!/^rbxassetid:\/\/[1-9][0-9]{0,19}$/.test(v))fail(400,'Use rbxassetid:// followed by numeric asset ID');return v;};
const enumeration=map=>v=>{if(typeof v!=='string'||!Object.hasOwn(map,v))fail(400,'Unsupported enum value');return v;};
const spec=(type,validate,xmlName)=>({type,validate,xmlName});
const part={Position:spec('position',vec(-100000,100000)),Orientation:spec('rotation',vec(-36000,36000)),Size:spec('Vector3',vec(.05,2048),'size'),Color:spec('color',vec(0,1),'Color3uint8'),Material:spec('token',enumeration(materials)),Anchored:spec('bool',bool),CanCollide:spec('bool',bool),Transparency:spec('float',num(0,1)),Reflectance:spec('float',num(0,1)),CastShadow:spec('bool',bool)};
const source={Source:spec('ProtectedString',text(100000))};
const light={Color:spec('Color3',vec(0,1)),Brightness:spec('float',num(0,100)),Range:spec('float',num(0,60)),Enabled:spec('bool',bool),Shadows:spec('bool',bool)};
export const schemas={
  Folder:{},Model:{},Part:{...part,Shape:spec('token',enumeration(shapes))},WedgePart:part,SpawnLocation:{...part,Neutral:spec('bool',bool),Duration:spec('int',v=>{num(0,300)(v);if(!Number.isInteger(v))fail(400,'Duration must be integer');return v;})},
  Script:{...source,Disabled:spec('bool',bool)},LocalScript:{...source,Disabled:spec('bool',bool)},ModuleScript:source,
  Attachment:{Position:spec('Vector3',vec(-10000,10000)),Orientation:spec('Vector3',vec(-36000,36000))},
  PointLight:light,SpotLight:{...light,Angle:spec('float',num(0,180))},SurfaceLight:{...light,Angle:spec('float',num(0,180))},
  Sound:{SoundId:spec('Content',asset),Volume:spec('float',num(0,10)),Looped:spec('bool',bool),PlaybackSpeed:spec('float',num(.05,20))},
  Decal:{Texture:spec('Content',asset),Transparency:spec('float',num(0,1))},
  SpecialMesh:{MeshId:spec('Content',asset),TextureId:spec('Content',asset),Scale:spec('Vector3',vec(.001,2048)),Offset:spec('Vector3',vec(-2048,2048)),MeshType:spec('token',enumeration({FileMesh:5}))}
};
const advSchema=fields=>Object.fromEntries(Object.entries(fields).map(([k,d])=>[k,spec(d.type,v=>{try{return validateAdvanced(d,v);}catch(e){fail(400,k+': '+e.message);}})]));
for(const [cls,fields] of Object.entries(ADVANCED))schemas[cls]=advSchema(fields);
schemas.Sound={...schemas.Sound,...advSchema(AUDIO_FIELDS)};
const extensionSchema=fields=>Object.fromEntries(Object.entries(fields).map(([k,s])=>[k,spec('studioOnly',v=>{try{return validateExt(s,v);}catch(e){fail(400,k+': '+e.message);}})]));
for(const cls of ['Part','WedgePart','SpawnLocation'])schemas[cls]={...schemas[cls],...extensionSchema(PART_EXT)};
for(const [cls,fields] of Object.entries(EXT_CLASSES))schemas[cls]=extensionSchema(fields);
const basePart={Position:[0,2,0],Orientation:[0,0,0],Size:[4,1,2],Color:[.64,.64,.64],Material:'Plastic',Anchored:true,CanCollide:true,Transparency:0,Reflectance:0,CastShadow:true};
export function defaults(cls){
  if(Object.hasOwn(EXT_CLASSES,cls))return extDefaults(EXT_CLASSES[cls]);
  if(Object.hasOwn(ADVANCED,cls))return advancedDefaults(cls);
  if(['Part','WedgePart','SpawnLocation'].includes(cls))return {...structuredClone(basePart),...(cls==='Part'?{Shape:'Block'}:cls==='SpawnLocation'?{Neutral:true,Duration:0}:{})};
  if(['Script','LocalScript'].includes(cls))return {Source:'',Disabled:true};
  if(cls==='ModuleScript')return {Source:'return {}'};
  if(cls==='SpecialMesh')return {MeshType:'FileMesh',Scale:[1,1,1]};
  return {};
}
function name(v){return text(100)(string(v,'instance name',100));}
function props(cls,v){
  object(v,'properties');if(!Object.hasOwn(schemas,cls))fail(400,'Unsupported instance class: '+cls);
  const out={};
  for(const [k,x] of Object.entries(v)){if(!Object.hasOwn(schemas[cls],k))fail(400,'Unsupported '+cls+' property: '+k);out[k]=schemas[cls][k].validate(x);}
  return out;
}
export function initialScene(){return {instances:SERVICES.map(cls=>({id:randomUUID(),className:cls,name:cls,parentId:null,properties:{},service:true}))};}
function locate(scene,id){const n=scene.instances.find(i=>i.id===uuid(id,'instance ID'));if(!n)fail(404,'Instance not found');return n;}
function parent(scene,id){return locate(scene,id);}
function ensureParent(n,p){
  if(n.service)fail(400,'Services cannot be moved');
  const cls=n.className,pc=p.className;
  if(!advancedParent(cls,pc))fail(400,'Invalid '+cls+' parent');
  if(['StudioGeometry','StudioAsset','StudioCode','StudioBuildStage','StudioLogic','UICorner','UIStroke','Beam','Trail','Animation','Motor6D','Animator'].includes(pc))fail(400,'Unsupported child class');
  if(Object.hasOwn(EXT_CLASSES,pc))fail(400,'Studio visual nodes cannot contain children');
  if(['StudioSequence','StudioActor'].includes(cls)&&pc!=='Workspace')fail(400,'Cinematic nodes require Workspace');
  if(cls==='StudioEnvironment'&&pc!=='Lighting')fail(400,'StudioEnvironment requires Lighting');
  if(cls==='StudioEmitter'&&!['Part','WedgePart','SpawnLocation','Attachment'].includes(pc))fail(400,'StudioEmitter requires BasePart or Attachment');
  if(['Attachment','Decal','SpecialMesh'].includes(cls)&&!['Part','WedgePart','SpawnLocation'].includes(pc))fail(400,cls+' requires a supported BasePart parent');
  if(['PointLight','SpotLight','SurfaceLight'].includes(cls)&&!['Part','WedgePart','SpawnLocation','Attachment'].includes(pc))fail(400,'Light requires a BasePart or Attachment parent');
  if(['Script','LocalScript','ModuleScript','Folder','Model','Part','WedgePart','SpawnLocation','Sound'].includes(cls)&&['Script','LocalScript','ModuleScript','Sound','Decal','SpecialMesh','PointLight','SpotLight','SurfaceLight'].includes(pc))fail(400,'Unsupported parent class');
}
function checkCycle(scene,n,p){let c=p;while(c){if(c.id===n.id)fail(400,'Parent cycle is not allowed');c=c.parentId?locate(scene,c.parentId):null;}}
export function validateScene(scene){
  object(scene,'scene');if(!Array.isArray(scene.instances)||scene.instances.length>3000)fail(400,'Scene must contain at most 3000 instances');
  const map=new Map(),roots=new Set();
  for(const n of scene.instances){object(n,'instance');uuid(n.id);name(n.name);if(map.has(n.id))fail(400,'Duplicate instance ID');map.set(n.id,n);if(n.service){if(!SERVICES.includes(n.className)||n.name!==n.className||n.parentId!==null||roots.has(n.className)||!isObject(n.properties)||Object.keys(n.properties).length)fail(400,'Invalid service');roots.add(n.className);}else{props(n.className,n.properties);uuid(n.parentId,'parent ID');}}
  if(scene.instances.filter(n=>n.className==='StudioEnvironment').length>1)fail(400,'Only one StudioEnvironment per project');
  try{validateSequences(scene.instances);validateAdvancedScene(scene.instances);}catch(e){fail(400,e.message);}
  if(roots.size!==SERVICES.length)fail(400,'Required services missing');
  for(const n of scene.instances){if(n.service)continue;const p=map.get(n.parentId);if(!p)fail(400,'Missing parent');ensureParent(n,p);const seen=new Set([n.id]);let cur=p;while(cur){if(seen.has(cur.id))fail(400,'Parent cycle');seen.add(cur.id);if(seen.size>100)fail(400,'Hierarchy too deep');cur=cur.parentId===null?null:map.get(cur.parentId);}}
  if(Buffer.byteLength(JSON.stringify(scene))>2_500_000)fail(413,'Scene exceeds 2.5 MB');
  return scene;
}
export function applyOperations(original,operations){
  if(!Array.isArray(operations)||!operations.length||operations.length>500)fail(400,'Supply 1–500 scene operations');
  const scene=structuredClone(original),created=[];
  for(const op of operations){
    object(op,'operation');
    if(op.type==='create'){
      const cls=string(op.className,'className',50);if(!Object.hasOwn(schemas,cls))fail(400,'Unsupported class: '+cls);
      const p=parent(scene,op.parentId);const id=op.id===undefined?randomUUID():uuid(op.id);
      if(scene.instances.some(n=>n.id===id))fail(409,'Instance ID already exists');
      const n={id,className:cls,name:name(op.name??cls),parentId:p.id,properties:{...defaults(cls),...props(cls,op.properties??{})},service:false};ensureParent(n,p);scene.instances.push(n);created.push(id);
    }else if(op.type==='update'){
      const n=locate(scene,op.id);if(n.service)fail(400,'Service roots are read-only');if(op.name!==undefined)n.name=name(op.name);if(op.properties!==undefined)n.properties={...n.properties,...props(n.className,op.properties)};
      if(op.parentId!==undefined){const p=parent(scene,op.parentId);ensureParent(n,p);checkCycle(scene,n,p);n.parentId=p.id;}
    }else if(op.type==='delete'){
      const n=locate(scene,op.id);if(n.service)fail(400,'Cannot delete a service');if(op.confirm!==true)fail(400,'Deletion requires confirm=true');
      const ids=new Set([n.id]);let changed=true;while(changed){changed=false;for(const x of scene.instances)if(ids.has(x.parentId)&&!ids.has(x.id)){ids.add(x.id);changed=true;}}
      scene.instances=scene.instances.filter(x=>!ids.has(x.id));
    }else if(op.type==='duplicate'){
      const n=locate(scene,op.id);if(n.service)fail(400,'Cannot duplicate service');const p=op.parentId?parent(scene,op.parentId):parent(scene,n.parentId);ensureParent(n,p);
      const originalNodes=[...scene.instances],ids=new Map();const clone=(node,pid)=>{const id=randomUUID();ids.set(node.id,id);scene.instances.push({...structuredClone(node),id,parentId:pid});for(const c of originalNodes.filter(x=>x.parentId===node.id))clone(c,id);return id;};created.push(clone(n,p.id));
    }else fail(400,'Unsupported operation type');
    if(scene.instances.length>3000)fail(400,'Too many instances');
  }
  return {scene:validateScene(scene),created};
}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const tag=(type,n,value)=>'<'+type+' name="'+esc(n)+'">'+value+'</'+type+'>';
const xyz=v=>['X','Y','Z'].map((k,i)=>'<'+k+'>'+v[i]+'</'+k+'>').join('');
const rgb=v=>['R','G','B'].map((k,i)=>'<'+k+'>'+v[i]+'</'+k+'>').join('');
function matrix([x,y,z]){
  const [a,b,c]=[x,y,z].map(v=>v*Math.PI/180),[sx,sy,sz]=[a,b,c].map(Math.sin),[cx,cy,cz]=[a,b,c].map(Math.cos);
  // Roblox CFrame.fromOrientation uses Y-X-Z rotation order.
  return [cy*cz+sy*sx*sz,-cy*sz+sy*sx*cz,sy*cx,cx*sz,cx*cz,-sx,-sy*cz+cy*sx*sz,sy*sz+cy*sx*cz,cy*cx];
}
function serializeProperties(n,ids){
  let s=tag('string','Name',esc(n.name));if(n.service)return s;
  const p=n.properties;
  if(Object.hasOwn(p,'Position')&&schemas[n.className].Position.type==='position'){
    const m=matrix(p.Orientation??[0,0,0]);s+=tag('CoordinateFrame','CFrame',xyz(p.Position)+m.map((v,i)=>'<R'+Math.floor(i/3)+(i%3)+'>'+v+'</R'+Math.floor(i/3)+(i%3)+'>').join(''));
  }
  for(const [k,v] of Object.entries(p)){
    const {type,xmlName}=schemas[n.className][k],key=xmlName??k;
    if(type==='position'||type==='rotation'||type==='studioOnly')continue;
    let t=type,val=esc(v);
    if(type==='Vector3')val=xyz(v);
    else if(type==='Color3')val=rgb(v);
    else if(type==='color'){t='Color3uint8';const [r,g,b]=v.map(x=>Math.round(x*255));val=String((0xff000000|(r<<16)|(g<<8)|b)>>>0);}
    else if(type==='token')val=String(k==='Material'?materials[v]:k==='MeshType'?5:shapes[v]);
    else if(type==='Content'){if(!v)continue;val='<url>'+esc(v)+'</url>';}
    else if(type==='Ref'){val=v&&ids.has(v)?'RBX'+v.replaceAll('-',''):'null';}
    else if(type==='UDim2')val='<XS>'+v[0]+'</XS><XO>'+Math.round(v[1])+'</XO><YS>'+v[2]+'</YS><YO>'+Math.round(v[3])+'</YO>';
    else if(type==='UDim')val='<S>'+v[0]+'</S><O>'+Math.round(v[1])+'</O>';
    else if(type==='Vector2')val='<X>'+v[0]+'</X><Y>'+v[1]+'</Y>';
    else if(type==='CFramePosition'){t='CoordinateFrame';val=xyz(v)+[1,0,0,0,1,0,0,0,1].map((x,i)=>'<R'+Math.floor(i/3)+(i%3)+'>'+x+'</R'+Math.floor(i/3)+(i%3)+'>').join('');}
    else if(type==='NumberSequence')val='0 '+v+' 0 1 '+v+' 0 ';
    if(k==='Color'&&['Beam','Trail'].includes(n.className)){t='ColorSequence';val='0 '+v.join(' ')+' 0 1 '+v.join(' ')+' 0 ';}
    s+=tag(t,key,val);
  }
  return s;
}
export function exportRbxlx(scene){
  validateScene(scene);
  const byParent=new Map();for(const n of scene.instances){const a=byParent.get(n.parentId)||[];a.push(n);byParent.set(n.parentId,a);}
  const plan=nativePlan(scene,materials),ids=new Set(scene.instances.map(n=>n.id));
  const emit=n=>(Object.hasOwn(EXT_CLASSES,n.className)||['StudioGeometry','StudioAsset','StudioCode','StudioBuildStage','StudioLogic'].includes(n.className))?(plan.replacements.get(n.id)||''):'<Item class="'+esc(n.className)+'" referent="RBX'+n.id.replaceAll('-','')+'"><Properties>'+serializeProperties(n,ids)+(plan.extraProps.get(n.id)||'')+'</Properties>'+(byParent.get(n.id)||[]).map(emit).join('')+(plan.extraChildren.get(n.id)||'')+'</Item>';
  return '<?xml version="1.0" encoding="utf-8"?>\n<roblox version="4"><External>null</External><External>nil</External>'+(byParent.get(null)||[]).map(emit).join('')+plan.service+'</roblox>';
}
export function capabilityInfo(){return {services:SERVICES,classes:Object.fromEntries(Object.entries(schemas).map(([k,v])=>[k,Object.keys(v)])),limits:{instances:3000,operationsPerBatch:500,sceneBytes:2500000},visualExtensions:{part:PART_EXT,classes:EXT_CLASSES,export:'Native Lighting, BloomEffect and ParticleEmitter translation; MaterialVariant from supplied Roblox image IDs. Unmapped browser PBR falls back to base material. See native_export_report.',maxRenderedEmitters:8},advanced:{nativeGui:true,nativeBeamTrail:true,meshPreview:true,rig:'articulated Motor6D models, not official Humanoid rigs',logic:'opt-in generated native runtime',worldGenerator:true},timeline:{maxSequences:24,maxTracks:48,maxKeyframes:1500,maxDuration:180,maxActors:16,nativeAutoplay:'one opt-in sequence; anchored parts and lights only'},nativeExport:{report:true,assetIdsRequired:true,browserIsSimulation:true},buildGuide:BUILD_GUIDE,coordinates:'Roblox studs; Y up; Orientation degrees in Y-X-Z order; Color RGB 0..1',unsupported:['native voxel terrain','full physics/playtest','live Studio session','native MeshPart serialization','arbitrary mesh boolean','full Humanoid avatar rigging','arbitrary cloud Luau execution','RBXL import']};}
