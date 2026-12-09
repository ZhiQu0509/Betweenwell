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

function build(records,{watch=[],names={},max=14,assess=null}={}){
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
 const watched=new Set(watch),groups={fever:[],notListed:[],flagged:[],usual:[]};
 for(const [id,list] of bySymptom){
  const name=names[id]||id;
  const rated=list.filter(x=>x.sev>0),worst=rated.reduce((m,x)=>Math.max(m,x.sev),0);
  let ev=null;try{ev=assess?assess(id):null;}catch(e){ev=null;}
  const listed=ev?ev.level==='usual':watched.has(id);
  const flags=[];
  if(worst>=3)flags.push('You rated it '+SEV[worst].toLowerCase()+' on '+rated.filter(x=>x.sev===worst)[0].date);
  for(let k=1;k<rated.length;k++){if(rated[k].sev-rated[k-1].sev>=2){flags.push('Your rating rose by 2 steps or more on '+rated[k].date);break;}}
  if(list.some(x=>x.heavy))flags.push('You said it got in the way of daily activities');
  const reasons=(listed?[]:['Not on the usual list for this treatment']).concat(flags);
  const entry={id,name,reasons,days:list.length,worst:rated.length?SEV[worst]:'Not rated',first:list[0].date,last:list[list.length-1].date,flags,listed,
    evidence:ev&&ev.text?ev.text:'',anchor:ev&&ev.anchor||'',evLevel:ev?ev.level:null};
  (!listed?groups.notListed:flags.length?groups.flagged:groups.usual).push(entry);
 }
 if(fever.length)groups.fever.push({id:'fever',name:'Temperature',reasons:['Recorded at or above 38 °C (100.4 °F)'],days:fever.length,worst:fever.reduce((m,x)=>Math.max(m,x.c),0)+' °C',flags:['Recorded at or above 38 °C (100.4 °F), the line the sources give for calling your care team'],listed:false,evidence:'',anchor:'fever'});
 for(const k of ['notListed','flagged','usual'])groups[k].sort((x,y)=>y.flags.length-x.flags.length||y.days-x.days);
 const ask=[...groups.fever,...groups.notListed,...groups.flagged],usual=groups.usual;
 return {dayCount:days.length,from:days[0]?.date||'',to:days[days.length-1]?.date||'',usual,ask,groups};
}

const GROUP_TITLES=[['fever','Fever line'],['notListed','Not on the usual list for your treatment'],['flagged','On the usual list, but you rated it severe or it limited your day'],['usual','On the usual list, no flags']];
function text(brief,{questions=[]}={}){
 if(!brief.dayCount)return 'No saved days yet.';
 const L=['Brief for my visit',`${brief.dayCount} recorded day${brief.dayCount===1?'':'s'}, ${brief.from} to ${brief.to}`];
 for(const [k,t] of GROUP_TITLES){const g=brief.groups[k];if(!g.length)continue;L.push('',t);
  for(const a of g)L.push(`- ${a.name}: ${a.days} of ${brief.dayCount} days, worst: ${a.worst}${a.flags.length?' ('+a.flags.join('; ')+')':''}`);}
 if(questions.length){L.push('','My questions');for(const q of questions)L.push('- '+q);}
 L.push('','Severity is the patient\'s own rating. "Usual" means listed in the patient information for the treatment. The groups come from simple rules and are not a clinician\'s assessment.');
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
function row(a,total,group){
 const P=root.BetweenwellPictogram;
 const you=a.days+' of '+total+' day'+(total===1?'':'s')+' · worst: '+esc(a.worst);
 const flags=a.flags&&a.flags.length?'<ul class="bx-flags">'+a.flags.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul>':'';
 let like='';
 if(a.id!=='fever'){
  const pic=P&&a.evidence?P.fromText(a.evidence):null;
  const src=a.anchor?' <a href="evidence.html#'+esc(a.anchor)+'" target="_blank" rel="noopener">Source</a>':'';
  if(group==='notListed')like='<div class="bx-like"><span class="bx-k">Patients like you</span><span>'+(a.evidence&&!pic?esc(a.evidence):'Not on the usual list for your treatment.')+src+'</span></div>';
  else if(pic)like='<div class="bx-like"><span class="bx-k">Patients like you</span><span>'+pic+src+'</span></div>';
  else like='<div class="bx-like"><span class="bx-k">Patients like you</span><span>Common with this treatment. Our sources give no reliable count.'+src+'</span></div>';
 }
 return '<li class="bx"><strong class="bx-name">'+esc(a.name)+'</strong><div class="bx-you"><span class="bx-k">You</span><span>'+you+'</span></div>'+flags+like+'</li>';
}
function html(b){
 const note='<p class="tiny bx-note">Severity is your own rating. “Usual” means listed in the patient information for your treatment. A symptom is flagged when you rate it severe, your rating rises by 2 steps or more, or it got in the way of daily life (<a href="evidence.html#flags" target="_blank" rel="noopener">sources</a>). These rules are a first version, not yet tested against clinician judgement, and not a clinician’s assessment.</p>';
 let out='<div class="bx-groups">';
 for(const [k,t] of GROUP_TITLES){const g=b.groups[k];if(!g.length)continue;out+='<section class="bx-group bx-'+k+'"><h3>'+esc(t)+'</h3><ul>'+g.map(a=>row(a,b.dayCount,k)).join('')+'</ul></section>';}
 if(!b.ask.length&&!b.usual.length)out+='<p class="small">Nothing recorded.</p>';
 return out+'</div>'+note;
}
const api={build,text,rhythm,active,row,html};
root.BetweenwellVisitBrief=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
