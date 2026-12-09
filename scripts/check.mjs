import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
for(const dir of ['api','lib','test','scripts']){
 for(const name of readdirSync(dir).filter(x=>/\.(mjs|js)$/.test(x))){
 const result=spawnSync(process.execPath,['--check',join(dir,name)],{stdio:'inherit'});
 if(result.status!==0)process.exit(result.status??1);
 }
}
console.log('Syntax checks passed');
