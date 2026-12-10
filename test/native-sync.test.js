import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativePull} from '../lib/native-sync.js';
const p={id:'project',name:'Test / map',revision:7,scene:{instances:[]}};
const xml='<roblox version="4"></roblox>';
const exporter=()=>({xml,compatibility:{warnings:['test warning']}});
test('pull includes revision, exact byte count, hash and compatibility',()=>{
 const x=nativePull(p,undefined,exporter);
 assert.equal(x.changed,true);assert.equal(x.revision,7);assert.equal(x.filename,'Test_map-r7.rbxlx');assert.equal(x.xml,xml);assert.equal(x.bytes,Buffer.byteLength(xml));assert.equal(x.sha256,createHash('sha256').update(xml).digest('hex'));assert.deepEqual(x.compatibility.warnings,['test warning']);
});
test('unchanged revision does not call serializer',()=>{
 assert.deepEqual(nativePull(p,7,()=>{throw Error('should not serialize');}),{projectId:'project',revision:7,changed:false});
});
test('invalid and future revisions rejected',()=>{
 for(const n of [-1,1.2,'7',8,null])assert.throws(()=>nativePull(p,n,exporter));
});
test('previous revision produces latest snapshot',()=>assert.equal(nativePull(p,6,exporter).revision,7));
