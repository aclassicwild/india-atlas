"""Rebuild app snapshots from the verified inventory. Requires shapely==2.2.0.
python scripts/prepare_data.py --source ../india-data-sources
Geometry is generalized for display only; never use these paths for spatial analysis.
"""
import argparse,json,math,hashlib,shutil
from pathlib import Path
import shapely
from shapely.geometry import shape

ROOT=Path(__file__).resolve().parents[1]
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')))
def metric(id,label,unit='percent',kind='rate',precision=1):return dict(id=id,label=label,unit=unit,kind=kind,precision=precision)
def point(p):return [round(p[0]*10,4),round(-math.degrees(math.log(math.tan(math.pi/4+math.radians(p[1])/2)))*10,4)]
def geometry_path(g):
 polys=[g] if g.geom_type=='Polygon' else list(g.geoms);parts=[];coords=[]
 for poly in polys:
  for ring in [poly.exterior,*poly.interiors]:
   pp=[point(p) for p in ring.coords];coords+=pp
   parts.append('M'+'L'.join(f'{p[0]},{p[1]}' for p in pp)+'Z')
 xs,ys=zip(*coords);return ''.join(parts),[min(xs),min(ys),max(xs),max(ys)]
def prepare(source):
 data=ROOT/'data';data.mkdir(exist_ok=True);audit=[]
 mapfiles={'states':'india-states-36.geojson','nfhs':'nfhs5-districts.geojson','census':'census2011-rural-districts-22.geojson','crop':'crop-reported-area-districts.geojson'}
 for id,name in mapfiles.items():
  p=source/'usable/boundaries'/name;obj=json.loads(p.read_text());geoms=[shape(f['geometry']) for f in obj['features']]
  coverage=bool(shapely.coverage_is_valid(geoms));simplified=shapely.coverage_simplify(geoms,0.006) if coverage else [g.simplify(0.004,preserve_topology=True) for g in geoms]
  features=[];changes=[]
  for f,g,h in zip(obj['features'],geoms,simplified):
   # Keep tiny islands and fall back whenever generalization is too large.
   if h.is_empty or not h.is_valid or abs(h.area/g.area-1)>0.025:h=g
   assert h.is_valid and not h.is_empty
   pr=f['properties'];path,bounds=geometry_path(h);key=str(pr['state_lgd_code']) if id=='states' else pr['join_key'];state=pr.get('state',pr.get('ST_NM',pr.get('shapeName')));name=pr.get('district',pr.get('DISTRICT',pr.get('shapeName')))
   features.append(dict(key=key,name=name,state=state,path=path,bounds=bounds,point=point(h.representative_point().coords[0])))
   changes.append(abs(h.area/g.area-1))
  assert len(features)==len({f['key'] for f in features})
  target=data/'maps'/f'{id}.json';dump(target,dict(projection='Spherical Mercator, degrees × 10; display only',features=features))
  audit.append(dict(layer=id,features=len(features),method='coverage simplification' if coverage else 'per-feature topology-preserving display simplification',tolerance_degrees=0.006 if coverage else 0.004,maximum_relative_area_change=max(changes),source_sha256=hashlib.sha256(p.read_bytes()).hexdigest(),output_bytes=target.stat().st_size,note='Shared borders are not certified for mixed-source layers. Thin display seams can occur. Original boundary uncertainty remains.'))
 files={'hces':'hces-2023-24-states','plfs':'plfs-2025-lfpr-states','asi':'asi-2023-24-states','tus':'tus-2024-states','udise':'udise-2023-24-states','nfhs':'nfhs5-districts','census':'census2011-rural-districts','crop':'crop2014-area-districts'}
 originals={k:json.loads((source/'usable'/f'{v}.json').read_text()) for k,v in files.items()}
 for k,d in originals.items():
  d['source_data_sha256']=hashlib.sha256((source/'usable'/f'{files[k]}.json').read_bytes()).hexdigest()
  d['source_boundary_reference']=d.pop('boundary_file',d.get('boundary_path',None));d.pop('boundary_path',None)
  d['display_map_file']='maps/'+(k if k in ['nfhs','census','crop'] else 'states')+'.json';d['display_map_join_key']='key'
  dump(data/f'{k}.json',d)
 ds=[]
 def add(id,title,period,description,default,metrics,filters=None,coverage='',caveat=''):
  d=originals[id];ds.append(dict(id=id,title=title,level='district' if id in ['nfhs','census','crop'] else 'state',period=period,description=description,defaultMetric=default,metrics=metrics,filters=filters or [],map=id if id in ['nfhs','census','crop'] else 'states',file=f'data/{id}.json',source=d['source_url'],publisher=d['publisher'],license=d.get('license',d.get('reuse','')),coverage=coverage or 'All 36 states and union territories',caveat=caveat,boundary=d.get('boundary_edition','Modern 36-state/UT arrangement; effective geometry date unresolved')))
 add('hces','Household spending','2023–24','Monthly consumption per person','rural_mpce_inr_without_imputation',[metric(f'{r}_mpce_inr_{v}',f'{r.title()} · {"with free-item imputation" if v=="with_imputation" else "without imputation"}','INR / person / month','value',0) for v in ['without_imputation','with_imputation'] for r in ['rural','urban']],caveat='Survey estimates, August 2023–July 2024. An unweighted state median is not an India estimate.')
 add('plfs','Labour participation','2025','People in the labour force','total_female_lfpr_percent',[metric(f'{r}_{s}_lfpr_percent',f'{label} · {sex}') for r,label in [('total','All areas'),('rural','Rural'),('urban','Urban')] for s,sex in [('female','Women'),('male','Men'),('persons','All persons')]],filters=[dict(id='age_group',label='Age group',default='15_plus',options=[dict(value='15_plus',label='Age 15+'),dict(value='all_ages',label='All ages')])],caveat='Usual principal + subsidiary status. This is participation, not employment or unemployment. Calendar-year 2025 differs from the previous July–June series.')
 units={'operating_factories':('Operating factories','factories'),'persons_engaged':('Persons engaged','people'),'fixed_capital_inr_lakh':('Fixed capital','INR lakh'),'working_capital_inr_lakh':('Working capital','INR lakh'),'invested_capital_inr_lakh':('Invested capital','INR lakh'),'gross_plant_machinery_value_inr_lakh':('Plant & machinery value','INR lakh'),'emoluments_inr_lakh':('Emoluments','INR lakh'),'input_inr_lakh':('Input value','INR lakh'),'output_inr_lakh':('Output value','INR lakh'),'gva_inr_lakh':('Gross value added','INR lakh'),'nva_inr_lakh':('Net value added','INR lakh')}
 add('asi','Registered manufacturing','2023–24','Factories, employment and economic activity','persons_engaged',[metric(k,v[0],v[1],'total',0) for k,v in units.items()]+[metric('share_of_national_gva_percent','Share of national manufacturing GVA')],caveat='Covered registered factories only. Monetary values are current-price INR lakh, not rupees or crore. Totals use circles whose area encodes the value.')
 acts=sorted({r['activity'] for r in originals['tus']['records']});domestic=next(x for x in acts if 'domestic' in x.lower())
 add('tus','Paid & unpaid time','2024','How people spend their day','combined_female',[metric(f'{r}_{s}',f'{label} · {sex}','dynamic') for r,label in [('combined','All areas'),('rural','Rural'),('urban','Urban')] for s,sex in [('female','Women'),('male','Men'),('persons','All persons')]],filters=[dict(id='activity',label='Activity',default=domestic,options=[dict(value=a,label=a) for a in acts]),dict(id='measure',label='Measure',default='minutes_per_person_per_day',options=[dict(value='minutes_per_person_per_day',label='Minutes per person / day'),dict(value='participation_percent',label='Participation (%)')])],caveat='Age 6+. Minutes are per person, not per participant. Simultaneous activities can make activity totals exceed 24 hours.')
 um={'total_number_of_schools':('Schools','schools','total'),'total_number_of_enrolments':('Enrolment','pupils','total'),'total_number_of_teachers':('Teachers','teachers','total'),'pupil_teacher_ratio':('Pupils per teacher','pupils / teacher','value'),'average_teachers_per_school':('Teachers per school','teachers / school','value'),'average_enrolments_per_school':('Pupils per school','pupils / school','value'),'schools_with_zero_enrolments':('Schools with zero enrolment','schools','total'),'teachers_in_schools_having_zero_enrolments':('Teachers in zero-enrolment schools','teachers','total'),'schools_with_single_teachers':('Single-teacher schools','schools','total'),'enrolments_in_single_teacher_schools':('Pupils in single-teacher schools','pupils','total')}
 add('udise','Schools & teachers','2023–24','Education resources and enrolment','pupil_teacher_ratio',[metric(k,v[0],v[1],v[2],0) for k,v in um.items()],caveat='Published ratios are retained. Do not average state ratios to create an India ratio. The newer 2024–25 report has not been cleared for reuse.')
 add('nfhs','Health & nutrition','2019–21','District differences in health and living conditions','Stunted_Children_Under_Five',[metric(k,v['label']) for k,v in originals['nfhs']['metrics'].items()],coverage='702 of 707 source districts mapped · 13 indicators',caveat='Four Arunachal historical extents remain unresolved; one misassigned Mizoram row is excluded. Six selected cells are masked. Historical community polygons are approximate; current Ladakh remains deferred.')
 cm={'total_population_person':('Rural population','people','total'),'no_of_households':('Rural households','households','total'),'total_population_male':('Rural male population','people','total'),'total_population_female':('Rural female population','people','total'),'population_in_the_age_group_0_6_person':('Children age 0–6','people','total'),'scheduled_castes_population_person':('Scheduled Caste population','people','total'),'scheduled_tribes_population_person':('Scheduled Tribe population','people','total'),'literates_population_person':('Literate population','people','total'),'total_worker_population_person':('Workers','people','total'),'main_working_population_person':('Main workers','people','total'),'marginal_worker_population_person':('Marginal workers','people','total'),'non_working_population_person':('Non-workers','people','total'),'literacy_rate_age7plus_percent':('Rural literacy, age 7+','percent','rate'),'female_per_1000_males':('Females per 1,000 males','females / 1,000 males','value')}
 add('census','Rural Census','2011','Population, literacy and work in rural areas','literacy_rate_age7plus_percent',[metric(k,v[0],v[1],v[2],1 if v[2]!='total' else 0) for k,v in cm.items()],coverage='22 of 640 historical districts · Haryana 21 + Kota',caveat='Rural only; statutory-town coverage is incomplete. These are Census 2011 districts, before Charkhi Dadri or Hansi. Blank areas do not mean zero.')
 crops=sorted({r['crop'] for r in originals['crop']['records']});seasons=sorted({r['season'] for r in originals['crop']['records']})
 add('crop','Reported crop area','2014 / 2015','Area reported for a particular crop and season','reported_area_hectares',[metric('reported_area_hectares','Reported crop area','hectares','total',1)],filters=[dict(id='crop_year',label='Crop year',default='2014',options=[dict(value='2014',label='2014 · 11 selected states'),dict(value='2015',label='2015 · Odisha & Sikkim')]),dict(id='crop',label='Crop',default='Rice',options=[dict(value=x,label=x) for x in crops]),dict(id='season',label='Season',default='Kharif',options=[dict(value=x,label=x) for x in seasons])],coverage='285 historical districts across 13 states · 7,513 records',caveat='Years are kept separate. Choose one crop and season; missing records are not zero. No production or yield estimates are included. Historical community extents are approximate.')
 dump(data/'catalog.json',dict(checkedOn='2026-12-06',datasets=ds));dump(data/'geometry-audit.json',dict(shapely=shapely.__version__,layers=audit))
 (ROOT/'licenses').mkdir(exist_ok=True)
 for f in ['NOTICE.txt','boundary-NOTICE.txt']:shutil.copyfile(source/f,ROOT/'licenses'/f)
 (ROOT/'licenses/DISPLAY-MAPS.txt').write_text('Display maps derived from the selected boundary layers on 6 December 2026. Shared source join keys retained. Generalized with Shapely; projected to spherical Mercator; serialized as SVG paths. Small features preserved and area changes capped at 2.5% per feature. These are visualization assets, not survey-certified or legal boundaries, and are not suitable for spatial allocation. Original licences and share-alike obligations remain; see NOTICE.txt, boundary-NOTICE.txt and data/geometry-audit.json.\n')
 manifest=[dict(file=str(p.relative_to(ROOT)),bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in sorted(data.rglob('*.json')) if p.name!='manifest.json']
 dump(data/'manifest.json',manifest)
 print(json.dumps(dict(datasets=len(ds),display_maps=audit,total_data_bytes=sum(m['bytes'] for m in manifest)),indent=2))
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--source',type=Path,required=True);prepare(a.parse_args().source.resolve())
