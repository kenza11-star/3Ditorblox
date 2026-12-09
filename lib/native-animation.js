// Fixed Luau generator: numeric keyframes + whitelisted property names, ObjectValue refs.
import {nativeTrack} from './timeline.js';
export function nativeAnimation(scene,{item,prop,str,bool}){
 const seq=scene.instances.find(n=>n.className==='StudioSequence'&&n.properties.NativeEnabled===true),server=scene.instances.find(n=>n.service&&n.className==='ServerScriptService');if(!seq||!server)return null;
 const map=new Map(scene.instances.map(n=>[n.id,n])),p=seq.properties,tracks=(p.Tracks||[]).filter(t=>nativeTrack(t,map.get(t.target)));if(!tracks.length)return null;
 const luaValue=(channel,v)=>Array.isArray(v)?(channel==='Color'?'Color3.new(':'Vector3.new(')+v.join(',')+')':String(v);
 const code=tracks.map((t,i)=>'{ref="T'+i+'",channel="'+t.channel+'",keys={'+t.keys.map(k=>'{t='+k.time+',v='+luaValue(t.channel,k.value)+',e="'+(k.ease||'Linear')+'"}').join(',')+'}}').join(',\n');
 const source=`-- Generated TRblox timeline. No user-supplied code.
local tracks = {${code}}
local duration = ${p.Duration}
local loop = ${p.Loop===true}
local function ease(e,u)
 if e=="Step" then return u>=1 and 1 or 0 end
 if e=="Smooth" then return u*u*(3-2*u) end
 if e=="EaseIn" then return u*u end
 if e=="EaseOut" then return 1-(1-u)*(1-u) end
 if e=="EaseInOut" then if u<0.5 then return 2*u*u else return 1-2*(1-u)*(1-u) end end
 return u
end
local function sample(keys,t)
 if t<=keys[1].t then return keys[1].v end
 if t>=keys[#keys].t then return keys[#keys].v end
 for i=2,#keys do
  local b=keys[i]
  if t<=b.t then
   local a=keys[i-1]
   local u=ease(b.e,(t-a.t)/(b.t-a.t))
   if typeof(a.v)=="number" then return a.v+(b.v-a.v)*u end
   return a.v:Lerp(b.v,u)
  end
 end
end
local start=os.clock()
repeat
 local elapsed=os.clock()-start
 local t=loop and elapsed%duration or math.min(elapsed,duration)
 for _,track in ipairs(tracks) do
  local ref=script:FindFirstChild(track.ref)
  local target=ref and ref.Value
  if target and target.Parent then
   target[track.channel]=sample(track.keys,t)
  end
 end
 if not loop and elapsed>=duration then break end
 task.wait(1/30)
until not script.Parent
`;
 const children=tracks.map((t,i)=>item('ObjectValue',seq.id+':ref:'+i,'T'+i,prop('Ref','Value','RBX'+t.target.replaceAll('-','')))).join('');
 return {parent:server.id,xml:item('Script',seq.id+':native-runtime','TRblox Timeline',bool('Disabled',false)+prop('ProtectedString','Source',source.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')),children)};
}
