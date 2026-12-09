export type UUID = string;
export type Vec3 = [number,number,number];
export type Instance = {id:UUID;name:string;className:string;parentId:UUID|null;service:boolean;properties:Record<string,unknown>};
export type Project = {id:UUID;name:string;revision:number;scene:{instances:Instance[]};created_at:string;updated_at:string};
export type SceneOperation =
 | {type:'create';className:string;parentId:UUID;id?:UUID;name?:string;properties?:Record<string,unknown>}
 | {type:'update';id:UUID;parentId?:UUID;name?:string;properties?:Record<string,unknown>}
 | {type:'duplicate';id:UUID;parentId?:UUID}
 | {type:'delete';id:UUID;confirm:true};
export class StudioError extends Error {
 constructor(public status:number,public code:string,message:string){super(message);}
}
export function studioClient(baseUrl:string,getAccessToken:()=>Promise<string>){
 const endpoint=baseUrl.replace(/\/+$/,'')+'/api/studio';
 async function call<T>(action:string,args:Record<string,unknown>={}):Promise<T>{
  const token=await getAccessToken();
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action,args})});
  const json=await res.json();
  if(!res.ok||!json.ok)throw new StudioError(res.status,json.error?.code??'REQUEST_FAILED',json.error?.message??'Request failed');
  return json.data as T;
 }
 return {call,getProject:(projectId:UUID)=>call<Project>('get_project',{projectId}),createProject:(name:string)=>call<Project>('create_project',{name}),apply:(projectId:UUID,expectedRevision:number,operations:SceneOperation[])=>call<{projectId:UUID;revision:number;created:UUID[];instanceCount:number}>('apply_scene_operations',{projectId,expectedRevision,operations})};
}
