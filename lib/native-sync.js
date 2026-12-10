import {createHash} from 'node:crypto';
export function nativePull(project, knownRevision, exporter, reject=(status,message)=>{throw Error(message);}) {
 if(knownRevision!==undefined&&(!Number.isSafeInteger(knownRevision)||knownRevision<0))return reject(400,'Invalid knownRevision');
 if(knownRevision>project.revision)return reject(409,'Client revision is ahead of cloud revision','REVISION_CONFLICT');
 const meta={projectId:project.id,revision:project.revision};
 if(knownRevision===project.revision)return {...meta,changed:false};
 const {xml,compatibility}=exporter(project.scene);
 const filename=(project.name.replace(/[^a-z0-9_-]+/gi,'_').slice(0,100)||'place')+'-r'+project.revision+'.rbxlx';
 return {...meta,changed:true,filename,xml,bytes:Buffer.byteLength(xml),sha256:createHash('sha256').update(xml).digest('hex'),compatibility};
}
