import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {selectRows,metricInfo,nationalValue} from '../src/engine.js';
const load=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8')),catalog=load('data/catalog.json');
test('all 8 datasets and display maps preserve the intended join coverage',()=>{
 const expected={hces:36,plfs:36,asi:36,tus:36,udise:36,nfhs:702,census:22,crop:285};
 assert.equal(catalog.datasets.length,8);
 for(const ds of catalog.datasets){const data=load(ds.file),map=load(`data/maps/${ds.map}.json`),keys=map.features.map(f=>f.key);assert.equal(keys.length,expected[ds.id]);assert.equal(new Set(keys).size,keys.length);for(const f of map.features){assert.ok(f.path.startsWith('M'));assert.ok(!f.path.includes('NaN'));assert.equal(f.bounds.length,4);}const dataKeys=new Set(data.records.map(r=>String(ds.level==='state'?r.state_lgd_code:r.join_key)));assert.deepEqual(new Set(keys),dataKeys);const filters=Object.fromEntries(ds.filters.map(f=>[f.id,f.default]));for(const m of ds.metrics){const rows=selectRows(ds,data,map,metricInfo(ds,m.id,filters),filters);assert.equal(rows.length,keys.length);}}
});
test('snapshots reproduce independently documented reference values and exclusions',()=>{
 const h=load('data/hces.json'),ds=catalog.datasets.find(d=>d.id==='hces');assert.equal(nationalValue(ds,h,{id:'rural_mpce_inr_without_imputation'},{}),4122);
 const hr=load('data/census.json').records.filter(r=>r.census_state_code===6);assert.equal(hr.length,21);assert.equal(hr.reduce((s,r)=>s+r.values.total_population_person,0),16509359);
 const nf=load('data/nfhs.json');assert.equal(nf.records.length,702);assert.equal(nf.records.reduce((s,r)=>s+Object.values(r.values).filter(v=>v===null).length,0),6);assert.ok(!nf.records.some(r=>r.state_name==='Mizoram'&&r.source_district_name==='Chandel'));
 const crop=load('data/crop.json');assert.equal(crop.records.length,7513);assert.equal(new Set(crop.records.filter(r=>r.crop_year===2015).map(r=>r.state_name)).size,2);
});
test('all packaged snapshot hashes match and display geometry changes stay bounded',()=>{
 for(const f of load('data/manifest.json')){const bytes=readFileSync(new URL('../'+f.file,import.meta.url));assert.equal(bytes.length,f.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);}
 for(const a of load('data/geometry-audit.json').layers)assert.ok(a.maximum_relative_area_change<=.025);
});
