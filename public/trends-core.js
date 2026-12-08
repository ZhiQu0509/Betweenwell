(function(root){
'use strict';
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const SEVERITY=['None','Mild','Moderate','Severe','Very severe'];
const FREQUENCY=['Never','Rarely','Sometimes','Often','Almost constantly'];
const FREQUENCY_STANDARD=['Never','Rarely','Occasionally','Frequently','Almost constantly'];
const PRESENCE=['No','Yes'];
const AMOUNT=['Not at all','A little bit','Somewhat','Quite a bit','Very much'];
const INTERFERENCE_STANDARD=['Not at all','A little bit','Somewhat','Quite a bit','Very much'];
const INTERFERENCE=['No change','Harder, but I managed','Needed more breaks','Needed help','Could not do it'];
const INTERVALS=['Morning','Afternoon','Evening','Overnight'];
const copy=x=>JSON.parse(JSON.stringify(x));
const numeric=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(Number(x))?Number(x):null;
const maximum=xs=>xs.length?Math.max(...xs):null;
const ordinal=(list,value)=>{const i=list.indexOf(value);return i<0?null:i;};
function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
function shiftDate(date,offset){return validDate(date)?new Date(Date.parse(date+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10):null;}
function dateRange(start,end){if(!validDate(start)||!validDate(end)||start>end)return [];const out=[];for(let d=start;d<=end;d=shiftDate(d,1)){out.push(d);if(out.length>36600)break;}return out;}
function resolveDate(recordDate,day){return !validDate(recordDate)?null:day==='Yesterday'?shiftDate(recordDate,-1):!day||day==='Today'||day==='Recorded date'?recordDate:null;}
function hasContent(draft){return !!draft&&((draft.symptoms||[]).some(s=>s.reported)||['meals','medications','fluids','rest','notes','barriers'].some(k=>(draft[k]||[]).length)||!!draft.temperature);}
function stamp(record,index){const value=typeof record.savedAt==='number'?record.savedAt:Date.parse(record.savedAt);return Number.isFinite(value)?value:index;}
function snapshots(state,{includeDraft=false,treatment=''}={}){
 const latest=new Map();
 (state.records||[]).forEach((record,index)=>{if(!validDate(record.date)||!record.draft||treatment&&record.profile?.treatment!==treatment)return;
  const key=record.date+'|'+(record.profile?.treatment||'unspecified'),old=latest.get(key);
  if(!old||stamp(record,index)>=old.sortStamp)latest.set(key,{...copy(record),status:'saved',sortStamp:stamp(record,index)});
 });
 if(includeDraft&&validDate(state.date)&&hasContent(state.draft)&&(!treatment||state.profile?.treatment===treatment)){
  const record={id:'current-draft',date:state.date,profile:copy(state.profile||{}),draft:copy(state.draft),status:state.dirty===false&&state.savedDraftId?'saved':'draft',savedAt:null};
  latest.set(record.date+'|'+(record.profile.treatment||'unspecified'),record);
 }
 return [...latest.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function aggregateSymptom(id,reports){
 const severities=reports.map(s=>ordinal(SEVERITY,s.severity)).filter(x=>x!==null),frequencies=reports.map(s=>ordinal(FREQUENCY_STANDARD,s.frequency)??ordinal(FREQUENCY,s.frequency)).filter(x=>x!==null),impacts=reports.map(s=>ordinal(INTERFERENCE,s.interference)).filter(x=>x!==null);
 const peakSeverity=maximum(severities),frequencyOrdinal=maximum(frequencies),peakInterference=maximum(impacts),peakInterferenceStandard=maximum(reports.map(s=>ordinal(INTERFERENCE_STANDARD,s.interferenceStandard)).filter(v=>v!==null));
 const presenceOrdinal=maximum(reports.map(s=>ordinal(PRESENCE,s.presence)).filter(v=>v!==null)),amountOrdinal=maximum(reports.map(s=>ordinal(AMOUNT,s.amount)).filter(v=>v!==null));
 const countValue=s=>{const n=numeric(s.count);return Number.isInteger(n)&&n>=0?n:null;};
 const countReports=reports.filter(s=>countValue(s)!==null).map(s=>({count:countValue(s),time:s.time||'Time not recorded',recordDate:s.recordDate,sourceRecordId:s.sourceRecordId,status:s.status}));
 const missingCount=reports.some(s=>countValue(s)===null),times=countReports.map(s=>s.time);
 const disjoint=countReports.length>1&&times.every(t=>INTERVALS.includes(t))&&new Set(times).size===times.length;
 const countAmbiguous=countReports.length>1&&!disjoint;
 const count=countReports.length===1?countReports[0].count:disjoint?countReports.reduce((n,s)=>n+s.count,0):null;
 return {id,name:K?.symptoms[id]?.name||id,presenceOrdinal,presence:presenceOrdinal===null?'Not recorded':PRESENCE[presenceOrdinal],amountOrdinal,amount:amountOrdinal===null?'Not recorded':AMOUNT[amountOrdinal],peakSeverity,severity:peakSeverity===null?'Not recorded':SEVERITY[peakSeverity],frequencyOrdinal,frequency:frequencyOrdinal===null?'Not recorded':FREQUENCY_STANDARD[frequencyOrdinal],peakInterferenceStandard,interferenceStandard:peakInterferenceStandard===null?'Not recorded':INTERFERENCE_STANDARD[peakInterferenceStandard],peakInterference,interference:peakInterference===null?'Not recorded':INTERFERENCE[peakInterference],sites:[...new Set(reports.flatMap(r=>Array.isArray(r.sites)?r.sites:[]))],count,countReports,countPartial:countReports.length>0&&missingCount,countAmbiguous,reports};
}
function durationHours(text){const t=String(text||'').trim();const hours=t.match(/^(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|小时)$/i);if(hours)return Number(hours[1]);const minutes=t.match(/^(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|min|分钟)$/i);return minutes?Number(minutes[1])/60:null;}
function metrics(day){
 const fluids=day.fluids||[],known=[];
 for(const f of fluids){const amount=numeric(f.amount),unit=String(f.unit||'').toLowerCase().trim();if(amount===null||amount<0)continue;if(/^(?:ml|millilit(?:re|er)s?|毫升)$/.test(unit))known.push({ml:amount,time:f.time});else if(/^(?:l|lit(?:re|er)s?|升)$/.test(unit))known.push({ml:amount*1000,time:f.time});}
 const fluidTimes=known.map(f=>f.time),waterAmbiguous=known.length>1&&(!fluidTimes.every(t=>INTERVALS.includes(t))||new Set(fluidTimes).size!==fluidTimes.length);
 const sleep=(day.rest||[]).filter(s=>String(s.name||'').toLowerCase()==='sleep'),durations=sleep.map(s=>durationHours(s.duration));
 const explicitSleep=durations.filter(v=>v!==null&&v>=0),sleepAmbiguous=sleep.length>1;
 const medicines=day.medications||[];
 return {waterMl:known.length&&!waterAmbiguous?known.reduce((a,b)=>a+b.ml,0):null,waterPartial:fluids.length>known.length,waterAmbiguous,waterMeasuredLogs:known.length,waterLogs:fluids.length,mealLogs:(day.meals||[]).length||null,sleepHours:explicitSleep.length===1&&!sleepAmbiguous?explicitSleep[0]:null,sleepAmbiguous,sleepLogs:sleep.length,napLogs:(day.rest||[]).filter(s=>String(s.name||'').toLowerCase()==='nap').length,medicineTakenLogs:medicines.some(m=>m.status==='Taken'||m.status==='Not taken')?medicines.filter(m=>m.status==='Taken').length:null,medicineLogs:medicines.length};
}
function emptyDay(date){return {date,recorded:false,status:'missing',profile:null,profiles:[],treatments:[],sources:[],contexts:[],reporters:[],rawSymptoms:[],symptoms:{},meals:[],medications:[],fluids:[],rest:[],notes:[],barriers:[],originals:[],temperature:null,temperatures:[],metrics:null};}
function collect(state,options={}){
 const rows=new Map(),undated=[];
 const rowFor=date=>{if(!rows.has(date))rows.set(date,emptyDay(date));return rows.get(date);};
 const touch=(row,record)=>{row.recorded=true;if(!row.sources.some(s=>s.id===record.id&&s.date===record.date)){
  const reporter=copy(record.draft.reporter||record.profile?.reporter||{role:'patient'});
  row.sources.push({id:record.id,date:record.date,status:record.status});row.profiles.push(record.profile||{});
  row.contexts.push({sourceRecordId:record.id,recordDate:record.date,profile:copy(record.profile||{}),reporter,status:record.status,originals:copy(record.draft.originals||[])});
  if(!row.reporters.some(r=>JSON.stringify(r)===JSON.stringify(reporter)))row.reporters.push(reporter);
  const id=record.profile?.treatment||'unspecified';if(!row.treatments.includes(id))row.treatments.push(id);row.profile=row.profile||record.profile||null;
  for(const original of record.draft.originals||[])if(!row.originals.includes(original))row.originals.push(original);
 }row.status=row.sources.every(s=>s.status==='saved')?'saved':row.sources.every(s=>s.status==='draft')?'draft':'mixed';};
 for(const record of snapshots(state,options)){
  const draft=record.draft,row=rowFor(record.date);touch(row,record);
  for(const field of ['meals','medications','fluids','rest','notes','barriers'])for(const item of draft[field]||[]){const entry={...copy(item),sourceRecordId:record.id,reporter:copy(draft.reporter||record.profile?.reporter||{role:'patient'})};if(!row[field].some(existing=>JSON.stringify(existing)===JSON.stringify(entry)))row[field].push(entry);}
  if(draft.temperature){row.temperature={...copy(draft.temperature),sourceRecordId:record.id,reporter:copy(draft.reporter||record.profile?.reporter||{role:'patient'})};row.temperatures.push(row.temperature);}
  for(const symptom of draft.symptoms||[]){if(!symptom.reported)continue;const date=resolveDate(record.date,symptom.day);const entry={...copy(symptom),treatmentContextKey:JSON.stringify([record.profile?.treatment||'unspecified',record.profile?.chemo?.cycleStart||'',record.profile?.chemo?.cycleNumber||'']),recordDate:record.date,sourceRecordId:record.id,status:record.status,reportDate:date,reporter:copy(draft.reporter||record.profile?.reporter||{role:'patient'})};
   if(!date){undated.push(entry);continue;}const target=rowFor(date);touch(target,record);
   // Identical copied reports from different snapshots do not become two episodes.
   const key=s=>JSON.stringify([s.id,s.count,s.time,s.severity,s.frequency,s.interference,s.interferenceStandard,s.presence,s.amount,s.baselineCount,s.clinicalDetails,s.assessmentVersion,s.recallPeriod,s.notes,s.reporter,s.treatmentContextKey]);
   if(!target.rawSymptoms.some(s=>key(s)===key(entry)))target.rawSymptoms.push(entry);
  }
 }
 const days=[...rows.values()].sort((a,b)=>a.date.localeCompare(b.date));
 for(const row of days){const groups={};for(const symptom of row.rawSymptoms)(groups[symptom.id]||(groups[symptom.id]=[])).push(symptom);for(const [id,reports] of Object.entries(groups))row.symptoms[id]=aggregateSymptom(id,reports);row.metrics=metrics(row);}
 Object.defineProperty(days,'undated',{value:undated,enumerable:false});
 return days;
}
function build(state,options={}){
 const observed=collect(state,options),start=validDate(options.start)?options.start:observed[0]?.date,end=validDate(options.end)?options.end:observed.at(-1)?.date;
 const dates=dateRange(start,end),byDate=new Map(observed.map(d=>[d.date,d])),days=dates.map(date=>byDate.get(date)||{...emptyDay(date),metrics:metrics(emptyDay(date))});
 const symptomIds=[...new Set(days.flatMap(d=>Object.keys(d.symptoms)))];
 const recordedDays=days.filter(d=>d.recorded).length;
 return {days,dates,symptomIds,undated:observed.undated,coverage:{start:start||null,end:end||null,recordedDays,totalDays:days.length,missingDays:days.length-recordedDays,savedDays:days.filter(d=>d.status==='saved').length,draftDays:days.filter(d=>d.status==='draft'||d.status==='mixed').length,ratedDays:days.filter(d=>Object.values(d.symptoms).some(s=>s.peakSeverity!==null)).length,undatedReports:observed.undated.length},treatments:[...new Set(observed.flatMap(d=>d.treatments))]};
}
function ranks(values){return values.map(value=>{const lower=values.filter(v=>v<value).length,equal=values.filter(v=>v===value).length;return lower+(equal+1)/2;});}
function correlation(a,b){if(a.length<3)return null;const ar=ranks(a),br=ranks(b),am=ar.reduce((x,y)=>x+y,0)/ar.length,bm=br.reduce((x,y)=>x+y,0)/br.length;let top=0,aa=0,bb=0;for(let i=0;i<ar.length;i++){top+=(ar[i]-am)*(br[i]-bm);aa+=(ar[i]-am)**2;bb+=(br[i]-bm)**2;}return aa&&bb?top/Math.sqrt(aa*bb):null;}
function associations(days,symptomId,metricKey,{lag=0}={}){
 const byDate=new Map(days.map(d=>[d.date,d])),points=[];
 for(const day of days){const paired=byDate.get(shiftDate(day.date,-lag)),symptom=day.symptoms[symptomId],x=paired?.metrics?.[metricKey],y=symptom?.peakSeverity;if(x===null||x===undefined||y===null||y===undefined||!Number.isFinite(x)||!Number.isFinite(y))continue;points.push({date:day.date,metricDate:paired.date,x,y,severity:symptom.severity,metric:metricKey,status:day.status});}
 return {points,n:points.length,spearman:correlation(points.map(p=>p.x),points.map(p=>p.y)),lag};
}
function reporterText(reporter){const r=reporter||{role:'patient'};return r.role==='caregiver'?['Caregiver report',r.name,r.relationship].filter(Boolean).join(' · '):'Patient report';}
function treatmentContext(profile,date){
 const p=profile||{},lines=[K?.treatments[p.treatment]?.name||p.treatment||'Treatment not recorded'];
 if(p.treatment==='radiation'){
  const r=p.radiotherapy||{};if(r.site)lines.push('Site: '+r.site);
  if(numeric(r.completedFractions)!==null)lines.push('Sessions completed: '+r.completedFractions+(numeric(r.totalFractions)!==null?' of '+r.totalFractions:''));else if(numeric(r.totalFractions)!==null)lines.push('Sessions planned: '+r.totalFractions);
  if(r.status)lines.push('Course: '+r.status.replace(/-/g,' '));
  if(r.startDate)lines.push('Course start: '+r.startDate);if(r.endDate)lines.push('Course end: '+r.endDate);
 }else {
  const c=p.chemo||{};if(c.cycleNumber)lines.push('Cycle '+c.cycleNumber);if(c.cycleStart)lines.push('Cycle start: '+c.cycleStart);if(c.nextTreatment)lines.push('Next treatment: '+c.nextTreatment);
 }
 if(p.lastTreatment){lines.push('Last treatment: '+p.lastTreatment);if(validDate(date)&&validDate(p.lastTreatment)&&date>=p.lastTreatment)lines.push(Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(p.lastTreatment+'T12:00:00Z'))/86400000)+' day(s) since treatment');}
 return lines.join(' · ');
}
function barrierText(b){return [b.task?b.task.replace(/-/g,' '):'',b.medicineName,b.category?b.category.replace(/-/g,' '):'',b.description,b.detail,b.status?b.status.replace(/-/g,' '):''].filter(Boolean).join(' · ');}
function summaryText(report,{symptomId=''}={}){
 const lines=['Betweenwell · Recorded-day summary',`${report.coverage.start||'No start date'} to ${report.coverage.end||'No end date'}`,`${report.coverage.recordedDays} recorded days of ${report.coverage.totalDays} calendar days. Missing days are not zero-symptom days.`,''];
 for(const day of report.days){lines.push(day.date+' · '+day.status);if(!day.recorded){lines.push('No saved record.','');continue;}for(const context of day.contexts||[])lines.push(treatmentContext(context.profile,day.date)+'; '+reporterText(context.reporter)+'.');for(const barrier of day.barriers||[])lines.push('Home-care difficulty: '+barrierText(barrier));for(const [id,s] of Object.entries(day.symptoms)){if(symptomId&&id!==symptomId)continue;lines.push(`${s.name}: patient rating ${s.severity}; frequency ${s.frequency}; daily interference rating ${s.interferenceStandard}; earlier activity description ${s.interference}; episode count ${s.countAmbiguous?'overlapping reports, see details':s.count===null?'not recorded':s.count+(s.countPartial?' (partial)':'')}.`);}for(const field of ['meals','medications','fluids','rest','notes'])for(const item of day[field])lines.push(field+': '+[item.name,item.dose,item.status,item.amount,item.unit,item.duration,item.time,item.note||item.text].filter(x=>x!==undefined&&x!=='').join(' · '));lines.push('');}
 if(report.undated.length)lines.push('Reports without a definite date: '+report.undated.length+'.');
 return lines.join('\n');
}
function demoState(){
 const records=[],start='2026-11-11',missing=new Set([4,10]),ratings=[0,1,2,3,2,3,2,1,1,0,1,1,2,1];
 for(let i=0;i<14;i++){if(missing.has(i))continue;const date=shiftDate(start,i),lastTreatment=i<7?'2026-11-11':'2026-11-18',severity=SEVERITY[ratings[i]],nausea={id:'nausea',reported:true,count:'',frequency:FREQUENCY[Math.min(4,ratings[i]+(i%3===0?1:0))],severity,time:'All day',day:'Today',interference:INTERFERENCE[Math.min(4,ratings[i])],notes:'Fictional example check-in.'};
  const symptoms=[nausea,{id:'fatigue',reported:true,count:'',frequency:FREQUENCY[Math.min(4,1+i%4)],severity:SEVERITY[1+i%3],time:'Afternoon',day:'Today',interference:INTERFERENCE[1+i%3],notes:'Fictional example.'},{id:'numbness',reported:true,count:'',frequency:FREQUENCY[i<7?1:2],severity:SEVERITY[i<6?1:2],time:'Evening',day:'Today',interference:INTERFERENCE[i<6?0:1],notes:'Holding a phone felt different.'}];
  if([2,3,7,8,12].includes(i))symptoms.push({id:'vomiting',reported:true,count:String(i%2+1),frequency:'Not recorded',severity:SEVERITY[i%2+1],time:'Morning',day:'Today',interference:INTERFERENCE[1],notes:'Fictional episode count.'});
  else if(i%3===0)symptoms.push({id:'vomiting',reported:true,count:'0',frequency:'Never',severity:'None',time:'All day',day:'Today',interference:'No change',notes:'Explicitly reported no vomiting.'});
  const meals=Array.from({length:ratings[i]>2?1:2+i%2},(_,n)=>({name:['Breakfast','Lunch','Dinner'][n],time:['Morning','Afternoon','Evening'][n],note:n===0?'Oatmeal and a banana.':'A small meal; fictional example.'}));
  const draft={symptoms,meals,medications:[{name:'Ondansetron',medicineId:'ondansetron',status:i%4===0?'Not taken':'Taken',time:'Morning',note:i%4===0?'No dose reported as taken in this example.':'Reported taking the medicine listed in the fictional care plan.'}],fluids:i===5?[{amount:'2',unit:'cups',time:'Afternoon',note:'Cup size not measured.'}]:[{amount:String(900+(3-ratings[i])*250+(i%2)*100),unit:'mL',time:'All day',note:'Reported total for this fictional day.'}],rest:[{name:'Sleep',duration:String(5.5+(i%4)*.5)+' hours',time:'Overnight',note:'Reported night sleep duration.'},{name:'Nap',duration:'30 minutes',time:'Afternoon',note:'Felt a little better after resting.'}],barriers:i%4===0?[{id:'example-barrier-'+date,task:'medication',category:'unclear-instructions',description:'Not sure how the as-needed instruction applied that day.',status:'needs-clarification',medicineName:'Ondansetron'}]:[],reporter:i===3?{role:'caregiver',name:'Sam Morgan',relationship:'Partner'}:{role:'patient'},notes:[{kind:'My note',text:i%3===0?'Needed more breaks while preparing food.':'Fictional check-in for the trend demonstration.'}],temperature:null,originals:['Fictional example data for charts.']};
  records.push({id:'fictional-'+date,date,draft,profile:{name:'Alex Morgan',cancer:'Breast cancer',treatment:'paclitaxel',lastTreatment,chemo:{cycleNumber:i<7?'1':'2',cycleStart:lastTreatment,nextTreatment:shiftDate(lastTreatment,7)},reporter:draft.reporter},savedAt:Date.parse(date+'T22:00:00Z')});
 }
 return {version:4,date:'2026-11-25',profile:{name:'Alex Morgan',cancer:'Breast cancer',treatment:'paclitaxel',lastTreatment:'2026-11-18'},draft:{symptoms:[],meals:[],medications:[],fluids:[],rest:[],notes:[],temperature:null,originals:[]},records,questions:[],messages:[],dirty:false,savedDraftId:null};
}
const api={SEVERITY,FREQUENCY,FREQUENCY_STANDARD,PRESENCE,AMOUNT,INTERFERENCE_STANDARD,INTERFERENCE,validDate,shiftDate,dateRange,resolveDate,collect,build,metrics,durationHours,associations,summaryText,demoState,treatmentContext,reporterText,barrierText};
root.BetweenwellTrends=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
