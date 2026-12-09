(function(root){
'use strict';
// One-page brief for a visit: what is usual for the treatment, and the few things worth asking about.
// A doctor does not need a list of expected side effects. The brief separates them from the few that are new,
// getting worse, getting in the way of daily life, or a fever. The rules are simple and visible in each reason.
// It does not grade toxicity and it does not say a symptom is normal or abnormal.
const SEV=['None','Mild','Moderate','Severe','Very severe'];
const HEAVY_INTERFERENCE=/quite a bit|very much|needed help|could not do it/i;

const active=s=>!!s&&s.reported&&s.severity!=='None'&&s.presence!=='No'&&s.frequency!=='Never'&&String(s.count)!=='0'&&!/^explicitly reported no/i.test(s.notes||'');
const sevIndex=s=>Math.max(0,SEV.indexOf(s.severity));
const avg=a=>a.reduce((n,x)=>n+x,0)/a.length;

function build(records,{watch=[],names={},max=14}={}){
 const days=[...(records||[])].filter(r=>r&&r.draft).sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(-max);
 const bySymptom=new Map(),fever=[];
 for(const r of days){
  for(const s of r.draft.symptoms||[]){
   if(!active(s))continue;
   if(!bySymptom.has(s.id))bySymptom.set(s.id,[]);
   bySymptom.get(s.id).push({date:r.date,sev:sevIndex(s),sevName:s.severity||'Not rated',heavy:HEAVY_INTERFERENCE.test((s.interferenceStandard||'')+' '+(s.interference||''))});
  }
  const t=r.draft.temperature;
  if(t&&t.value!==''&&t.value!==undefined){const v=Number(t.value);const c=t.unit==='F'?(v-32)*5/9:t.unit==='C'?v:NaN;if(c>=38)fever.push({date:r.date,c:Math.round(c*10)/10});}
 }
 const watched=new Set(watch),usual=[],ask=[];
 for(const [id,list] of bySymptom){
  const name=names[id]||id,reasons=[];
  const rated=list.filter(x=>x.sev>0),worst=rated.reduce((m,x)=>Math.max(m,x.sev),0);
  if(!watched.has(id))reasons.push('Not on the usual list for this treatment');
  if(worst>=3)reasons.push('Rated '+SEV[worst].toLowerCase()+' on '+rated.filter(x=>x.sev===worst)[0].date);
  if(rated.length>=4){const half=Math.floor(rated.length/2),first=avg(rated.slice(0,half).map(x=>x.sev)),last=avg(rated.slice(-half).map(x=>x.sev));if(last-first>=1)reasons.push('Getting worse over the days recorded');}
  if(list.some(x=>x.heavy))reasons.push('Got in the way of daily activities');
  const entry={id,name,days:list.length,worst:rated.length?SEV[worst]:'Not rated',first:list[0].date,last:list[list.length-1].date};
  if(reasons.length)ask.push({...entry,reasons});else usual.push(entry);
 }
 if(fever.length)ask.unshift({id:'fever',name:'Temperature',days:fever.length,worst:fever.reduce((m,x)=>Math.max(m,x.c),0)+' °C',first:fever[0].date,last:fever[fever.length-1].date,reasons:['Recorded at or above 38 °C (100.4 °F), the fever line the sources give for contacting the team']});
 usual.sort((a,b)=>b.days-a.days);ask.sort((a,b)=>b.reasons.length-a.reasons.length||b.days-a.days);
 return {dayCount:days.length,from:days[0]?.date||'',to:days[days.length-1]?.date||'',usual,ask};
}

function text(brief,{questions=[]}={}){
 if(!brief.dayCount)return 'No saved days yet.';
 const L=['Brief for my visit',`${brief.dayCount} recorded day${brief.dayCount===1?'':'s'}, ${brief.from} to ${brief.to}`,'','Worth asking about'];
 if(brief.ask.length)for(const a of brief.ask)L.push(`- ${a.name}: ${a.reasons.join('; ')} (${a.days} day${a.days===1?'':'s'}, worst: ${a.worst})`);else L.push('- Nothing stood out by these rules.');
 L.push('','Usual for this treatment');
 if(brief.usual.length)for(const u of brief.usual)L.push(`- ${u.name}: ${u.days} day${u.days===1?'':'s'}, worst: ${u.worst}`);else L.push('- None recorded.');
 if(questions.length){L.push('','My questions');for(const q of questions)L.push('- '+q);}
 L.push('','These groups come from simple rules on what the patient recorded. They are not a clinician\'s assessment.');
 return L.join('\n');
}

// Encouragement and a gentle nudge based on how many of the last days have a saved record.
function rhythm(records,todayIso,windowDays=10){
 const day=iso=>Date.parse(iso+'T00:00:00Z');
 const today=day(todayIso),set=new Set((records||[]).map(r=>r.date));
 let recorded=0,lastGap=0;
 for(let i=0;i<windowDays;i++){const d=new Date(today-i*86400000).toISOString().slice(0,10);if(set.has(d))recorded++;}
 for(let i=0;i<windowDays;i++){const d=new Date(today-i*86400000).toISOString().slice(0,10);if(set.has(d))break;lastGap++;}
 let state='start';
 if(recorded>0)state=lastGap>=2?'gap':'going';
 return {recorded,window:windowDays,gapDays:lastGap,state};
}

function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
// One symptom as a visual row: name, severity pill, a four-step severity meter and a days bar.
function row(a,total){
 const lvl=Math.max(0,SEV.findIndex(x=>x===a.worst));
 const pct=total?Math.max(6,Math.round(100*a.days/total)):0;
 const steps=[1,2,3,4].map(i=>'<i'+(i<=lvl?' class="on"':'')+'></i>').join('');
 const why=a.reasons?'<div class="sx-why">'+a.reasons.map(r=>'<span>'+esc(r)+'</span>').join('')+'</div>':'';
 return '<li class="sx sx-l'+lvl+'"><div class="sx-head"><strong>'+esc(a.name)+'</strong><span class="sx-pill">'+esc(a.worst)+'</span></div><div class="sx-bars"><span class="sx-steps" aria-hidden="true">'+steps+'</span><span class="sx-days"><b><i style="width:'+pct+'%"></i></b><em>'+a.days+' of '+total+' recorded day'+(total===1?'':'s')+'</em></span></div>'+why+'</li>';
}
const api={build,text,rhythm,active,row};
root.BetweenwellVisitBrief=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
