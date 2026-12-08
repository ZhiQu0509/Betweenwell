(function(root){
'use strict';
const T=root.BetweenwellTrends||(typeof require==='function'?require('./trends-core.js'):null);
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const P=root.BetweenwellProAssessment||(typeof require==='function'?require('./pro-assessment.js'):null);
const CHEMO=['paclitaxel','ac','tc','capecitabine'];
const measures={severity:{label:'Severity',ticks:T.SEVERITY,field:'severity'},frequency:{label:'Frequency',ticks:['Never','Rarely','Occasionally','Frequently','Almost constantly'],field:'frequency'},interferenceStandard:{label:'Daily activity interference',ticks:['Not at all','A little bit','Somewhat','Quite a bit','Very much'],field:'interferenceStandard'},interference:{label:'Legacy activity description',ticks:T.INTERFERENCE,field:'interference'},presence:{label:'Presence',ticks:['No','Yes'],field:'presence'},amount:{label:'Amount',ticks:['Not at all','A little bit','Somewhat','Quite a bit','Very much'],field:'amount'},count:{label:'Episode count',ticks:null,field:'count'}};
const colors=['#28564b','#a16c32','#6c6893','#327b95','#995854','#6c853e','#7b6c54','#7d5280'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const dateLabel=x=>new Date(x+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const number=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(Number(x))?Number(x):null;
const cycleDay=(date,start)=>T.validDate(date)&&T.validDate(start)?Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(start+'T12:00:00Z'))/86400000)+1:null;
const sourceKey=(id,date)=>String(id??'record')+'|'+date;
function combine(reports,measure){
 if(!reports.length)return {value:null,reported:false,label:'Not reported',state:'unreported'};
 const config=measures[measure]||measures.severity;
 if(config.ticks){const values=reports.map(r=>config.ticks.indexOf(measure==='frequency'?({Sometimes:'Occasionally',Often:'Frequently'}[r[config.field]]||r[config.field]):r[config.field])).filter(n=>n>=0);const value=values.length?Math.max(...values):null;return {value,reported:true,label:value===null?(measure==='severity'?'Not rated':config.label+' not recorded'):config.ticks[value],state:value===null?'unrated':'value'};}
 const valid=reports.filter(r=>{const n=number(r.count);return n!==null&&n>=0&&Number.isInteger(n);});
 const times=valid.map(r=>r.time),disjoint=valid.length>1&&times.every(t=>['Morning','Afternoon','Evening','Overnight'].includes(t))&&new Set(times).size===times.length;
 if(valid.length>1&&!disjoint)return {value:null,reported:true,label:'Overlapping counts',state:'ambiguous'};
 const known=valid.reduce((sum,r)=>sum+Number(r.count),0);
 if(!valid.length)return {value:null,reported:true,label:'Count not recorded',state:'unrated'};
 if(valid.length<reports.length)return {value:null,knownCount:known,reported:true,label:known+' known; incomplete',state:'partial'};
 return {value:known,reported:true,label:String(known),state:'value'};
}
function build(input,options={}){
 const report=input?.days?input:T.build(input||{},options),groups=new Map(),sources=new Map(),excluded={missingContext:0,conflictingContext:0,beforeStart:0,afterNextStart:0,nonChemotherapy:0};
 const seen=new Set(),excludedDays={beforeStart:new Set(),afterNextStart:new Set(),conflictingContext:new Set()};
 for(const day of report.days||[])for(const context of day.contexts||[]){
  const p=context.profile||{},t=p.treatment,c=p.chemo||{},key=sourceKey(context.sourceRecordId,context.recordDate||day.date),fingerprint=JSON.stringify([key,t,c.cycleStart,c.cycleNumber]);
  if(seen.has(fingerprint))continue;seen.add(fingerprint);
  if(!CHEMO.includes(t)){excluded.nonChemotherapy++;continue;}
  const n=number(c.cycleNumber);if(!T.validDate(c.cycleStart)||!Number.isInteger(n)||n<1){excluded.missingContext++;continue;}
  const groupKey=t+'|'+c.cycleStart;
  if(!groups.has(groupKey))groups.set(groupKey,{key:groupKey,treatment:t,start:c.cycleStart,numbers:new Set(),rows:new Map(),sources:[]});
  const group=groups.get(groupKey);group.numbers.add(n);group.sources.push(context);
  if(sources.has(key)&&sources.get(key)!==groupKey){sources.set(key,null);excluded.conflictingContext++;}else if(!sources.has(key))sources.set(key,groupKey);
 }
 let cycles=[...groups.values()].filter(g=>{if(g.numbers.size!==1){excluded.conflictingContext++;return false;}return true;}).sort((a,b)=>a.start.localeCompare(b.start)||a.treatment.localeCompare(b.treatment));
 const validKeys=new Set(cycles.map(c=>c.key));
 for(const cycle of cycles){cycle.number=[...cycle.numbers][0];cycle.label='Cycle '+cycle.number;cycle.nextStart=cycles.filter(c=>c.treatment===cycle.treatment&&c.start>cycle.start).sort((a,b)=>a.start.localeCompare(b.start))[0]?.start||null;}
 function groupFor(context,day){const key=sources.get(sourceKey(context.sourceRecordId,context.recordDate||day.date));return validKeys.has(key)?groups.get(key):null;}
 function rowFor(cycle,date){const day=cycleDay(date,cycle.start);if(day<1){const set=excludedDays.beforeStart,tag=cycle.key+'|'+date;if(!set.has(tag)){set.add(tag);excluded.beforeStart++;}return null;}if(cycle.nextStart&&date>=cycle.nextStart){const set=excludedDays.afterNextStart,tag=cycle.key+'|'+date;if(!set.has(tag)){set.add(tag);excluded.afterNextStart++;}return null;}if(day>366){const set=excludedDays.conflictingContext,tag=cycle.key+'|'+date;if(!set.has(tag)){set.add(tag);excluded.conflictingContext++;}return null;}if(!cycle.rows.has(date))cycle.rows.set(date,{date,day,recorded:true,reports:[],status:[]});return cycle.rows.get(date);}
 for(const day of report.days||[]){
  for(const context of day.contexts||[]){const group=groupFor(context,day);if(!group)continue;const row=rowFor(group,day.date);if(row&&!row.status.includes(context.status))row.status.push(context.status);}
  for(const symptom of day.rawSymptoms||[]){const key=sources.get(sourceKey(symptom.sourceRecordId,symptom.recordDate||day.date));if(!validKeys.has(key))continue;const group=groups.get(key),row=rowFor(group,day.date);if(!row)continue;
   const duplicate=row.reports.some(s=>JSON.stringify([s.id,s.time,s.count,s.frequency,s.severity,s.interference,s.interferenceStandard,s.presence,s.amount,s.baselineCount,s.clinicalDetails,s.assessmentVersion,s.recallPeriod,s.notes,s.reporter])===JSON.stringify([symptom.id,symptom.time,symptom.count,symptom.frequency,symptom.severity,symptom.interference,symptom.interferenceStandard,symptom.presence,symptom.amount,symptom.baselineCount,symptom.clinicalDetails,symptom.assessmentVersion,symptom.recallPeriod,symptom.notes,symptom.reporter]));if(!duplicate)row.reports.push({...symptom});
  }
 }
 const treatments=[...new Set(cycles.map(c=>c.treatment))];
 const treatment=treatments.includes(options.treatment)?options.treatment:treatments[0]||'';
 cycles=cycles.filter(c=>c.treatment===treatment);
 const symptomIds=[...new Set(cycles.flatMap(c=>[...c.rows.values()].flatMap(d=>d.reports.map(r=>r.id))))];
 const symptom=symptomIds.includes(options.symptom)?options.symptom:symptomIds[0]||options.symptom||'nausea';
 const measure=options.measure==='count'&&!K?.symptoms[symptom]?.countUnit?'severity':measures[options.measure]?options.measure:'severity';
 const selected=options.cycles?new Set(options.cycles):null;
 const maxDay=Math.max(1,...cycles.flatMap(c=>[...c.rows.values()].map(d=>d.day)));
 const days=Array.from({length:maxDay},(_,i)=>i+1);
 cycles=cycles.map(c=>({key:c.key,treatment:c.treatment,start:c.start,nextStart:c.nextStart,number:c.number,label:c.label,selected:!selected||selected.has(c.key),points:days.map(day=>{
  const date=T.shiftDate(c.start,day-1),row=c.rows.get(date);
  if(c.nextStart&&date>=c.nextStart)return {day,date,value:null,state:'outside-cycle',label:'Next cycle started',reported:false,recorded:false};
  if(date<report.coverage.start||date>report.coverage.end)return {day,date,value:null,state:'outside-range',label:'Outside date range',reported:false,recorded:false};
  if(!row)return {day,date,value:null,state:'missing',label:'No check-in',reported:false,recorded:false};
  const reports=row.reports.filter(s=>s.id===symptom);return {day,date,recorded:true,status:row.status.join(' + '),reports,...combine(reports,measure)};
 })}));
 return {cycles,treatments,treatment,symptomIds,symptom,measure,days,excluded,range:{start:report.coverage.start,end:report.coverage.end}};
}
function exportCsv(model,{demo=false}={}){
 const rows=[['Dataset','Treatment','Cycle','Cycle start','Cycle day','Date','Symptom','Measure','Value','Record state','Status','Assessment version','Recall period']];
 for(const c of model.cycles.filter(c=>c.selected))for(const p of c.points)rows.push([demo?'Fictional example':'Patient records',K?.treatments[c.treatment]?.name||c.treatment,c.number,c.start,p.day,p.date,K?.symptoms[model.symptom]?.name||model.symptom,measures[model.measure].label,p.value??'',p.label,p.status||'',p.reports?.length?[...new Set(p.reports.map(r=>r.assessmentVersion||'Legacy daily diary'))].join(' | '):'',p.reports?.length?[...new Set(p.reports.map(r=>r.recallPeriod||'Reported day — legacy diary'))].join(' | '):'']);
 return rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
}
function chart(model){
 const shown=model.cycles.filter(c=>c.selected),cfg=measures[model.measure],W=980,H=300,left=155,right=25,top=25,bottom=245,width=W-left-right,height=bottom-top,max=cfg.ticks?cfg.ticks.length-1:Math.max(1,...shown.flatMap(c=>c.points.map(p=>p.value).filter(finite))),x=day=>left+(model.days.length===1?width/2:(day-1)*width/Math.max(1,model.days.length-1)),y=value=>bottom-value/Math.max(1,max)*height;
 const tickValues=cfg.ticks?cfg.ticks.map((label,value)=>({label,value})):Array.from(new Set([0,...Array.from({length:Math.min(5,max)},(_,i)=>Math.ceil((i+1)*max/Math.min(5,max)))])).map(value=>({value,label:value}));
 let svg=`<svg class="cycle-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.label)} by day of chemotherapy cycle"><title>${esc(cfg.label)} by cycle day</title>`;
 for(const t of tickValues)svg+=`<line x1="${left}" x2="${W-right}" y1="${y(t.value)}" y2="${y(t.value)}" stroke="#e0e5dc"/><text x="${left-12}" y="${y(t.value)+4}" text-anchor="end" class="cycle-axis">${esc(t.label)}</text>`;
 model.days.forEach(day=>{if(model.days.length<=14||day===1||day===model.days.length||day%Math.ceil(model.days.length/12)===0)svg+=`<text x="${x(day)}" y="268" text-anchor="middle" class="cycle-axis">${day}</text>`;});
 svg+=`<text x="${left+width/2}" y="293" text-anchor="middle" class="cycle-axis">Day of cycle · day 1 is the recorded cycle start date</text>`;
 shown.forEach((c,i)=>{const color=colors[i%colors.length];let previous=null;for(const p of c.points){if(!finite(p.value)){previous=null;continue;}if(previous&&p.day===previous.day+1)svg+=`<path d="M ${x(previous.day)} ${y(previous.value)} ${cfg.ticks?'H '+x(p.day)+' V '+y(p.value):'L '+x(p.day)+' '+y(p.value)}" fill="none" stroke="${color}" stroke-width="2.5"/>`;const title=c.label+' · Day '+p.day+' · '+dateLabel(p.date)+' · '+cfg.label+': '+p.label;svg+=`<circle cx="${x(p.day)}" cy="${y(p.value)}" r="5.5" fill="${color}" stroke="#fffefa" stroke-width="2" role="button" tabindex="0" data-cycle-date="${esc(p.date)}" aria-label="${esc(title)}"><title>${esc(title)}</title></circle>`;previous=p;}});
 return svg+'</svg>';
}
function preparePreferences(preferences,{symptom='',measure='severity',demo=false}={}){
 const key=demo?'example':'records';if(!preferences[key])preferences[key]={symptom,measure,treatment:'',cycles:null};const selection=preferences[key];
 if(selection.parentSymptom!==symptom)selection.symptom=symptom;
 if(selection.parentMeasure!==measure)selection.measure=measure;
 selection.parentSymptom=symptom;selection.parentMeasure=measure;return selection;
}
function measureChoices(model){
 const attrs=P?.get(model.symptom,{treatment:model.treatment})?.attributes||['severity','frequency','interference'],mapped=attrs.map(a=>a==='interference'?'interferenceStandard':a),reports=model.cycles.flatMap(c=>c.points.flatMap(p=>p.reports||[]));
 const has=(id)=>reports.some(r=>{const value=r[measures[id].field];return measures[id].ticks?measures[id].ticks.includes(id==='frequency'?({Sometimes:'Occasionally',Often:'Frequently'}[value]||value):value):number(value)!==null;});
 const ids=Object.keys(measures).filter(id=>id==='count'?!!K?.symptoms[model.symptom]?.countUnit:id==='interference'?has(id):mapped.includes(id)||has(id));
 return ids.map(id=>({id,label:id==='severity'&&!mapped.includes(id)?'Earlier severity rating':id==='frequency'&&!mapped.includes(id)?'Earlier frequency rating':measures[id].label,hasValues:has(id)}));
}
function preferredMeasure(model,current,{seekValues=false}={}){
 const choices=measureChoices(model);if(choices.some(c=>c.id===current)&&(!seekValues||choices.find(c=>c.id===current).hasValues))return current;
 for(const id of ['count','frequency','severity','interferenceStandard','presence','amount','interference'])if(choices.some(c=>c.id===id&&c.hasValues))return id;
 return choices[0]?.id||current||'severity';
}
function mount(container,report,{symptom='',measure='severity',onSelect,download,demo=false,preferences={}}={}){
 const selection=preparePreferences(preferences,{symptom,measure,demo});
 function render(){let model=build(report,selection);
  if(model.cycles.length&&selection.cycles?.length&&!model.cycles.some(c=>c.selected)){selection.cycles=null;model=build(report,selection);}
  if(model.cycles.length){selection.treatment=model.treatment;const selected=preferredMeasure(model,model.measure);if(selected!==model.measure){selection.measure=selected;model=build(report,selection);}else selection.measure=model.measure;}
  const shown=model.cycles.filter(c=>c.selected),n=model.excluded;
  const unknown=n.missingContext+n.conflictingContext+n.beforeStart+n.afterNextStart;
  container.classList.add('cycle-comparison');
  if(!model.cycles.length){container.innerHTML=`<div class="chart-card-heading"><div><p class="eyebrow">Across chemotherapy cycles</p><h2>Compare the same day of each cycle.</h2></div></div><p class="small">Add a chemotherapy cycle number and cycle start date in Treatment details, then save the day. Records from at least two cycles will appear here together.</p>${n.nonChemotherapy?'<p class="tiny">Radiotherapy and targeted therapy remain in the dated timeline. This comparison uses chemotherapy cycles.</p>':''}`;return;}
  container.innerHTML=`<div class="chart-card-heading"><div><p class="eyebrow">Across chemotherapy cycles</p><h2>Compare the same day of each cycle.</h2><p class="small">Line up reported symptoms by cycle day, with day 1 at each recorded cycle start.</p></div><button type="button" class="secondary cycle-download">Download cycle data</button></div><div class="cycle-controls"><div><label for="cycle-treatment">Chemotherapy</label><select id="cycle-treatment">${model.treatments.map(t=>`<option value="${esc(t)}" ${t===model.treatment?'selected':''}>${esc(K?.treatments[t]?.name||t)}</option>`).join('')}</select></div><div><label for="cycle-symptom">Symptom</label><select id="cycle-symptom">${(model.symptomIds.length?model.symptomIds:[model.symptom]).map(s=>`<option value="${esc(s)}" ${s===model.symptom?'selected':''}>${esc(K?.symptoms[s]?.name||s)}</option>`).join('')}</select></div><div><label for="cycle-measure">Show</label><select id="cycle-measure">${measureChoices(model).map(({id:m,label})=>`<option value="${m}" ${m===model.measure?'selected':''}>${label}</option>`).join('')}</select></div></div><fieldset class="cycle-choices"><legend>Cycles to compare</legend>${model.cycles.map((c,i)=>`<label><input type="checkbox" data-cycle-key="${esc(c.key)}" ${c.selected?'checked':''}><i style="background:${colors[shown.indexOf(c)%colors.length]||'#b8c1b3'}"></i><span>${esc(c.label)}<small>Started ${esc(dateLabel(c.start))}</small></span></label>`).join('')}</fieldset>${shown.length?`<div class="chart-scroll">${chart(model)}</div>`:'<p class="small">Choose one or more cycles to show their reports.</p>'}${model.cycles.length<2?'<p class="cycle-notice">One cycle is available in this date range. Widen the dates or save another cycle with its own number and start date to compare them.</p>':''}<p class="tiny">The chart shows recorded values only. Gaps are left open. A symptom without a rating stays unrated, and an explicit zero stays zero. Click a point to read that day’s report.</p>${unknown?'<p class="tiny">'+unknown+' record context(s) need a cycle number, a valid cycle start date, or a consistent date before they can be aligned.</p>':''}<details class="cycle-table-wrap"><summary>Read the cycle-day comparison as a table</summary><div class="chart-scroll"><table class="cycle-table"><caption class="sr-only">${esc(measures[model.measure].label)} of ${esc(K?.symptoms[model.symptom]?.name||model.symptom)} aligned by cycle day.</caption><thead><tr><th scope="col">Cycle day</th>${shown.map(c=>`<th scope="col">${esc(c.label)}<small>${esc(dateLabel(c.start))}</small></th>`).join('')}</tr></thead><tbody>${model.days.map((day,index)=>`<tr><th scope="row">Day ${day}</th>${shown.map(c=>{const p=c.points[index];return `<td class="cycle-state-${p.state}">${p.recorded?`<button type="button" data-cycle-date="${p.date}">${esc(p.label)}<small>${esc(dateLabel(p.date))}${p.status==='draft'?' · Draft':''}</small></button>`:`<span>${esc(p.label)}<small>${esc(dateLabel(p.date))}</small></span>`}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  const change=(id,key)=>container.querySelector('#'+id).addEventListener('change',e=>{selection[key]=e.target.value;if(key==='treatment')selection.cycles=null;if(key==='symptom'){const changed=build(report,selection);selection.measure=preferredMeasure(changed,changed.measure,{seekValues:true});}render();});
  change('cycle-treatment','treatment');change('cycle-symptom','symptom');change('cycle-measure','measure');
  container.querySelectorAll('[data-cycle-key]').forEach(input=>input.addEventListener('change',()=>{selection.cycles=[...container.querySelectorAll('[data-cycle-key]:checked')].map(el=>el.dataset.cycleKey);render();}));
  container.querySelectorAll('[data-cycle-date]').forEach(el=>{const select=()=>onSelect?.(el.dataset.cycleDate,model.symptom);el.addEventListener('click',select);if(el.tagName.toLowerCase()!=='button')el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});});
  container.querySelector('.cycle-download').addEventListener('click',()=>download?.(exportCsv(model,{demo}),demo?'Betweenwell-fictional-cycle-comparison.csv':'Betweenwell-cycle-comparison.csv'));
 }
 render();
}
const api={CHEMO,measures,cycleDay,combine,build,exportCsv,preparePreferences,measureChoices,preferredMeasure,mount};root.BetweenwellCycleComparison=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
