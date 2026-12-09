import { timingSafeEqual } from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message, code = 'REQUEST_FAILED') { super(message); this.status = status; this.code = code; }
}
export const fail = (status, message, code) => { throw new HttpError(status, message, code); };
export function required(name) {
  const v = process.env[name]?.trim();
  if (!v) fail(503, 'Server configuration incomplete: ' + name, 'NOT_CONFIGURED');
  return v;
}
export function bearer(req) {
  const h = req.headers.authorization;
  if (typeof h !== 'string' || !/^Bearer [^\s]+$/i.test(h)) fail(401, 'Bearer authentication required', 'UNAUTHENTICATED');
  return h.slice(7);
}
export function tokenMatches(a,b) {
  const x=Buffer.from(a), y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
export function send(res,status,data) {
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(JSON.stringify(data));
}
export function errorResponse(res,e) {
  if(res.headersSent) { if(!res.writableEnded) res.end(); return; }
  if(e instanceof HttpError) return send(res,e.status,{ok:false,error:{code:e.code,message:e.message}});
  console.error('Unexpected server error',e?.name);
  return send(res,500,{ok:false,error:{code:'INTERNAL_ERROR',message:'Unexpected server error'}});
}
export function cors(req,res,mcp=false) {
  const origin=req.headers.origin;
  const allowed=(process.env[mcp?'MCP_ALLOWED_ORIGINS':'STUDIO_ALLOWED_ORIGINS']||'').split(',').map(x=>x.trim()).filter(Boolean);
  res.setHeader('Vary','Origin');
  res.setHeader('Cache-Control','no-store');
  if(origin) {
    if(typeof origin!=='string'||(allowed.length ? !allowed.includes(origin) : mcp)) fail(403,'Origin not allowed','ORIGIN_DENIED');
    res.setHeader('Access-Control-Allow-Origin',allowed.length?origin:'*');
  }
  res.setHeader('Access-Control-Allow-Methods',mcp?'POST, OPTIONS':'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id'+(mcp?', X-API-Key':''));
  res.setHeader('Access-Control-Max-Age','600');
  if(req.method==='OPTIONS'){res.statusCode=204;res.end();return true;}
  return false;
}
export async function jsonBody(req,max=3_000_000) {
  let raw=req.body;
  if(raw===undefined) {
    const chunks=[];let n=0;
    for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>max)fail(413,'Request too large');chunks.push(b);}
    raw=Buffer.concat(chunks).toString('utf8');
  }
  if(Buffer.isBuffer(raw))raw=raw.toString('utf8');
  try {
    if(typeof raw==='string'){if(Buffer.byteLength(raw)>max)fail(413,'Request too large');raw=JSON.parse(raw);}
    else if(Buffer.byteLength(JSON.stringify(raw)||'')>max)fail(413,'Request too large');
  } catch(e){if(e instanceof HttpError)throw e;fail(400,'Invalid JSON');}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))fail(400,'Expected a JSON object');
  return raw;
}
export const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function object(v,label='value'){if(!isObject(v))fail(400,label+' must be an object');return v;}
export function string(v,label,max=200){if(typeof v!=='string'||!v.trim()||v.length>max)fail(400,'Invalid '+label);return v;}
export function uuid(v,label='ID'){if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail(400,'Invalid '+label);return v.toLowerCase();}
export function revision(v){if(!Number.isSafeInteger(v)||v<0)fail(400,'expectedRevision must be a non-negative integer');return v;}
