// Resource-server authentication only. Token issuance, PKCE, client registration and consent belong to the configured IdP.
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {mcpActor} from './db.js';
import {bearer,fail,HttpError} from './http.js';
export const RESOURCE='https://3ditorblox.vercel.app/api/mcp';
export const METADATA_URL='https://3ditorblox.vercel.app/.well-known/oauth-protected-resource/api/mcp';
export const SCOPE='trblox:edit';
function httpsURL(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('HTTPS URL required');return u;}
export function oauthConfig(env=process.env){
 if(env.MCP_OAUTH_ENABLED!=='true')return null;
 const issuer=env.MCP_OAUTH_ISSUER?.trim(),jwks=env.MCP_OAUTH_JWKS_URL?.trim(),subject=env.MCP_OAUTH_OWNER_SUB?.trim();
 try{if(!issuer||!jwks||!subject||subject.length>255||httpsURL(issuer).origin!==httpsURL(jwks).origin)throw Error('Incomplete issuer configuration');return {issuer,jwks,subject};}
 catch{fail(503,'OAuth configuration incomplete','NOT_CONFIGURED');}
}
export function resourceMetadata(config){return {resource:RESOURCE,authorization_servers:[config.issuer],scopes_supported:[SCOPE],bearer_methods_supported:['header'],resource_name:'TRblox Studio'};}
export function challenge(error='invalid_token'){return 'Bearer resource_metadata="'+METADATA_URL+'", scope="'+SCOPE+'", error="'+error+'", error_description="TRblox owner authorization required"';}
const keySets=new Map();
function remoteKeys(url){if(!keySets.has(url)){keySets.clear();keySets.set(url,createRemoteJWKSet(new URL(url),{timeoutDuration:5000,cooldownDuration:30000,cacheMaxAge:600000}));}return keySets.get(url);}
export async function verifyOAuth(token,config,keys=remoteKeys(config.jwks)){
 if(typeof token!=='string'||token.length>16000)fail(401,'Invalid OAuth access token','UNAUTHENTICATED');
 let payload;
 try{({payload}=await jwtVerify(token,keys,{issuer:config.issuer,audience:RESOURCE,algorithms:['RS256','ES256'],requiredClaims:['iss','aud','sub','exp','iat'],clockTolerance:5}));}
 catch{fail(401,'Invalid OAuth access token','UNAUTHENTICATED');}
 if(payload.sub!==config.subject||payload.gty==='client-credentials'||payload.grant_type==='client_credentials')fail(403,'OAuth user is not authorized for this studio','FORBIDDEN');
 if(typeof payload.scope!=='string'||!payload.scope.split(/\s+/).includes(SCOPE))fail(403,'OAuth scope required','INSUFFICIENT_SCOPE');
 return {kind:'mcp',id:'oauth:'+payload.sub,role:'editor'};
}
export async function authenticateMcp(req){
 // Preserve the original static-token path, including conflict and configuration checks.
 try{return mcpActor(req);}catch(e){if(!(e instanceof HttpError)||e.status!==401)throw e;if(req.headers['x-api-key']!==undefined)throw e;}
 const config=oauthConfig();if(!config)fail(401,'Invalid access token','UNAUTHENTICATED');
 return verifyOAuth(bearer(req),config);
}
