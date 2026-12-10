import {oauthConfig,resourceMetadata} from '../lib/mcp-oauth.js';
import {send,errorResponse,fail} from '../lib/http.js';
export default function handler(req,res){try{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, Accept');if(req.method==='OPTIONS'){res.statusCode=204;res.end();return;}if(req.method!=='GET')fail(405,'GET required');const config=oauthConfig();if(!config)fail(404,'OAuth is disabled');send(res,200,resourceMetadata(config));}catch(e){errorResponse(res,e);}}
