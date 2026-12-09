// Compile only whitelisted event/action pairs into a fixed server runtime.
import {BASE_CLASSES} from './advanced.js';
export function compileLogic(scene,{item,prop,bool}){
 const map=new Map(scene.instances.map(n=>[n.id,n])),server=scene.instances.find(n=>n.service&&n.className==='ServerScriptService');if(!server)return null;
 const rules=scene.instances.filter(n=>n.className==='StudioLogic'&&n.properties.Enabled===true).filter(n=>{const p=n.properties,t=map.get(p.Trigger),a=map.get(p.Target);return (p.Event==='Start'||(t&&BASE_CLASSES.includes(t.className)))&&(['SetAttribute','AddAttribute'].includes(p.Action)||a);});if(!rules.length)return null;
 const refs=[];const getRef=id=>{if(!map.has(id))return 'nil';const name='Ref'+refs.length;refs.push({id,name});return '"'+name+'"';};
 const rows=rules.map(n=>{const p=n.properties;return '{event="'+p.Event+'",trigger='+getRef(p.Trigger)+',action="'+p.Action+'",target='+getRef(p.Target)+',attribute="'+p.Attribute+'",amount='+p.Amount+',cooldown='+p.Cooldown+'}';});
 const source='local rules={'+rows.join(',')+'}\n'+`
local Players=game:GetService("Players")
local function resolve(name)
 if not name then return nil end
 local ref=script:FindFirstChild(name)
 return ref and ref.Value
end
local function run(rule,player)
 local target=resolve(rule.target)
 if rule.action=="ToggleDoor" and target and target:IsA("BasePart") then
  target.CanCollide=not target.CanCollide
  target.Transparency=target.CanCollide and 0 or 0.65
 elseif rule.action=="Checkpoint" and player and target and target:IsA("SpawnLocation") then
  player.RespawnLocation=target
 elseif rule.action=="SetAttribute" or rule.action=="AddAttribute" then
  local obj=player or target
  if obj then
   local previous=obj:GetAttribute(rule.attribute)
   obj:SetAttribute(rule.attribute,rule.action=="AddAttribute" and (typeof(previous)=="number" and previous or 0)+rule.amount or rule.amount)
  end
 elseif rule.action=="PlaySound" and target and target:IsA("Sound") then target:Play()
 elseif rule.action=="PlayAnimation" and target and target:IsA("Animation") then
  local controller=target.Parent
  local animator=controller and controller:FindFirstChildOfClass("Animator")
  if animator then
   local ok,track=pcall(function() return animator:LoadAnimation(target) end)
   if ok then track:Play(0.15) end
  end
 end
end
for _,rule in ipairs(rules) do
 if rule.event=="Start" then run(rule,nil)
 else
  local trigger=resolve(rule.trigger)
  if trigger and trigger:IsA("BasePart") then
   local seen=setmetatable({},{__mode="k"})
   trigger.Touched:Connect(function(hit)
    local character=hit:FindFirstAncestorOfClass("Model")
    local player=character and Players:GetPlayerFromCharacter(character)
    if not player then return end
    local now=os.clock()
    if seen[player] and now-seen[player]<rule.cooldown then return end
    seen[player]=now
    run(rule,player)
   end)
  end
 end
end
`;
 const children=refs.map((r,i)=>item('ObjectValue','logic:ref:'+i+':'+r.id,r.name,prop('Ref','Value','RBX'+r.id.replaceAll('-','')))).join('');
 return {parent:server.id,xml:item('Script','native-logic:'+server.id,'TRblox Visual Logic',bool('Disabled',false)+prop('ProtectedString','Source',source.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')),children)};
}
