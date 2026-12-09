import {cors,send,errorResponse,jsonBody,fail,object} from '../lib/http.js';
import {human} from '../lib/db.js';
import {dispatch} from '../lib/operations.js';
export default async function handler(req,res){
 try{
  if(cors(req,res))return;
  if(req.method==='GET')return send(res,200,{ok:true,service:'3Ditorblox',version:'3.1.0',status:'reachable'});
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST, OPTIONS');fail(405,'Method not allowed');}
  const actor=await human(req);
  const body=await jsonBody(req);
  if(typeof body.action!=='string')fail(400,'action is required');
  const data=await dispatch(body.action,object(body.args??{},'args'),actor);
  return send(res,200,{ok:true,data});
 }catch(e){return errorResponse(res,e);}
}
