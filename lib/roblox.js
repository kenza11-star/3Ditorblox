import {fail,required} from './http.js';
import {exportRbxlx} from './scene.js';
export function configuredIds(){
 const u=process.env.ROBLOX_UNIVERSE_ID?.trim(),p=process.env.ROBLOX_PLACE_ID?.trim();
 if(!u||!p)return null;
 if(!/^[1-9]\d{0,19}$/.test(u)||!/^[1-9]\d{0,19}$/.test(p))fail(503,'Invalid Roblox IDs');
 return {universeId:u,placeId:p};
}
async function cloud(path,options={}){
 const key=required('ROBLOX_API_KEY');let res;
 try{res=await fetch('https://apis.roblox.com'+path,{...options,headers:{'x-api-key':key,...options.headers},redirect:'error',signal:AbortSignal.timeout(20000)});}
 catch{fail(502,'Roblox request failed; check Creator Dashboard before retrying a publish','ROBLOX_UNAVAILABLE');}
 if(!res.ok)fail(res.status===429?429:502,'Roblox rejected request ('+res.status+'); verify IDs, permissions and file format','ROBLOX_REJECTED');
 return res.json();
}
export async function robloxPlace(){
 const ids=configuredIds();if(!ids)fail(409,'Set ROBLOX_UNIVERSE_ID and ROBLOX_PLACE_ID after creating an experience','ROBLOX_NOT_CONFIGURED');
 return cloud('/cloud/v2/universes/'+ids.universeId+'/places/'+ids.placeId);
}
export async function publishPlace(project,mode){
 const ids=configuredIds();if(!ids)fail(409,'Roblox place not configured','ROBLOX_NOT_CONFIGURED');
 const xml=exportRbxlx(project.scene);
 const result=await cloud('/universes/v1/'+ids.universeId+'/places/'+ids.placeId+'/versions?versionType='+mode,{method:'POST',headers:{'Content-Type':'application/xml'},body:xml});
 if(!Number.isInteger(result.versionNumber))fail(502,'Roblox did not return a version number; inspect dashboard before retrying','ROBLOX_UNKNOWN_RESULT');
 return {...ids,mode,versionNumber:result.versionNumber,projectRevision:project.revision};
}
