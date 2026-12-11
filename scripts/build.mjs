import {existsSync,mkdirSync,renameSync,cpSync,writeFileSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=path.join(root,'dist');
if(existsSync(dist)){const stage=path.join(root,'To be deleted');mkdirSync(stage,{recursive:true});renameSync(dist,path.join(stage,'dist-'+new Date().toISOString().replaceAll(':','-')));}
mkdirSync(dist,{recursive:true});
for(const name of ['index.html','src','data','assets','licenses','LICENSE'])cpSync(path.join(root,name),path.join(dist,name),{recursive:true});
writeFileSync(path.join(dist,'.nojekyll'),'');
const cat=JSON.parse(readFileSync(path.join(dist,'data/catalog.json'),'utf8'));
console.log(`Built dist/: ${cat.datasets.length} datasets, no external runtime dependencies. Previous builds, if any, staged in To be deleted/.`);
