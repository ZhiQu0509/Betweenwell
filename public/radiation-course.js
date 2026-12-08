(function(root){
'use strict';
const T=root.BetweenwellTrends||(typeof require==='function'?require('./trends-core.js'):null);
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const RT_SYMPTOMS=['skin','drySkin','itching','fatigue','pain','breathlessness'];
const measures={
 severity:{label:'Severity',ticks:T.SEVERITY,get:s=>s.peakSeverity},
 frequency:{label:'Frequency',ticks:T.FREQUENCY_STANDARD,get:s=>s.frequencyOrdinal},
 interferenceStandard:{label:'Daily activity interference',ticks:T.INTERFERENCE_STANDARD,get:s=>s.peakInterferenceStandard}
};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>typeof x==='number'&&Number.isFinite(x);
const dayDiff=(a,b)=>Math.round((Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/86400000);
const dateLabel=x=>new Date(x+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
// Radiotherapy courses are identified by the course start date saved with each daily record.
function courseOf(day){
 const found=[];
 for(const ctx of day.contexts||[]){const p=ctx.profile||{};if(p.treatment!=='radiation'&&!(p.modalities||[]).includes('radio'))continue;const r=p.radiotherapy||{};
  found.push({start:T.validDate(r.startDate)?r.startDate:'',end:T.validDate(r.endDate)?r.endDate:'',site:r.site||'',planned:r.totalFractions,status:r.status});}
 return found;
}
function build(input,options={}){
 const report=input?.days?input:T.build(input||{},options),courses=new Map(),excluded={noStart:0,beforeStart:0,otherTreatment:0};
 for(const day of report.days){
  if(!day.recorded)continue;
  const found=courseOf(day);
  if(!found.length){if(day.treatments?.length)excluded.otherTreatment++;continue;}
  for(const c of found){
   if(!c.start){excluded.noStart++;continue;}
   if(day.date<c.start){excluded.beforeStart++;continue;}
   const key=c.start;if(!courses.has(key))courses.set(key,{key,start:c.start,end:'',site:'',planned:'',days:new Map()});
   const course=courses.get(key);if(c.end&&(!course.end||c.end>course.end))course.end=c.end;if(c.site)course.site=c.site;if(c.planned!==''&&c.planned!=null)course.planned=c.planned;
   course.days.set(day.date,day);
  }
 }
 const list=[...courses.values()].sort((a,b)=>a.start.localeCompare(b.start));
 const key=options.course&&list.some(c=>c.key===options.course)?options.course:list.at(-1)?.key||'';
 const course=list.find(c=>c.key===key)||null;
 const symptomIds=course?[...new Set([...course.days.values()].flatMap(d=>Object.keys(d.symptoms)))].sort((a,b)=>(RT_SYMPTOMS.indexOf(a)<0?99:RT_SYMPTOMS.indexOf(a))-(RT_SYMPTOMS.indexOf(b)<0?99:RT_SYMPTOMS.indexOf(b))):[];
 const symptom=symptomIds.includes(options.symptom)?options.symptom:symptomIds[0]||'';
 const measure=measures[options.measure]?options.measure:'severity';
 if(!course)return {courses:list,course:null,symptomIds,symptom,measure,points:[],weeks:[],excluded,lastDay:0,endDay:null};
 const endDay=course.end?dayDiff(course.end,course.start)+1:null;
 const recordedDates=[...course.days.keys()].sort(),lastDate=recordedDates.at(-1),lastDay=Math.max(dayDiff(lastDate,course.start)+1,endDay||0,7);
 const points=[];
 for(let day=1;day<=lastDay;day++){
  const date=T.shiftDate(course.start,day-1),d=course.days.get(date),s=d?.symptoms[symptom];
  const phase=endDay&&day>endDay?'after':'during';
  let state='missing',value=null,label='No check-in';
  if(d){if(!s){state='unreported';label='Recorded; this symptom not reported';}else{const v=measures[measure].get(s);if(num(v)){state='value';value=v;label=measures[measure].ticks[v];}else{state='unrated';label=measures[measure].label+' not recorded';}}}
  points.push({day,date,phase,state,value,label,recorded:!!d});
 }
 // Week-by-week summary: treatment weeks, then weeks after the final session.
 const weeks=[];
 const addWeek=(label,from,to,phase)=>{const rows=points.filter(p=>p.day>=from&&p.day<=to);if(!rows.length)return;const vals=rows.filter(p=>p.state==='value').map(p=>p.value);
  weeks.push({label,phase,from:rows[0].date,to:rows.at(-1).date,days:rows.length,recorded:rows.filter(p=>p.recorded).length,reported:rows.filter(p=>p.state==='value'||p.state==='unrated').length,peak:vals.length?Math.max(...vals):null,peakLabel:vals.length?measures[measure].ticks[Math.max(...vals)]:rows.some(p=>p.recorded)?'Not rated':'No check-ins',peakDate:vals.length?rows.find(p=>p.value===Math.max(...vals)).date:''});};
 const duringEnd=endDay||lastDay;
 for(let from=1,w=1;from<=duringEnd;from+=7,w++)addWeek('Treatment week '+w,from,Math.min(from+6,duringEnd),'during');
 if(endDay)for(let from=endDay+1,w=1;from<=lastDay;from+=7,w++)addWeek('Week '+w+' after the last session',from,Math.min(from+6,lastDay),'after');
 return {courses:list,course,symptomIds,symptom,measure,points,weeks,excluded,lastDay,endDay};
}
function exportCsv(model,{demo=false}={}){
 const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',rows=[['Fictional example','Course start','Course day','Date','Phase','Symptom','Measure','Value','State']];
 for(const p of model.points)rows.push([demo?'Yes':'No',model.course.start,p.day,p.date,p.phase==='after'?'After last session':'During treatment',model.symptom,measures[model.measure].label,p.label,p.state]);
 return rows.map(r=>r.map(q).join(',')).join('\n');
}
function chart(model){
 const ticks=measures[model.measure].ticks,W=820,H=330,L=92,R=24,Tp=24,B=52,iw=W-L-R,ih=H-Tp-B,n=model.lastDay;
 const x=d=>L+(n===1?iw/2:(d-1)/(n-1)*iw),y=v=>Tp+ih-v/(ticks.length-1)*ih;
 let svg=`<svg class="cycle-svg radiation-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(K?.symptoms[model.symptom]?.name||model.symptom)} by day of the radiotherapy course">`;
 if(model.endDay&&model.endDay<n)svg+=`<rect x="${x(model.endDay+.5)}" y="${Tp}" width="${L+iw-x(model.endDay+.5)}" height="${ih}" fill="#f1ede1"></rect><text class="cycle-axis" x="${(x(model.endDay+.5)+L+iw)/2}" y="${Tp+14}" text-anchor="middle">After the last session</text>`;
 ticks.forEach((t,i)=>{svg+=`<line x1="${L}" x2="${W-R}" y1="${y(i)}" y2="${y(i)}" stroke="#dfe3d8"></line><text class="cycle-axis" x="${L-10}" y="${y(i)+4}" text-anchor="end">${esc(t)}</text>`;});
 for(let d=1;d<=n;d++)if(d===1||d%7===0||d===n)svg+=`<text class="cycle-axis" x="${x(d)}" y="${H-24}" text-anchor="middle">${d}</text>`;
 if(model.endDay)svg+=`<line x1="${x(model.endDay+.5)}" x2="${x(model.endDay+.5)}" y1="${Tp}" y2="${Tp+ih}" stroke="#7d5280" stroke-dasharray="5 4"></line>`;
 let path='';for(let i=0;i<model.points.length;i++){const p=model.points[i];if(p.state!=='value'){path='';continue;}const prev=model.points[i-1];if(prev?.state==='value')svg+=`<path d="M${x(prev.day)} ${y(prev.value)}H${x(p.day)}V${y(p.value)}" fill="none" stroke="#28564b" stroke-width="2.4"></path>`;}
 for(const p of model.points){if(p.state!=='value')continue;svg+=`<circle role="button" tabindex="0" data-date="${p.date}" cx="${x(p.day)}" cy="${y(p.value)}" r="6" fill="${p.phase==='after'?'#7d5280':'#28564b'}" stroke="#fff" stroke-width="2"><title>Day ${p.day} · ${esc(dateLabel(p.date))} · ${esc(p.label)}</title></circle>`;}
 svg+=`<text class="cycle-axis" x="${L+iw/2}" y="${H-4}" text-anchor="middle">Day of the course · day 1 is the recorded course start date</text></svg>`;
 return svg;
}
function mount(container,report,{symptom='',measure='severity',onSelect,download,demo=false,preferences={}}={}){
 const sel={symptom:preferences.rtSymptom||symptom,measure:preferences.rtMeasure||measure,course:preferences.rtCourse||''};
 function render(){
  const model=build(report,sel);preferences.rtSymptom=model.symptom;preferences.rtMeasure=model.measure;preferences.rtCourse=model.course?.key||'';
  container.classList.add('cycle-comparison','radiation-course');
  if(!model.course){container.innerHTML=`<div class="chart-card-heading"><div><p class="eyebrow">Within a radiotherapy course</p><h2>Follow changes across the course.</h2></div></div><p class="small">Choose Radiotherapy in Treatment details, add the course start date, and save your days. Check-ins from the course will line up here by treatment day and by week.</p>${model.excluded.noStart?'<p class="tiny">Some radiotherapy records have no course start date, so they stay in the dated timeline only.</p>':''}`;return;}
  const c=model.course,name=K?.symptoms[model.symptom]?.name||model.symptom;
  container.innerHTML=`<div class="chart-card-heading"><div><p class="eyebrow">Within a radiotherapy course</p><h2>Follow changes across the course.</h2><p class="small">${esc(c.site||'Radiotherapy')} · started ${esc(dateLabel(c.start))}${c.end?' · last session '+esc(dateLabel(c.end)):' · course end date not recorded'}${c.planned?' · '+esc(c.planned)+' sessions planned':''}. Day 1 is the course start date.</p></div><button type="button" class="secondary cycle-download">Download course data</button></div><div class="cycle-controls rt-controls"><div><label for="rt-symptom">Symptom</label><select id="rt-symptom">${model.symptomIds.map(id=>`<option value="${esc(id)}" ${id===model.symptom?'selected':''}>${esc(K?.symptoms[id]?.name||id)}</option>`).join('')}</select></div><div><label for="rt-measure">Show</label><select id="rt-measure">${Object.entries(measures).map(([k,m])=>`<option value="${k}" ${k===model.measure?'selected':''}>${m.label}</option>`).join('')}</select></div>${model.courses.length>1?`<div><label for="rt-course">Course</label><select id="rt-course">${model.courses.map(x=>`<option value="${x.key}" ${x.key===c.key?'selected':''}>Started ${esc(dateLabel(x.start))}</option>`).join('')}</select></div>`:''}</div><div class="chart-scroll">${chart(model)}</div><p class="small cycle-notice">${model.endDay?'The shaded area is after the last session. Reactions can continue for a short time after treatment ends, so a high rating after that date is recorded as reported, not interpreted.':'Add the course end date in Treatment details to mark the last session.'} The chart shows recorded values only. Gaps stay open, and an unrated report stays unrated.</p><div class="cycle-table-wrap" style="border-top:0;padding-top:0"><h3 class="rt-week-title">Week by week · ${esc(name)} · ${esc(measures[model.measure].label.toLowerCase())}</h3><table class="cycle-table rt-week-table"><thead><tr><th scope="col">Period</th><th scope="col">Dates</th><th scope="col">Highest recorded</th><th scope="col">Check-in days</th></tr></thead><tbody>${model.weeks.map(w=>`<tr class="rt-${w.phase}"><th scope="row">${esc(w.label)}</th><td>${esc(dateLabel(w.from))}–${esc(dateLabel(w.to))}</td><td>${w.peakDate?`<button type="button" data-date="${w.peakDate}">${esc(w.peakLabel)}<small>${esc(dateLabel(w.peakDate))}</small></button>`:`<span class="cycle-state-missing">${esc(w.peakLabel)}</span>`}</td><td>${w.recorded} of ${w.days}</td></tr>`).join('')}</tbody></table></div>`;
  const change=(id,key)=>{const el=container.querySelector('#'+id);if(el)el.addEventListener('change',e=>{sel[key]=e.target.value;if(key==='symptom'){}render();});};
  change('rt-symptom','symptom');change('rt-measure','measure');change('rt-course','course');
  container.querySelector('.cycle-download')?.addEventListener('click',()=>download?.(exportCsv(model,{demo}),demo?'Betweenwell-fictional-radiotherapy-course.csv':'Betweenwell-radiotherapy-course.csv'));
  container.querySelectorAll('[data-date]').forEach(el=>{const pick=()=>onSelect?.(el.dataset.date,model.symptom);el.addEventListener('click',pick);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();}});});
 }
 render();
}
// Fictional 15-session course (Mon–Fri, started Nov 2) followed by one week of recovery.
function demoState(){
 const records=[],start='2026-11-02',end='2026-11-20',last='2026-11-27';
 const skin=[0,0,0,1,1,1,1,1,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,2,2,2],fatigue=[0,0,1,1,1,1,1,2,2,2,2,2,2,3,3,3,3,3,3,2,2,2,2,2,1,1],pain=[0,0,0,0,0,1,1,0,1,1,1,1,1,1,2,2,2,2,1,1,1,1,1,0,0,0];
 const missing=new Set([5,6,12,13,19]);let sessions=0;
 const S=T.SEVERITY,F=T.FREQUENCY,I=T.INTERFERENCE_STANDARD;
 for(let i=0;i<26;i++){if(missing.has(i))continue;const date=T.shiftDate(start,i),dow=new Date(date+'T12:00:00Z').getUTCDay();
  for(let j=0;j<=i;j++){}
  sessions=Math.min(15,[...Array(i+1).keys()].filter(k=>{const d=new Date(T.shiftDate(start,k)+'T12:00:00Z').getUTCDay();return d>0&&d<6&&T.shiftDate(start,k)<=end;}).length);
  const mk=(id,v,time,note,freqBase=1)=>({id,reported:true,count:'',frequency:v===0?'Never':F[Math.min(4,freqBase+Math.floor(v/1.5))],severity:S[v],interferenceStandard:I[Math.min(4,Math.max(0,v-1))],time,day:'Today',interference:'Not recorded',notes:note});
  const symptoms=[mk('skin',skin[i],'All day','Fictional example check-in.',1),mk('fatigue',fatigue[i],'Afternoon','Fictional example.',2)];
  if(pain[i]>0)symptoms.push(mk('pain',pain[i],'Evening','Fictional example.',1));
  const draft={symptoms,meals:[],medications:[],fluids:[],rest:[],barriers:[],notes:[{kind:'My note',text:'Fictional check-in for the course demonstration.'}],reporter:{role:'patient'},temperature:null,originals:['Fictional example data for charts.']};
  records.push({id:'fictional-rt-'+date,date,draft,profile:{name:'Alex Morgan',cancer:'Breast cancer',treatment:'radiation',lastTreatment:date<=end&&dow>0&&dow<6?date:end,radiotherapy:{site:'Left breast',completedFractions:String(sessions),totalFractions:'15',startDate:start,endDate:end,status:date>end?'completed':'in-treatment'},reporter:{role:'patient'}},savedAt:Date.parse(date+'T22:00:00Z')});
 }
 return {version:4,date:last,profile:{name:'Alex Morgan',cancer:'Breast cancer',treatment:'radiation',lastTreatment:end},draft:{symptoms:[],meals:[],medications:[],fluids:[],rest:[],notes:[],temperature:null,originals:[]},records,questions:[],messages:[],dirty:false,savedDraftId:null};
}
const api={RT_SYMPTOMS,measures,build,exportCsv,mount,demoState};root.BetweenwellRadiationCourse=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
