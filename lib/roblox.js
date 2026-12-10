import {fail,required} from './http.js';
import {exportRbxlx} from './scene.js';
import {assertPrivateUniverse} from './map-package.js';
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

// Read visibility only. Never activate a universe or change its audience.
export async function robloxPrivateTarget(){
 const ids=configuredIds();if(!ids)fail(409,'Set Roblox universe and place IDs first','ROBLOX_NOT_CONFIGURED');
 const universe=await cloud('/cloud/v2/universes/'+ids.universeId);
 assertPrivateUniverse(universe,ids);
 const place=await robloxPlace();if(place.path!=='universes/'+ids.universeId+'/places/'+ids.placeId)fail(409,'Configured place could not be verified');
 return {...ids,visibility:'PRIVATE',displayName:String(place.displayName||'Private place').slice(0,100)};
}
