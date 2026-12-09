import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {initialScene,applyOperations,exportRbxlx,validateScene} from '../lib/scene.js';
const root=(s,cls='Workspace')=>s.instances.find(n=>n.className===cls).id;
test('create, update and export a part and a script',()=>{
 const s=initialScene(),id=randomUUID();
 const {scene}=applyOperations(s,[{type:'create',id,className:'Part',parentId:root(s),name:'A & B',properties:{Position:[2,3,4],Size:[5,6,7],Material:'Wood'}},{type:'create',className:'Script',parentId:root(s,'ServerScriptService'),properties:{Source:'print("<hello>")'}},{type:'update',id,properties:{Transparency:.5}}]);
 assert.equal(s.instances.length,9);
 assert.equal(scene.instances.find(x=>x.id===id).properties.Transparency,.5);
 const xml=exportRbxlx(scene);assert.match(xml,/A &amp; B/);assert.match(xml,/&lt;hello&gt;/);assert.match(xml,/name="CFrame"/);assert.match(xml,/name="Disabled">true/);
});
test('reject unsupported properties and invalid sizes',()=>{
 const s=initialScene();
 assert.throws(()=>applyOperations(s,[{type:'create',className:'Part',parentId:root(s),properties:{Foo:1}}]));
 assert.throws(()=>applyOperations(s,[{type:'create',className:'Part',parentId:root(s),properties:{Size:[0,1,1]}}]));
});
test('reject cycles, missing parents and service deletion',()=>{
 const s=initialScene(),a=randomUUID(),b=randomUUID();
 const {scene}=applyOperations(s,[{type:'create',id:a,className:'Folder',parentId:root(s)},{type:'create',id:b,className:'Folder',parentId:a}]);
 assert.throws(()=>applyOperations(scene,[{type:'update',id:a,parentId:b}]));
 assert.throws(()=>applyOperations(scene,[{type:'delete',id:root(s),confirm:true}]));
 assert.throws(()=>applyOperations(scene,[{type:'create',className:'Folder',parentId:randomUUID()}]));
});
test('subtree duplication and deletion are consistent',()=>{
 const s=initialScene(),a=randomUUID();
 const first=applyOperations(s,[{type:'create',id:a,className:'Folder',parentId:root(s)},{type:'create',className:'Part',parentId:a}]).scene;
 const dup=applyOperations(first,[{type:'duplicate',id:a}]);assert.equal(dup.scene.instances.length,13);
 assert.throws(()=>applyOperations(dup.scene,[{type:'delete',id:a}]));
 const last=applyOperations(dup.scene,[{type:'delete',id:a,confirm:true}]).scene;assert.equal(last.instances.length,11);validateScene(last);
});
