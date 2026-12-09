// Roblox-native visual translation; no generated scripts and no asset uploads.
import {createHash} from 'node:crypto';
import {nativeTrack} from './timeline.js';
import {nativeAnimation} from './native-animation.js';
import {compileLogic} from './native-logic.js';
import {PART_EXT,ENV_EXT,EMITTER_EXT,extDefaults} from './visual-contract.js';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const prop=(t,k,v)=>'<'+t+' name="'+esc(k)+'">'+v+'</'+t+'>';
const fl=(k,v)=>prop('float',k,v),bool=(k,v)=>prop('bool',k,v),str=(k,v)=>prop('string',k,esc(v));
const color=(k,v)=>prop('Color3',k,['R','G','B'].map((x,i)=>'<'+x+'>'+v[i]+'</'+x+'>').join(''));
const vector=(k,v,axes)=>prop('Vector'+axes.length,k,[...axes].map((x,i)=>'<'+x+'>'+v[i]+'</'+x+'>').join(''));
const content=(k,v)=>prop('Content',k,'<url>'+esc(v)+'</url>');
const digest=v=>createHash('sha256').update(v).digest('hex').slice(0,32);
const item=(cls,id,name,p,children='')=>'<Item class="'+cls+'" referent="RBX'+digest(id)+'"><Properties>'+str('Name',name)+p+'</Properties>'+children+'</Item>';
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const parts=new Set(['Part','WedgePart','SpawnLocation']);
const mapNames={RobloxColorMap:'ColorMap',RobloxNormalMap:'NormalMap',RobloxRoughnessMap:'RoughnessMap',RobloxMetalnessMap:'MetalnessMap'};
function nativeMaterial(p){const maps=Object.entries(mapNames).filter(([k])=>p[k]).map(([k,v])=>[v,p[k]]);if(!maps.length)return null;return {base:p.Material||'Plastic',studs:p.RobloxStudsPerTile??4,maps};}
const hasBrowserPBR=p=>p.PBREnabled===true;
export function nativeReport(scene){
 const counts={parts:0,nativeVariants:0,pbrFallbacks:0,environment:0,emitters:0,disabledScripts:0,sequences:0,actors:0,nativeTracks:0,previewTracks:0,gui:0,beamTrails:0,customGeometry:0,meshFallbacks:0,logicRules:0};const samples=[];const variants=new Set();let approximate=0;
 for(const n of scene.instances){const p=n.properties||{};if(parts.has(n.className)){counts.parts++;const native=nativeMaterial(p);if(p.PBREnabled&&native)variants.add(JSON.stringify(native));if(hasBrowserPBR(p)){if(!native){counts.pbrFallbacks++;if(samples.length<12)samples.push(n.name);}else approximate++;}}if(['ScreenGui','Frame','TextLabel','TextButton','ImageLabel','ImageButton','UICorner','UIStroke'].includes(n.className))counts.gui++;if(['Beam','Trail'].includes(n.className))counts.beamTrails++;if(n.className==='StudioLogic'&&p.Enabled)counts.logicRules++;if(['StudioGeometry','StudioAsset'].includes(n.className)){counts.customGeometry++;if(!p.RobloxMeshId)counts.meshFallbacks++;}if(n.className==='StudioEnvironment')counts.environment++;if(n.className==='StudioEmitter')counts.emitters++;if(['Script','LocalScript'].includes(n.className)&&p.Disabled!==false)counts.disabledScripts++;}
 const map=new Map(scene.instances.map(n=>[n.id,n]));for(const n of scene.instances){if(n.className==='StudioActor')counts.actors++;if(n.className==='StudioSequence'){counts.sequences++;for(const t of n.properties.Tracks||[]){if(n.properties.NativeEnabled&&nativeTrack(t,map.get(t.target)))counts.nativeTracks++;else counts.previewTracks++;}}}
 counts.nativeVariants=variants.size;
 const warnings=[];if(scene.instances.some(n=>n.className==='StudioAsset'))warnings.push('Local GLB assets retain original files in browser only; native export uses box proxy or supplied SpecialMesh ID, not skinning or animations. Export original GLB separately for Roblox Importer.');if(counts.meshFallbacks)warnings.push('Custom geometry without an approved Roblox mesh ID exports the parent Part as a box proxy.');if(counts.logicRules)warnings.push('Enabled visual logic rules compile to a fixed Luau server script; only supported actions, engine untested.');if(counts.gui)warnings.push('Native GUI instances export; browser UI preview is approximate and button behavior requires scripts.');if(counts.actors||counts.previewTracks)warnings.push('Cinematic actors, camera and unsupported or non-enabled tracks are browser preview only. Missing targets are skipped.');if(counts.nativeTracks)warnings.push('Opt-in native timeline generates a fixed Luau server script for anchored parts and lights; not engine-tested.');if(counts.pbrFallbacks)warnings.push(counts.pbrFallbacks+' parts have browser PBR without Roblox texture IDs; native base material will be used.');
 if(approximate)warnings.push('Roblox texture variants use supplied image asset IDs; custom WebGL scalar PBR controls do not transfer exactly.');
 if(counts.environment)warnings.push('Lighting, fog and bloom are translated; sky color, sun direction and exposure are approximations, not pixel-identical.');
 if(counts.emitters)warnings.push('ParticleEmitter conversion approximates effects; texture, shape and timing can look different.');
 if(counts.disabledScripts)warnings.push(counts.disabledScripts+' scripts are disabled and will remain disabled.');
 warnings.push('Asset access, moderation, actual Roblox load and engine compatibility have not been verified. Browser physics and local preview settings are not exported.');
 return {counts,warnings,pbrFallbackExamples:samples,engine:'Roblox native place format',verifiedInEngine:false};
}
export function nativePlan(scene,materials){
 const extraProps=new Map(),extraChildren=new Map(),replacements=new Map(),variants=new Map();
 const env=scene.instances.find(n=>n.className==='StudioEnvironment'),lighting=scene.instances.find(n=>n.service&&n.className==='Lighting');
 if(env&&lighting){const p={...extDefaults(ENV_EXT),...env.properties};const time=Math.round(p.RobloxClockTime*60)%1440,timeString=[Math.floor(time/60),time%60,0].map(x=>String(x).padStart(2,'0')).join(':');const ambient=p.SkyColor.map(x=>clamp(x*p.AmbientIntensity/4,0,1));extraProps.set(lighting.id,str('TimeOfDay',timeString)+fl('Brightness',p.SunIntensity)+color('Ambient',ambient.map(x=>x*.45))+color('OutdoorAmbient',ambient)+color('ColorShift_Top',p.SunColor.map(x=>clamp(x*.25,0,1)))+fl('ExposureCompensation',clamp(Math.log2(p.Exposure),-3,3))+bool('GlobalShadows',p.Shadows)+fl('EnvironmentDiffuseScale',p.Reflections?1:0)+fl('EnvironmentSpecularScale',p.Reflections?1:0)+color('FogColor',p.SkyColor)+fl('FogStart',0)+fl('FogEnd',p.FogDensity?clamp(1/p.FogDensity,20,100000):100000));replacements.set(env.id,item('BloomEffect',env.id+':bloom','TRblox Bloom',bool('Enabled',p.Bloom)+fl('Intensity',clamp(p.BloomStrength,0,1))+fl('Threshold',p.BloomThreshold)+fl('Size',24)));}
 for(const n of scene.instances){const p=n.properties||{};
 if(parts.has(n.className)&&p.PBREnabled){const v=nativeMaterial(p);if(v){const signature=JSON.stringify(v),name='TRblox_'+digest(signature).slice(0,20);if(!variants.has(signature))variants.set(signature,item('MaterialVariant','variant:'+signature,name,prop('token','BaseMaterial',materials[v.base])+fl('StudsPerTile',v.studs)+v.maps.map(([k,val])=>content(k,val)).join('')));extraProps.set(n.id,str('MaterialVariantSerialized',name));}}
 if(['StudioGeometry','StudioAsset'].includes(n.className)&&p.RobloxMeshId){replacements.set(n.id,item('SpecialMesh',n.id+':mesh',n.name,prop('token','MeshType',5)+content('MeshId',p.RobloxMeshId)+(p.RobloxTextureId?content('TextureId',p.RobloxTextureId):'')));}
 if(n.className==='StudioEmitter'){const q={...extDefaults(EMITTER_EXT),...p},down=['Rain','Snow'].includes(q.Effect),a=clamp(q.Spread*8,0,180),acc=[...q.Gravity];if(q.Effect==='Sparks')acc[1]-=6;const seq=(k,v)=>prop('NumberSequence',k,'0 '+v+' 0 1 '+v+' 0 ');let xml=bool('Enabled',q.Enabled)+fl('Rate',q.Rate)+prop('NumberRange','Lifetime',q.Lifetime+' '+q.Lifetime)+prop('NumberRange','Speed',q.Speed+' '+q.Speed)+seq('Size',q.ParticleSize)+seq('Transparency',1-q.Opacity)+prop('ColorSequence','Color','0 '+q.Color.join(' ')+' 0 1 '+q.Color.join(' ')+' 0 ')+vector('Acceleration',acc,'XYZ')+vector('SpreadAngle',[a,a],'XY')+fl('LightEmission',q.Additive?1:0)+prop('token','EmissionDirection',down?4:1);if(q.RobloxParticleTexture)xml+=content('Texture',q.RobloxParticleTexture);replacements.set(n.id,item('ParticleEmitter',n.id+':particle',n.name,xml));}
 }
 const service=variants.size?item('MaterialService','trblox-native-material-service','MaterialService','',[...variants.values()].join('')):'';
 const anim=nativeAnimation(scene,{item,prop,str,bool});if(anim)extraChildren.set(anim.parent,anim.xml);
 const logic=compileLogic(scene,{item,prop,bool});if(logic)extraChildren.set(logic.parent,(extraChildren.get(logic.parent)||'')+logic.xml);
 return {extraProps,extraChildren,replacements,service};
}
