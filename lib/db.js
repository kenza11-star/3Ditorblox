import { bearer, fail, required, tokenMatches, uuid } from './http.js';

function base(){ const u=new URL(required('SUPABASE_URL')); if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)fail(503,'Invalid Supabase URL'); return u.origin; }
function headers(key){return {apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{})};}
async function call(path,options={},key=required('SUPABASE_SERVICE_ROLE_KEY')){
  let r;
  try{r=await fetch(base()+path,{...options,headers:{...headers(key),...options.headers},signal:AbortSignal.timeout(12000),redirect:'error'});}
  catch{fail(502,'Supabase request failed','DATABASE_UNAVAILABLE');}
  if(!r.ok){if(r.status===401||r.status===403)fail(502,'Supabase denied the server request','DATABASE_DENIED');if(r.status===409)fail(409,'Database conflict','CONFLICT');fail(502,'Supabase request failed ('+r.status+')','DATABASE_ERROR');}
  if(r.status===204)return null;
  const t=await r.text();return t?JSON.parse(t):null;
}
export async function db(table,{method='GET',query={},body,prefer='return=representation'}={}){
  const q=new URLSearchParams(query);
  return call('/rest/v1/'+table+'?'+q,{method,headers:{'Content-Type':'application/json',Prefer:prefer},...(body===undefined?{}:{body:JSON.stringify(body)})});
}
function authenticate(req,name,otherName,{allowApiKey=false}={}){
  const secret=required(name);
  // Only MCP accepts fixed API-key headers; the human studio remains Bearer-only.
  const header=allowApiKey?req.headers['x-api-key']:undefined;
  let token;
  if(header!==undefined){
    if(typeof header!=='string'||!/^\S+$/.test(header)||header.includes(','))fail(401,'Invalid MCP API key header','UNAUTHENTICATED');
    token=header;
    if(req.headers.authorization!==undefined&&!tokenMatches(bearer(req),token))fail(401,'Conflicting authentication headers','UNAUTHENTICATED');
  }else token=bearer(req);
  if(secret.length<32)fail(503,name+' must contain at least 32 characters','NOT_CONFIGURED');
  const other=process.env[otherName]?.trim();
  if(other&&tokenMatches(secret,other))fail(503,'Studio and MCP tokens must be different','NOT_CONFIGURED');
  if(!tokenMatches(token,secret))fail(401,'Invalid access token','UNAUTHENTICATED');
}
export function human(req){
  authenticate(req,'STUDIO_AUTH_TOKEN','MCP_AUTH_TOKEN');
  return {kind:'human',id:null,role:'owner'};
}
export function mcpActor(req){
  authenticate(req,'MCP_AUTH_TOKEN','STUDIO_AUTH_TOKEN',{allowApiKey:true});
  return {kind:'mcp',id:'mcp',role:'editor'};
}
export function owner(actor){if(actor.kind!=='human'||actor.role!=='owner')fail(403,'Human owner authorization required','FORBIDDEN');}
export function editor(actor){if(!['owner','editor'].includes(actor.role))fail(403,'Editor authorization required','FORBIDDEN');}
export async function getProject(id){
  const rows=await db('studio_projects',{query:{id:'eq.'+uuid(id,'project ID'),select:'*',limit:'1'}});
  if(!rows?.length)fail(404,'Project not found','NOT_FOUND');
  return rows[0];
}
export async function changeProject(project,patch,expected){
  if(project.revision!==expected)fail(409,'Revision changed; reload project before editing','REVISION_CONFLICT');
  const rows=await db('studio_projects',{method:'PATCH',query:{id:'eq.'+project.id,revision:'eq.'+expected},body:{...patch,revision:expected+1,updated_at:new Date().toISOString()}});
  if(!rows?.length)fail(409,'Concurrent edit; reload project','REVISION_CONFLICT');
  return rows[0];
}
