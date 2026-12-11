import test from 'node:test';
import assert from 'node:assert/strict';
import {createScale,summarize,selectRows,nationalValue,metricInfo,csv,format} from '../src/engine.js';
test('missing values are excluded, zero retained, median is unweighted',()=>{
 const s=summarize([{value:null},{value:0,name:'A'},{value:10,name:'B'},{value:100,name:'C'}]);
 assert.equal(s.count,3);assert.equal(s.missing,1);assert.equal(s.median,10);assert.equal(s.lowest.value,0);
});
test('equal and quantile scales have exact cutpoints; tied values retain one colour',()=>{
 const rows=[0,10,20,30,40,50].map(value=>({value}));
 const s=createScale(rows);assert.deepEqual(s.thresholds,[10,20,30,40]);assert.equal(s.index(10),0);assert.equal(s.index(50),4);assert.equal(s.index(null),-1);
 const q=createScale([0,0,0,1,100].map(value=>({value})),'quantile');assert.equal(q.index(0),0);assert.equal(q.index(100),4);
 const constant=createScale([{value:5},{value:5}]);assert.equal(constant.index(5),2);assert.equal(createScale([{value:null}]).min,null);
});
test('filtering never pools crop years; unreported is null, not zero',()=>{
 const ds={level:'district',filters:[{id:'crop_year'}]},data={records:[{join_key:'a',crop_year:2014,x:7},{join_key:'a',crop_year:2015,x:20},{join_key:'b',crop_year:2014,x:0}]},map={features:[{key:'a',state:'X'},{key:'b',state:'X'},{key:'c',state:'Y'}]};
 assert.deepEqual(selectRows(ds,data,map,{id:'x'},{crop_year:'2014'}).map(r=>r.value),[7,0,null]);
 assert.deepEqual(selectRows(ds,data,map,{id:'x'},{crop_year:'2015'},'X').map(r=>r.value),[20,null]);
 assert.throws(()=>selectRows({level:'district',filters:[]},data,map,{id:'x'}),/Ambiguous/);
});
test('time-use measure controls unit; national benchmark comes from published table',()=>{
 const ds={id:'tus',metrics:[{id:'combined_female',unit:'dynamic'}],filters:[{id:'measure'}]};
 assert.equal(metricInfo(ds,'combined_female',{measure:'minutes_per_person_per_day'}).unit,'minutes / person / day');
 assert.equal(nationalValue(ds,{national_reference:[{measure:'participation_percent',combined_female:38}]},{id:'combined_female'},{measure:'participation_percent'}),38);
 assert.equal(nationalValue({id:'nfhs',filters:[]},{},{id:'x'},{}),null);
});
test('CSV preserves missing and zero, units and editions; escapes formulas and quotes',()=>{
 const out=csv([{key:'a',state:'X',name:'=SUM(1,2)',value:0,reason:''},{key:'b',state:'X',name:'A "quote"',value:null,reason:'Suppressed'}],{filters:[],period:'2011',source:'https://example.com',boundary:'Historical'},{label:'Population',unit:'people'},{});
 assert.ok(out.includes('"0"'));assert.ok(out.includes("'=SUM"));assert.ok(out.includes('A ""quote""'));assert.ok(out.includes('"Suppressed"'));
 assert.equal(format(null,{unit:'percent'}),'No data');
});

test('money stored in lakh retains that unit instead of appearing as rupees',()=>{
 assert.equal(format(1234567,{unit:'INR lakh',precision:0},true),'12,34,567');
 assert.equal(format(4122,{unit:'INR / person / month',precision:0}),'₹4,122');
});
