export const palettes = {
  teal: ['#e0f2ed','#a6d7c9','#61b49f','#258773','#07594d'],
  blue: ['#e4ecfa','#b1caed','#7aa3db','#4275ba','#194780'],
  plum: ['#f2e7f4','#dac1df','#b78ac2','#8c5a9c','#5a326c'],
};
export function quantile(values, p) {
  if (!values.length) return null;
  const v=[...values].sort((a,b)=>a-b), i=(v.length-1)*p, j=Math.floor(i);
  return v[j]+(v[Math.min(j+1,v.length-1)]-v[j])*(i-j);
}
export function metricInfo(dataset,id,filters={}) {
  const m={...(dataset.metrics.find(m=>m.id===id)||dataset.metrics[0])};
  if(m.unit==='dynamic') {m.unit=filters.measure==='participation_percent'?'percent':'minutes / person / day';m.kind=filters.measure==='participation_percent'?'rate':'value';}
  return m;
}
export function selectRows(dataset,data,map,metric,filters={},scope='all') {
  const keyed=new Map();
  for(const r of data.records) {
    if(!dataset.filters.every(f=>String(r[f.id])===String(filters[f.id]))) continue;
    const key=String(dataset.level==='state'?r.state_lgd_code:r.join_key);
    if(keyed.has(key)) throw Error(`Ambiguous records for ${key}`);
    keyed.set(key,r);
  }
  return map.features.filter(f=>scope==='all'||f.state===scope).map(f=>{
    const r=keyed.get(f.key), raw=r?(r.values?r.values[metric.id]:r[metric.id]):null;
    const value=typeof raw==='number'&&Number.isFinite(raw)?raw:null;
    return {...f,value,record:r,reason:value!==null?'':r?.flags?.[metric.id]?.reason||(!r?'Not reported for these filters':'Suppressed or unavailable')};
  });
}
export function summarize(rows) {
  const sorted=rows.filter(r=>r.value!==null).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name));
  return {sorted,count:sorted.length,missing:rows.length-sorted.length,median:quantile(sorted.map(r=>r.value),.5),highest:sorted[0]||null,lowest:sorted.at(-1)||null};
}
export function createScale(rows,method='equal',palette='teal') {
  const values=rows.filter(r=>r.value!==null).map(r=>r.value), colors=palettes[palette]||palettes.teal;
  if(!values.length) return {min:null,max:null,thresholds:[],colors,index:()=>-1};
  const min=Math.min(...values),max=Math.max(...values);
  const thresholds=[1,2,3,4].map(i=>method==='quantile'?quantile(values,i/5):min+(max-min)*i/5);
  return {min,max,thresholds,colors,index:v=>v===null?-1:min===max?2:thresholds.filter(t=>v>t).length};
}
export function nationalValue(dataset,data,metric,filters) {
  const refs=data.national_reference||[];
  if(dataset.id==='hces') {
    const variant=metric.id.endsWith('without_imputation')?'without_imputation':'with_imputation';
    return refs.find(r=>r.variant===variant)?.[metric.id.startsWith('rural')?'rural':'urban']??null;
  }
  const row=refs.find(r=>dataset.filters.every(f=>String(r[f.id])===String(filters[f.id])));
  return typeof row?.[metric.id]==='number'?row[metric.id]:null;
}
export function format(value,metric,compact=false) {
  if(value===null||value===undefined||!Number.isFinite(value))return 'No data';
  const n=new Intl.NumberFormat('en-IN',{maximumFractionDigits:metric.precision??1,notation:compact&&metric.unit!=='INR lakh'&&Math.abs(value)>=100000?'compact':'standard'}).format(value);
  return (metric.unit.startsWith('INR')&&metric.unit!=='INR lakh'?'₹':'')+n+(metric.unit==='percent'?'%':'');
}
export function deltaLabel(value,base,metric) {
  const d=value-base, sign=d>0?'+':d<0?'−':'';
  return sign+format(Math.abs(d),{...metric,unit:metric.unit==='percent'?'percentage points':metric.unit})+(metric.unit==='percent'?' pp':'');
}
export function extent(features) {
  if(!features.length)return [670,-430,330,380];
  const x=Math.min(...features.map(f=>f.bounds[0])),y=Math.min(...features.map(f=>f.bounds[1])),mx=Math.max(...features.map(f=>f.bounds[2])),my=Math.max(...features.map(f=>f.bounds[3]));
  const pad=Math.max(mx-x,my-y)*.07;
  return [x-pad,y-pad,Math.max(mx-x+2*pad,2),Math.max(my-y+2*pad,2)];
}
export function csv(rows,dataset,metric,filters) {
  const cell=v=>{let s=String(v??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const header=['geography_key','state','place','value','unit','period','indicator',...dataset.filters.map(f=>f.id),'status','source','boundary_edition'];
  const body=rows.map(r=>[r.key,r.state,r.name,r.value,metric.unit,dataset.period,metric.label,...dataset.filters.map(f=>filters[f.id]),r.reason||'Reported',dataset.source,dataset.boundary]);
  return '\uFEFF'+[header,...body].map(r=>r.map(cell).join(',')).join('\r\n');
}
