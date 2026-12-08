(function(){
'use strict';
const SG=window.BetweenwellSymptomGuide,VB=window.BetweenwellVisitBrief,BM=window.BetweenwellBodyMap,Pathway=window.BetweenwellPathway,Rag=window.BetweenwellRag,C=window.BetweenwellWorkspaceCore,K=window.BreastKnowledge,L=window.BetweenwellCore,D=window.BetweenwellConversation,Treatment=window.BetweenwellTreatmentContext,P=window.BetweenwellProAssessment;
const main=document.getElementById('day-panels'),sidebar=document.getElementById('conversation');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=x=>JSON.parse(JSON.stringify(x));
const storageKey='betweenwell-workspace-v4';
const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
function load(){
 const current=read(storageKey);if(current?.version===4&&current.draft)return current;
 const fresh=C.initialState(C.localToday());
 // Keep earlier prototype records available without rewriting the old storage.
 for(const mode of ['chemo','radio']){const previous=read('betweenwell-demo-v1-'+mode);if(!previous)continue;
  if(previous.plan&&mode==='chemo')fresh.plan=previous.plan;
  for(const old of previous.records||[]){const draft=copy(fresh.draft);draft.originals=[old.original||''];
   draft.symptoms=(old.symptoms||[]).map(id=>({...C.blankSymptom(K.symptoms[id]?id:'other'),reported:true,count:id==='vomiting'?old.count||'':'',time:C.timeOfDay(old.timing)||'Time not recorded',day:'Recorded date',severity:(old.symptoms||[]).length===1?old.severity||'':'',interference:old.activity||'Not recorded',notes:old.dailyNote||''}));
   if(old.eating||old.mealNotes)draft.meals.push({name:'Meal note',time:'Time not recorded',note:[old.eating,old.mealNotes].filter(Boolean).join(' · ')});
   if(old.medStatus)draft.medications.push({name:'Medicine — earlier record',status:old.medStatus,time:'Time not recorded',note:old.medReason||''});
   if(old.sleep)draft.rest.push({name:'Sleep',duration:old.sleep,time:'Time not recorded',note:''});
   if(old.question&&!fresh.questions.includes(old.question))fresh.questions.push(old.question);
   fresh.records.push({id:'earlier-'+old.id,date:old.date,draft,profile:{...fresh.profile,treatment:mode==='radio'?'radiation':'unspecified'},savedAt:old.savedAt||0,earlier:true});
  }
 }
 return fresh;
}
function upgradeState(value){
 value.profile=Treatment.normalizeProfile(value.profile);value.draft.barriers=value.draft.barriers||[];
 value.draft.reporter=value.draft.reporter||copy(value.profile.reporter);return C.restoreForgottenDifficulties(value);
}
let setup=Pathway.getSetup(localStorage),pathway=Pathway.get(localStorage)||(setup?Pathway.idFor(setup.modalities):''),state=upgradeState(load()),pendingQuestion=null,skipped=[],voice,voiceBusy=false,recording=false,requesting=false,language='en',importing=false,linkError='',careSourceUrl='';
{const t=C.localToday?.();if(t&&state.date==='2026-11-25'&&t>state.date&&!state.dateMigrated){state.date=t;state.savedDraftId=null;state.dateMigrated=true;}}
const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{toast('This browser could not keep changes. Download a copy before closing.');}};
function toast(text){const el=document.getElementById('toast');el.textContent=text;el.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('visible'),3300);}
function treatment(){const t=K.treatments[state.profile.treatment]||K.treatments.unspecified;if(state.profile.treatment==='radiation'&&setup&&setup.cancer!=='breast')return {...t,name:'Radiotherapy'};const r=regimen();if(r&&state.profile.treatment!=='radiation'){const watch=Drugs.symptomsFor(r.id).filter(id=>K.symptoms[id]);return {...t,name:r.label.replace(/\s*\(.*?\)\s*/g,' ').trim(),type:'Chemotherapy',watch:watch.length?watch:t.watch,summary:(r.note?r.note+' ':'')+'Medicine information for this plan is under Your medicines in the guide. This prototype does not set a schedule or dose.'};}if(setup&&setup.cancer&&setup.cancer!=='breast'&&setup.modalities.includes('chemo')&&state.profile.treatment!=='radiation')return {...t,name:'Chemotherapy',summary:'Chemotherapy plan not chosen yet. Use Switch to pick your medicines.'};return t;}
function switchTreatment(next){
 if(state.profile.treatment===next)return;
 const key=state.date+'|'+state.profile.treatment;state.dayDrafts={...(state.dayDrafts||{}),[key]:{draft:copy(state.draft),profile:copy(state.profile),savedDraftId:state.savedDraftId,dirty:!!state.dirty,conversation:copy(state.conversation||null)}};
 const target=state.dayDrafts[state.date+'|'+next]||state.records.filter(x=>x.date===state.date&&x.profile?.treatment===next).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))[0];
 state.draft=copy(target?.draft||C.initialState(state.date).draft);state.savedDraftId=target?.savedDraftId||target?.id||null;
 const previousExample=Object.values(L.PLANS).some(plan=>plan.name===state.plan.name&&plan.text===state.plan.text);if(previousExample)state.plan={...L.PLANS[next==='radiation'?'radio':'chemo']};
 state.profile={...state.profile,treatment:next};state.draft.reporter=copy(state.profile.reporter);state=upgradeState(state);state.conversation=null;pendingQuestion=null;state.lastRecordUpdate=null;
}
function cancerName(){return Pathway.cancerLabel(setup?.cancer||'breast');}
function areaId(){return setup?.area||'';}
const Drugs=window.BetweenwellDrugs;let drugCache=['',[]];
function drugExtra(){const id=setup&&setup.modalities.includes('chemo')?(setup.regimen||''):'';if(!Drugs||!id)return [];if(drugCache[0]!==id)drugCache=[id,Drugs.passagesFor(id)];return drugCache[1];}
function regimen(){return Drugs&&setup&&setup.modalities.includes('chemo')&&setup.regimen&&setup.regimen!=='any-unsure'?Drugs.regimenById(setup.regimen):null;}
function pathwayLabel(){return pathway?Pathway.config[pathway].label:'Choose treatment';}
function updatePathwayChip(){const chip=document.getElementById('switch-pathway');if(chip)chip.innerHTML=pathway?'<strong>'+esc(pathwayLabel())+'</strong> · Switch':'Choose treatment';const guideLink=document.querySelector('[data-view="guide"]');if(guideLink)guideLink.textContent=pathway?Pathway.config[pathway].guide:'Treatment guide';}
function applyPathway(id){
 pathway=id;Pathway.set(localStorage,id);
 const cfg=Pathway.config[id];if(!cfg.treatments.includes(state.profile.treatment))switchTreatment(cfg.defaultTreatment);
 persist();updatePathwayChip();
}
function showChooser(){
 document.getElementById('pathway-overlay')?.remove();
 let draft=setup?{...setup,modalities:[...setup.modalities]}:{cancer:'',modalities:[],area:'',regimen:''};
 const overlay=document.createElement('div');overlay.id='pathway-overlay';overlay.className='pathway-overlay';document.body.appendChild(overlay);
 const draw=()=>{overlay.innerHTML=Pathway.chooserHTML(pathway,draft);
  overlay.querySelectorAll('[data-cancer]').forEach(b=>b.addEventListener('click',()=>{const before=draft.cancer;draft.cancer=b.dataset.cancer;if(before!==draft.cancer)draft.regimen='';if(draft.modalities.includes('radio')&&(!draft.area||draft.area===(Pathway.areaForCancer[before]||'')))draft.area=Pathway.areaForCancer[draft.cancer]||'';draw();overlay.querySelector('[data-modality]')?.scrollIntoView?.({block:'nearest'});}));
  overlay.querySelectorAll('[data-modality]').forEach(c=>c.addEventListener('change',()=>{const m=c.dataset.modality;draft.modalities=draft.modalities.filter(x=>x!==m);if(c.checked)draft.modalities.push(m);if(m==='radio'&&c.checked&&!draft.area)draft.area=Pathway.areaForCancer[draft.cancer]||'';if(!draft.modalities.includes('radio'))draft.area='';draw();overlay.querySelector(`[data-modality="${m}"]`)?.focus();}));
  overlay.querySelector('#pathway-regimen-select')?.addEventListener('change',e=>{draft.regimen=e.target.value;draw();overlay.querySelector('#pathway-regimen-select')?.focus();});
  overlay.querySelector('#pathway-area-select')?.addEventListener('change',e=>{draft.area=e.target.value;draw();overlay.querySelector('#pathway-area-select')?.focus();});
  overlay.querySelector('#pathway-continue')?.addEventListener('click',()=>{
   const id=Pathway.idFor(draft.modalities),changed=id!==pathway||draft.cancer!==setup?.cancer||draft.area!==setup?.area||draft.regimen!==setup?.regimen;
   setup={cancer:draft.cancer,modalities:[...draft.modalities],area:draft.area,regimen:draft.modalities.includes('chemo')?draft.regimen:''};Pathway.setSetup(localStorage,setup);
   applyPathway(id);state.profile.cancer=setup.cancer;state.profile.modalities=[...setup.modalities];
   if(setup.modalities.includes('radio')){state.profile.radiotherapy={...(state.profile.radiotherapy||{}),site:(!state.profile.radiotherapy?.site||Pathway.areas.some(a=>a.label===state.profile.radiotherapy.site))?Pathway.areaLabel(setup.area):state.profile.radiotherapy.site};}
   persist();overlay.remove();if(changed)location.hash==='#today'||!location.hash?null:location.hash='today';renderLeft();renderChat();toast(Pathway.config[id].label+' set up.');});
  overlay.querySelector('.pathway-card')?.focus();
 };
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape'&&pathway&&setup?.cancer)overlay.remove();});
 draw();
}
function activeView(){const hash=location.hash.slice(1);return ['care','guide','records','trends'].includes(hash)?hash:'today';}
function select(id,label,options,value,extra=''){
 const all=[...new Set([...options,...(value&&!options.includes(value)?[value]:[])])];
 return `<div><label for="${id}">${label}</label><select id="${id}" ${extra}>${all.map(o=>`<option value="${esc(o)}" ${o===value?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`;
}
function input(id,label,value,type='text',extra=''){return `<div><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}" ${extra}></div>`;}
function sourceLinks(sources){return `<div class="source-links">${sources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('')}</div>`;}
function route(view){if(location.hash==='#'+view)renderLeft();else location.hash=view;}
function flagHTML(flag){return `<section class="flag ${flag.level}" role="status"><h3>${esc(flag.title)}</h3><p>${esc(flag.detail)}</p><a href="${esc(flag.source.url)}" target="_blank" rel="noopener">${esc(flag.source.title)}</a>${state.profile.clinicPhone?`<div><a class="secondary" href="tel:${esc(state.profile.clinicPhone.replace(/[^+\d]/g,''))}">Call my care team</a></div>`:'<p class="tiny" style="margin-top:9px">Use the clinic number in your care instructions. This app does not notify your team.</p>'}</section>`;}
function clinicalHTML(s,index,assessment){
 const prompts=(assessment.clinicalPrompts||[]).filter(p=>p.kind!=='count'&&!['painLocation','skinLocation'].includes(p.key)||(p.kind!=='count'&&s.clinicalDetails?.[p.key]));
 if(!prompts.length)return '';
 const D=window.BetweenwellConversation;
 return `<div class="clinical-details"><p class="rating-label">More about this symptom <span class="tiny">Answers from the chat appear here. You can change them.</span></p><div class="field-grid">${prompts.map(p=>{
  const choices=D?.clinicalChoices?.(p.key)||[],value=s.clinicalDetails?.[p.key]||'',id=`clinical-${p.key}-${index}`,attrs=`data-clinical-index="${index}" data-clinical-key="${p.key}"`;
  return choices.length?select(id,esc(p.text.replace(/\s*Think about what you normally do.*$/,'')),['Not recorded',...choices],value||'Not recorded',attrs):input(id,esc(p.text),value,'text',attrs);
 }).join('')}</div></div>`;
}
function symptomHTML(s,index){
 const meta=K.symptoms[s.id]||K.symptoms.other,assessment=P.get(s.id,state.profile),visible=P.visibleAttributes(s,state.profile),can=attribute=>visible.includes(attribute),field=(key)=>`data-symptom-index="${index}" data-symptom-field="${key}"`,options=attribute=>['Not recorded',...P.labels[attribute]],question=attribute=>(assessment.questions[attribute]||({frequency:'How often did this happen?',severity:'How bad did it feel at its worst?',interference:'How much did it affect usual activities?'}[attribute])).replace(/\btoday\b/gi,s.day==='Today'?'today':'on the day described');
 const frequency=can('frequency')?select('frequency-'+index,question('frequency'),options('frequency'),s.frequency,field('frequency')):'';
 const counts=meta.countUnit?input('count-'+index,'Number of '+meta.countUnit+' in this report',s.count,'number',`min="0" max="999" step="1" inputmode="numeric" ${field('count')}`):'';
 const severity=can('severity')?`<p class="rating-label">${esc(question('severity'))} <span class="tiny">${state.draft.reporter?.role==='caregiver'?'Patient’s rating, if they told you':'Your own rating'}</span></p><div class="severity-scale" role="group" aria-label="${esc(meta.name)} severity">${P.labels.severity.map(value=>`<button type="button" class="severity-option standard-rating" data-severity-index="${index}" data-severity="${value}" aria-pressed="${s.severity===value}">${value}</button>`).join('')}</div>`:'';
 const interference=can('interference')?select('impact-standard-'+index,question('interference'),options('interference'),s.interferenceStandard||'Not recorded',field('interferenceStandard')):'';
 const presence=can('presence')?select('presence-'+index,question('presence'),options('presence'),s.presence||'Not recorded',field('presence')):'';
 const amount=can('amount')?select('amount-'+index,question('amount'),options('amount'),s.amount||'Not recorded',field('amount')):'';
 const baseline=s.id==='diarrhea'?`<div class="baseline-field">${input('baseline-'+index,'Usual bowel movements in a whole day',s.baselineCount??'','number',`min="0" max="99" step="1" inputmode="numeric" ${field('baselineCount')}`)}<p class="field-note">Your usual pattern before treatment. Keep this separate from the loose-stool count above.</p></div>`:'';
 const extra=[];if(!assessment.attributes.includes('severity')&&s.severity)extra.push('Additional severity description: '+s.severity);if(s.interference&&s.interference!=='Not recorded')extra.push('Earlier daily-activity description: '+s.interference);if(s.intensityText)extra.push('Your words: “'+s.intensityText+'”.');
 return `<article class="symptom-card" data-symptom-card="${s.id}"><div class="symptom-top"><h3>${esc(meta.name)}<span class="recorded">${s.reported?'Recorded':'Not recorded yet'}</span></h3><button type="button" class="text-button" data-remove-symptom="${index}">Remove</button></div><p class="symptom-recall">Daily check-in · ${esc(s.day||'Today')}</p><div class="field-grid ${counts?'three':''}">${counts}${select('time-'+index,'Time of day',K.times,s.time,field('time'))}${select('day-'+index,'Day described',['Today','Yesterday','Earlier / not sure','Recorded date'],s.day,field('day'))}</div>${baseline}${BM&&BM.eligible(s.id,K.symptoms)?BM.widgetHTML(s,index):''}${presence}${amount}${frequency}${severity}${can('interference')?`<p class="everyday-example"><strong>Think about your day:</strong> ${esc(assessment.everydayPrompt||meta.example)}</p>`:''}${interference}${clinicalHTML(s,index,assessment)}${!can('interference')?`<p class="everyday-example"><strong>Details you can add:</strong> ${esc(assessment.everydayPrompt||meta.example)}</p>`:''}${extra.length?`<div class="earlier-symptom-context">${extra.map(line=>`<p>${esc(line)}</p>`).join('')}</div>`:''}<label for="symptom-note-${index}" style="margin-top:13px">Anything else about this symptom</label><textarea id="symptom-note-${index}" rows="2" class="symptom-notes" data-symptom-index="${index}" data-symptom-field="notes" placeholder="What changed, what you tried, or how you felt afterward">${esc(s.notes)}</textarea></article>`;
}
function logRows(field){const entries=state.draft[field];if(!entries.length)return '<p class="small">Nothing recorded yet. Tell the chat, or add a note here.</p>';
 return `<div class="log-list">${entries.map((item,i)=>`<div class="log-row"><div>${item.kind?`<span class="note-label">${esc(item.kind)}</span>`:`<strong>${esc([item.name,item.dose,item.amount?item.amount+' '+item.unit:'',item.duration,item.status].filter(Boolean).join(' · ')||'Water or fluids')}</strong>`}<p>${esc([item.time&&item.time!=='Time not recorded'?item.time:'',item.note||item.text].filter(Boolean).join(' · '))}</p>${item.reportedName&&item.reportedName.toLowerCase()!==item.name?.toLowerCase()?`<p class="tiny">Name you gave: ${esc(item.reportedName)}</p>`:''}${item.needsNameCheck?'<p class="tiny">Please check the medicine name on your label.</p>':item.nameConfirmed?'<p class="tiny">Name checked by you.</p>':''}</div><button type="button" class="remove-log" data-remove-log="${field}" data-log-index="${i}" aria-label="Remove ${field} entry">×</button></div>`).join('')}</div>`;
}
function addForm(field){
 const times=K.times.map(t=>`<option>${t}</option>`).join('');
 let fields='';
 if(field==='meals')fields=`${select('meal-name','Meal',['Breakfast','Lunch','Dinner','Snack','Meal'],'Breakfast')}<div><label for="meal-time">Time</label><select id="meal-time">${times}</select></div><div class="wide"><label for="meal-note">What did you eat?</label><textarea id="meal-note" required placeholder="For example: Half a bowl of soup"></textarea></div>`;
 if(field==='medications')fields=`<div><label for="medicine-name">Medicine name</label><input id="medicine-name" list="medicine-names" placeholder="As written on your label" required><datalist id="medicine-names">${K.medicines.map(m=>`<option>${m.name}</option>`).join('')}</datalist></div>${select('medicine-status','Status',['Taken','Not taken','Question about instructions'],'Taken')}<div><label for="medicine-time">Time</label><select id="medicine-time">${times}</select></div><div class="wide"><label for="medicine-note">Note</label><textarea id="medicine-note" placeholder="What made it difficult, or what happened afterward"></textarea></div>`;
 if(field==='fluids')fields=`${input('water-amount','Amount','','number','min="0" step="0.1" placeholder="Optional"')}${select('water-unit','Unit',['mL','cups','glasses','bottles','litres','Not measured'],'cups')}<div><label for="water-time">Time</label><select id="water-time">${times}</select></div><div class="wide"><label for="water-note">Note</label><textarea id="water-note" placeholder="For example: Small sips after breakfast"></textarea></div>`;
 if(field==='rest')fields=`${select('rest-name','Type',['Sleep','Nap','Rest'],'Nap')}${input('rest-duration','How long?','','text','placeholder="For example: 30 minutes"')}<div><label for="rest-time">Time</label><select id="rest-time">${times}</select></div><div class="wide"><label for="rest-note">How did you feel afterward?</label><textarea id="rest-note" placeholder="Better, unchanged, worse, or something else"></textarea></div>`;
 return `<details class="add-disclosure"><summary>Add ${field==='rest'?'sleep or rest':field==='fluids'?'water or fluids':field==='medications'?'a medicine':'a meal'}</summary><form data-add-log="${field}"><div class="field-grid">${fields}</div><button class="primary" type="submit">Add to my day</button></form></details>`;
}
function barrierPanel(){const barriers=state.draft.barriers||[];
 const taskNames={medication:'Medicine',meals:'Eating',fluids:'Drinking',monitoring:'Measurements', 'skin-care':'Skin care',other:'Another task'};
 const reasons={'not-recorded':'Reason not yet recorded','unclear-instructions':'Instructions were unclear',access:'Could not get what was needed','side-effects':'Felt too unwell',forgot:'Forgot',other:'Another reason'};
 const statuses={'needs-clarification':'Still needs clarification',recorded:'Recorded for my team',resolved:'Resolved'};
 const options=(values,current)=>Object.entries(values).map(([key,label])=>`<option value="${key}" ${key===current?'selected':''}>${esc(label)}</option>`).join('');
 return `<section class="card care-barriers" data-panel="barriers"><div class="card-heading"><div><h2>Home-care difficulties</h2><p class="small">What was hard to do, and what got in the way.</p></div><a href="#care">Read my instructions</a></div>${barriers.length?barriers.map((b,i)=>`<article class="barrier-row"><div class="barrier-heading"><h3>${esc(taskNames[b.task]||'Home care')}${b.medicineName?' · '+esc(b.medicineName):''}</h3><button type="button" class="remove-log" data-remove-barrier="${i}" aria-label="Remove home-care difficulty">×</button></div><div class="field-grid"><div><label for="barrier-reason-${i}">What got in the way?</label><select id="barrier-reason-${i}" data-barrier-index="${i}" data-barrier-field="category">${options(reasons,b.category)}</select></div><div><label for="barrier-status-${i}">Status</label><select id="barrier-status-${i}" data-barrier-index="${i}" data-barrier-field="status">${options(statuses,b.status)}</select></div></div><label for="barrier-detail-${i}" style="margin-top:12px">What happened</label><textarea id="barrier-detail-${i}" rows="2" data-barrier-index="${i}" data-barrier-field="description">${esc(b.description)}</textarea>${b.detail?`<label for="barrier-followup-${i}" style="margin-top:12px">Details from follow-up</label><textarea id="barrier-followup-${i}" rows="2" data-barrier-index="${i}" data-barrier-field="detail">${esc(b.detail)}</textarea>`:''}${b.category==='unclear-instructions'?'<button type="button" class="text-button explain-barrier" data-explain-barrier="'+i+'">Ask about my care instructions</button>':''}</article>`).join(''):'<p class="small">Tell the chat if something stopped you taking medicine, eating, drinking, measuring your temperature or following another instruction.</p>'}<details class="add-disclosure"><summary>Add a home-care difficulty</summary><form id="add-barrier"><div class="field-grid"><div><label for="barrier-task">Task</label><select id="barrier-task">${options(taskNames,'medication')}</select></div><div><label for="barrier-category">What got in the way?</label><select id="barrier-category">${options(reasons,'not-recorded')}</select></div><div class="wide"><label for="barrier-description">What happened?</label><textarea id="barrier-description" required placeholder="For example: I could not tell when to take my medicine."></textarea></div></div><button class="primary" type="submit">Add to my day</button></form></details></section>`;
}
const AREA_SYMPTOMS={headneck:['mouth','dryMouth','swallowing','taste','hoarseness','skin','fatigue'],chest:['swallowing','cough','breathlessness','skin','fatigue','heartburn'],abdomen:['nausea','vomiting','diarrhea','abdominalPain','skin','fatigue'],pelvis:['diarrhea','urinaryFrequency','urinationPain','urinaryUrgency','skin','fatigue']};
const CANCER_CHEMO_SYMPTOMS={lung:['numbness','breathlessness','cough'],colorectal:['diarrhea','handFoot','numbness'],prostate:['fatigue','diarrhea','nausea'],headneck:['mouth','swallowing','nausea']};
function suggestedSymptoms(t){
 const area=setup?.area||'',cancer=setup?.cancer||'';
 const radio=t.type==='Radiotherapy'&&area!=='breast'&&AREA_SYMPTOMS[area]?AREA_SYMPTOMS[area]:null;
 let list=radio||t.watch;
 if(pathway==='both')list=[...(AREA_SYMPTOMS[area]&&area!=='breast'?AREA_SYMPTOMS[area].slice(0,3):['skin']),...t.watch,'fatigue'];
 if(pathway!=='radio'&&!regimen()&&CANCER_CHEMO_SYMPTOMS[cancer]&&cancer!=='breast')list=[...CANCER_CHEMO_SYMPTOMS[cancer],...list];
 return [...new Set(list)].filter(id=>K.symptoms[id]).slice(0,8);
}
function notReviewedHTML(){return '';}
function radioSupportHTML(){
 if(pathway!=='radio'&&pathway!=='both')return '';
 const r=state.profile.radiotherapy||{},end=r.endDate,d=new Date(state.date+'T12:00:00Z'),weekend=[0,6].includes(d.getUTCDay());
 const since=end&&end<=state.date?Math.round((d-new Date(end+'T12:00:00Z'))/86400000):null;
 const ended=since!==null||r.status==='completed';
 let line;
 if(ended&&(since===null||since<=14))line=since===null?'Your treatment has finished. Skin reactions and tiredness can continue for a week or two afterwards, so a short note each day is still useful.':`Your last session was ${since} day${since===1?'':'s'} ago. Skin reactions and tiredness can continue for a week or two after the last session, so a short note each day is still useful.`;
 else if(ended)line='Your treatment finished some time ago. Add a note only if something has changed or is bothering you.';
 else if(weekend)line='This is a weekend, so there may be no session today. A short note on your skin and tiredness will help at your next weekly check.';
 else line='A short note on your skin and tiredness is enough for today.';
 const phone=state.profile.clinicPhone?` Your care team: ${esc(state.profile.clinicPhone)}.`:'';
 return `<section class="card radio-support"><p class="eyebrow">Between sessions</p><h2>Radiotherapy support</h2><p>You see your radiation therapist at every session and your care team about once a week. Betweenwell is for the time in between.</p><p class="radio-today">${esc(line)}</p><div class="radio-actions"><a class="button-link" href="#guide">Skin-care guide</a><a class="button-link" href="#trends">Summary for my weekly check</a></div><p class="small">Contact your care team if the skin breaks or blisters, you have a fever, or pain is getting worse.${phone}</p></section>`;
}
function today(){
 const t=treatment(),suggested=suggestedSymptoms(t),context=Treatment.describe(state.profile,state.date);
 main.innerHTML=`<div class="page-heading"><div><p class="eyebrow">My day${pathway?' · '+esc(Pathway.config[pathway].label):''}</p><h1>How today has been.</h1><p class="subtle">Your symptoms and home-care notes, together in one place.</p></div><div class="date-control"><label for="record-date">Record date</label><input id="record-date" type="date" value="${state.date}"></div></div><div class="treatment-banner"><div><strong>${esc(cancerName())} · ${esc(t.name)}</strong><p>${context.lines.map(esc).join(' · ')}</p></div><button class="text-button" id="change-treatment">Treatment details</button></div>${notReviewedHTML()}${rhythmHTML()}${startHereHTML()}${radioSupportHTML()}${`<div class="reporter-line"><span>${esc(Treatment.reporterLabel(state.draft.reporter||state.profile.reporter))}</span><button type="button" class="text-button" id="change-reporter">Change reporter</button></div>`}${state.lastRecordUpdate?`<p class="record-change-status" role="status">Updated from your message at ${esc(timeLabel(state.lastRecordUpdate.at))} · ${state.lastRecordUpdate.labels.map(esc).join(' · ')}</p>`:''}<div id="safety-flags">${C.alerts(state).map(flagHTML).join('')}</div><section class="card" data-panel="symptoms" aria-labelledby="symptoms-title"><div class="card-heading"><div><h2 id="symptoms-title">Symptoms</h2><p class="small">For the day described. Frequency, severity and daily impact are separate questions.</p></div><div class="symptom-tools"><select id="add-symptom" aria-label="Add a symptom"><option value="">+ Add symptom</option>${Object.entries(K.symptoms).map(([id,s])=>`<option value="${id}">${esc(s.name)}</option>`).join('')}</select></div></div><details class="assessment-about"><summary>About these symptom questions</summary><p>These daily questions use the symptom attributes and response options reviewed in NCI PRO-CTCAE. They ask about the day described in your record. The official PRO-CTCAE questionnaire uses a 7-day recall period.</p><p>Daily-life examples help you add context. A clinician uses CTCAE to assess adverse-event grades.</p><a href="assessment-reference.html" target="_blank" rel="noopener">Read the assessment sources</a></details><div class="symptom-picks" aria-label="Symptoms to watch for with this treatment">${suggested.map(id=>`<button type="button" data-add-symptom="${id}">+ ${esc(K.symptoms[id].name)}</button>`).join('')}</div>${state.draft.symptoms.length?state.draft.symptoms.map(symptomHTML).join(''):'<div class="empty-state"><h3>Tell us what changed.</h3><p>Speak or type in the chat on the right. Symptoms, counts and times will fill in here. You can also choose a symptom above.</p></div>'}</section><div class="daily-grid">${[['meals','Meals'],['medications','Medicines'],['fluids','Water & fluids'],['rest','Sleep & rest']].map(([field,title])=>`<section class="card" data-panel="${field}"><h2>${title}</h2>${logRows(field)}${addForm(field)}</section>`).join('')}</div><section class="card notes-card" data-panel="notes"><div class="card-heading"><h2>Notes & changes</h2><span class="tiny">What you tried, and what happened afterward</span></div>${logRows('notes')}<form id="add-note"><label for="day-note">Add a note</label><textarea id="day-note" placeholder="For example: I drank some water and felt a little better after resting."></textarea><button class="secondary" type="submit" style="margin-top:12px">Add note</button></form><div class="field-grid" style="margin-top:22px">${input('temperature-value','Temperature',state.draft.temperature?.value||'','number','step="0.1" min="30" max="115" placeholder="Optional"')}${select('temperature-unit','Temperature unit',['C','F','Unit not recorded'],state.draft.temperature?.unit||'C')}</div></section>${barrierPanel()}<div class="save-bar"><div><h3 style="margin:0 0 5px">Check the record, then save.</h3><p class="reporter-confirm">${esc(Treatment.reporterLabel(state.draft.reporter||state.profile.reporter))}</p><p id="save-state">${state.dirty?'Changes waiting to be saved.':state.savedDraftId?'Your last confirmed record is saved.':'Nothing is sent to a clinic.'}</p></div><div class="save-actions"><button class="primary" id="save-day">Save my day</button><button class="text-button" id="download-draft">Download record</button></div></div><p class="privacy-note">Entries and care documents stay in this browser. Your care team is not monitoring this app.</p>`;
 bindToday();
}
function stampDaily(s,attribute=''){const earlier=s.reported&&!s.assessmentVersion;s.reported=true;if(!earlier&&(!s.assessmentVersion||s.assessmentVersion==='betweenwell-daily-v2')){s.recallPeriod='reported-day';s.assessmentVersion='betweenwell-daily-v2';}else if(['frequency','severity','interferenceStandard','presence','amount'].includes(attribute)){s.attributeVersions={...(s.attributeVersions||{}),[attribute]:'betweenwell-daily-v2'};}}
let BM3D=null,BM3Dload=null;const bmHandles=new Map();
const bmMode=()=>{try{return localStorage.getItem('betweenwell-bodymap-mode')==='flat'?'flat':'3d';}catch{return '3d';}};
const setBmMode=m=>{try{localStorage.setItem('betweenwell-bodymap-mode',m);}catch{}};
function loadBM3D(){return BM3Dload||(BM3Dload=import('./body-map-3d.mjs?v=8').then(m=>{BM3D=m;return m.supported()?m:null;}).catch(()=>null));}
function disposeBodyMaps(){bmHandles.clear();BM3D?.disposeAll?.();}
function paintBodyMapStage(index){
 const el=main.querySelector(`[data-bodymap="${index}"]`),row=state.draft.symptoms[index];if(!el||!row)return;
 const stage=el.querySelector('.bm-stage'),handle=bmHandles.get(String(index));
 if(handle){handle.update({sites:row.sites||[],marks:BM.cleanMarks(row.marks),fill:row.siteSource!=='marks'});return;}
 stage.innerHTML=BM.stageHTML(row.sites);
 stage.querySelectorAll('[data-region]').forEach(node=>{const tap=()=>toggleBodyRegion(index,node.dataset.region,true);node.addEventListener('click',tap);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap();}});});
}
function paintBodyMapStatus(index){
 const el=main.querySelector(`[data-bodymap="${index}"]`),row=state.draft.symptoms[index];if(!el||!row)return;
 el.querySelector('.bm-status').innerHTML=BM.statusHTML(row);bindBodyMapStatus(index);
}
function toggleBodyRegion(index,id,focus){
 const row=state.draft.symptoms[index];if(!row||!BM)return;
 row.sites=BM.toggle(row.sites,id);row.siteSource='manual';delete row.siteUnsided;markDirty();
 paintBodyMapStage(index);paintBodyMapStatus(index);
 if(focus)main.querySelector(`[data-bodymap="${index}"] [data-region="${id}"]`)?.focus();
}
function bindBodyMapStatus(index){
 const el=main.querySelector(`[data-bodymap="${index}"]`);if(!el)return;
 const row=()=>state.draft.symptoms[Number(index)];
 el.querySelectorAll('[data-bm-side]').forEach(b=>b.addEventListener('click',()=>{const r=row();if(!r)return;r.sites=BM.clean([...(r.sites||[]),...BM.regionsFor(b.dataset.bmPart,b.dataset.bmSide)]);r.siteUnsided=(r.siteUnsided||[]).filter(u=>u.key!==b.dataset.bmPart);if(!r.siteUnsided.length)delete r.siteUnsided;r.siteSource='manual';markDirty();paintBodyMapStage(Number(index));paintBodyMapStatus(Number(index));}));
 el.querySelectorAll('[data-bm-region-remove]').forEach(b=>b.addEventListener('click',()=>{const r=row();if(!r)return;setBodyMarks(Number(index),BM.cleanMarks(r.marks).filter(m=>(m.region||'')!==b.dataset.bmRegionRemove));}));
 el.querySelector('[data-bm-clear]')?.addEventListener('click',()=>{const r=row();if(!r)return;r.sites=[];r.siteSource='manual';delete r.marks;delete r.siteUnsided;markDirty();paintBodyMapStage(Number(index));paintBodyMapStatus(Number(index));});
}
const bmBrush=()=>{try{const r=Number(localStorage.getItem('betweenwell-bodymap-brush2'));return r>0&&r<0.12?r:BM.BRUSHES[1][1];}catch{return BM.BRUSHES[1][1];}};
const setBmBrush=r=>{try{localStorage.setItem('betweenwell-bodymap-brush2',String(r));}catch{}};
function syncBrushButtons(el){const r=bmBrush();el.querySelectorAll('[data-bm-brush]').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.bmBrush)-r)<1e-9)));}
function paintBodySpot(index,info,stroke){
 const row=state.draft.symptoms[index];if(!row||!BM)return;
 const marks=BM.cleanMarks(row.marks),r=bmBrush();
 if(marks.some(m=>m.kind===info.kind&&Math.hypot(m.x-info.x,m.y-info.y,m.z-info.z)<r*0.45))return;
 marks.push({x:info.x,y:info.y,z:info.z,r,kind:info.kind,region:info.region,g:stroke});
 setBodyMarks(index,marks);
}
function eraseBodySpot(index,info){
 const row=state.draft.symptoms[index];if(!row||!BM)return;
 const marks=BM.cleanMarks(row.marks),reach=bmBrush()*1.3;
 const kept=marks.filter(m=>!(m.kind===info.kind&&Math.hypot(m.x-info.x,m.y-info.y,m.z-info.z)<reach));
 if(kept.length!==marks.length)setBodyMarks(index,kept);
}
function undoBodyStroke(index){
 const row=state.draft.symptoms[index];if(!row)return;
 const marks=BM.cleanMarks(row.marks);if(!marks.length)return;
 const last=marks[marks.length-1],g=last.g;
 setBodyMarks(index,g===undefined?marks.slice(0,-1):marks.filter(m=>m.g!==g));
}
function setBodyMarks(index,marks){
 const row=state.draft.symptoms[index];if(!row)return;
 row.marks=marks;if(!marks.length)delete row.marks;
 if(!row.sites?.length||row.siteSource==='marks'){
  row.sites=BM.clean(marks.map(m=>m.region).filter(Boolean));row.siteSource=row.sites.length?'marks':'';if(!row.sites.length){delete row.sites;delete row.siteSource;}
  if(marks.length)delete row.siteUnsided;
 }
 markDirty();paintBodyMapStage(index);paintBodyMapStatus(index);
}
async function mountBodyMap3D(index){
 const el=main.querySelector(`[data-bodymap="${index}"]`);if(!el||!BM||bmMode()==='flat'||el.closest('.bm-fold')?.open===false)return;
 const mod=await loadBM3D();if(!mod)return;
 const live=main.querySelector(`[data-bodymap="${index}"]`);if(live!==el||!el.isConnected||bmHandles.has(String(index)))return;
 const row=state.draft.symptoms[index];if(!row)return;
 try{
  const handle=mod.mount(el.querySelector('.bm-stage'),{sites:row.sites||[],marks:BM.cleanMarks(row.marks),fill:row.siteSource!=='marks',brush:bmBrush(),mode:'mark',onPaint:(info,o)=>paintBodySpot(index,info,o.stroke),onErase:info=>eraseBodySpot(index,info)});
  bmHandles.set(String(index),handle);
  el.querySelector('.bm-3d-tools').hidden=false;el.querySelector('.bm-help-3d').hidden=false;el.querySelector('.bm-help-flat').hidden=true;
  el.querySelector('.bm-brush').hidden=false;syncBrushButtons(el);
  const modeBtn=el.querySelector('[data-bm-mode]');modeBtn.hidden=false;modeBtn.textContent='Use flat map';
 }catch{bmHandles.delete(String(index));paintBodyMapStage(index);}
}
const bmOpen=new Set();
function bindBodyMap(index){
 const el=main.querySelector(`[data-bodymap="${index}"]`);if(!el||!BM)return;
 const fold=el.closest('.bm-fold');
 if(!fold)return initBodyMap(index);
 const k=el.closest('[data-symptom-card]')?.dataset.symptomCard||String(index);
 if(bmOpen.has(k))fold.open=true;
 fold.addEventListener('toggle',()=>{
  if(fold.open){bmOpen.add(k);if(fold.dataset.ready)mountBodyMap3D(Number(index));else initBodyMap(index);}
  else{bmOpen.delete(k);const h=bmHandles.get(String(index));if(h){h.dispose();bmHandles.delete(String(index));}}
 });
 if(fold.open)initBodyMap(index);else bindBodyMapStatus(Number(index));
}
function initBodyMap(index){
 const el=main.querySelector(`[data-bodymap="${index}"]`);if(!el||!BM)return;
 el.closest('.bm-fold')?.setAttribute('data-ready','1');
 paintBodyMapStage(Number(index));bindBodyMapStatus(Number(index));
 el.querySelectorAll('[data-bm-tool]').forEach(b=>b.addEventListener('click',()=>{const m=b.dataset.bmTool;bmHandles.get(String(index))?.setMode(m);el.querySelectorAll('[data-bm-tool]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}));
 el.querySelector('[data-bm-undo]')?.addEventListener('click',()=>undoBodyStroke(Number(index)));
 el.querySelectorAll('[data-bm-turn]').forEach(b=>b.addEventListener('click',()=>bmHandles.get(String(index))?.turnBy(Number(b.dataset.bmTurn))));
 el.querySelectorAll('[data-bm-turn-to]').forEach(b=>b.addEventListener('click',()=>bmHandles.get(String(index))?.turnTo(Number(b.dataset.bmTurnTo))));
 el.querySelectorAll('[data-bm-brush]').forEach(b=>b.addEventListener('click',()=>{setBmBrush(Number(b.dataset.bmBrush));main.querySelectorAll('[data-bodymap]').forEach(x=>syncBrushButtons(x));for(const h of bmHandles.values())h.setBrush(bmBrush());}));
 el.querySelector('[data-bm-mode]')?.addEventListener('click',()=>{
  const has=bmHandles.has(String(index));
  if(has){setBmMode('flat');disposeBodyMaps();main.querySelectorAll('[data-bodymap]').forEach(x=>{const i=x.dataset.bodymap;x.querySelector('.bm-3d-tools').hidden=true;x.querySelector('.bm-brush').hidden=true;x.querySelector('.bm-help-3d').hidden=true;x.querySelector('.bm-help-flat').hidden=false;x.querySelector('[data-bm-mode]').textContent='Use 3D body';paintBodyMapStage(Number(i));});}
  else{setBmMode('3d');main.querySelectorAll('[data-bodymap]').forEach(x=>mountBodyMap3D(Number(x.dataset.bodymap)));}
 });
 mountBodyMap3D(Number(index)).then(()=>{if(bmMode()==='flat'){const b=el.querySelector('[data-bm-mode]');loadBM3D().then(m=>{if(m&&b&&el.isConnected){b.hidden=false;b.textContent='Use 3D body';}});}});
}
function markDirty(){state.dirty=true;persist();}
function addSymptom(id){state.draft.symptoms.push(C.blankSymptom(id));markDirty();today();}
function bindToday(){
 document.getElementById('change-treatment').addEventListener('click',openProfile);
 document.getElementById('change-reporter').addEventListener('click',openProfile);
 bindBarriers();
 document.getElementById('record-date').addEventListener('change',e=>{if(e.target.value){state=upgradeState(C.switchDate(state,e.target.value));pendingQuestion=null;persist();today();renderChat();}});
 document.getElementById('add-symptom').addEventListener('change',e=>{if(e.target.value)addSymptom(e.target.value);});
 bindRhythm();bindCheck();main.querySelectorAll('[data-add-symptom]').forEach(b=>b.addEventListener('click',()=>addSymptom(b.dataset.addSymptom)));
 main.querySelectorAll('[data-remove-symptom]').forEach(b=>b.addEventListener('click',()=>{state.draft.symptoms.splice(Number(b.dataset.removeSymptom),1);markDirty();today();}));
 main.querySelectorAll('[data-clinical-key]').forEach(field=>field.addEventListener('change',()=>{const s=state.draft.symptoms[Number(field.dataset.clinicalIndex)];if(!s)return;const v=field.value.trim();s.clinicalDetails={...(s.clinicalDetails||{})};if(!v||v==='Not recorded')delete s.clinicalDetails[field.dataset.clinicalKey];else s.clinicalDetails[field.dataset.clinicalKey]=v;if(!Object.keys(s.clinicalDetails).length)delete s.clinicalDetails;markDirty();document.getElementById('save-state').textContent='Changes waiting to be saved.';}));
 main.querySelectorAll('[data-symptom-field]').forEach(field=>field.addEventListener('change',()=>{const s=state.draft.symptoms[Number(field.dataset.symptomIndex)];if(['count','baselineCount'].includes(field.dataset.symptomField)&&field.value!==''&&(!Number.isInteger(Number(field.value))||Number(field.value)<0||Number(field.value)>999)){field.value=s.count;toast('Use a whole number from 0 to 999, or leave the count blank.');return;}s[field.dataset.symptomField]=field.value;stampDaily(s,field.dataset.symptomField);markDirty();refreshFlags();document.getElementById('save-state').textContent='Changes waiting to be saved.';if(['frequency','interferenceStandard'].includes(field.dataset.symptomField))today();}));
 disposeBodyMaps();
 main.querySelectorAll('[data-bodymap]').forEach(el=>bindBodyMap(el.dataset.bodymap));
 main.querySelectorAll('[data-severity]').forEach(b=>b.addEventListener('click',()=>{const s=state.draft.symptoms[Number(b.dataset.severityIndex)];s.severity=b.dataset.severity;stampDaily(s,'severity');markDirty();today();}));
 main.querySelectorAll('[data-remove-log]').forEach(b=>b.addEventListener('click',()=>{state.draft[b.dataset.removeLog].splice(Number(b.dataset.logIndex),1);markDirty();today();}));
 main.querySelectorAll('[data-add-log]').forEach(form=>form.addEventListener('submit',e=>{e.preventDefault();const field=form.dataset.addLog,get=id=>document.getElementById(id).value.trim();let item;
  if(field==='meals')item={name:get('meal-name'),time:get('meal-time'),note:get('meal-note')};
  if(field==='medications')item={name:get('medicine-name'),status:get('medicine-status'),time:get('medicine-time'),note:get('medicine-note')};
  if(field==='fluids')item={amount:get('water-amount'),unit:get('water-unit'),time:get('water-time'),note:get('water-note')};
  if(field==='rest')item={name:get('rest-name'),duration:get('rest-duration')||'Not measured',time:get('rest-time'),note:get('rest-note')};
  if(field==='fluids'&&!item.amount&&!item.note){toast('Add an amount or a short note.');return;}
  state.draft[field].push(item);
  if(field==='medications'&&item.status!=='Taken'){const text='I did not take '+item.name+(item.note?' because '+item.note:'.');const found=C.parse(text,state.profile).barriers||[];state.draft.barriers.push(...found);}
  markDirty();today();
 }));
 document.getElementById('add-note').addEventListener('submit',e=>{e.preventDefault();const text=document.getElementById('day-note').value.trim();if(!text)return;state.draft.notes.push({kind:'My note',text});markDirty();today();});
 for(const id of ['temperature-value','temperature-unit'])document.getElementById(id).addEventListener('change',()=>{const value=document.getElementById('temperature-value').value;state.draft.temperature=value?{value,unit:document.getElementById('temperature-unit').value}:null;markDirty();refreshFlags();});
 document.getElementById('save-day').addEventListener('click',saveDay);document.getElementById('download-draft').addEventListener('click',()=>download(C.exportText({...state,records:[]}),'Betweenwell-current-day.txt'));
}
function bindBarriers(){
 main.querySelectorAll('[data-remove-barrier]').forEach(b=>b.addEventListener('click',()=>{state.draft.barriers.splice(Number(b.dataset.removeBarrier),1);markDirty();today();}));
 main.querySelectorAll('[data-barrier-field]').forEach(el=>el.addEventListener('change',()=>{const row=state.draft.barriers[Number(el.dataset.barrierIndex)];row[el.dataset.barrierField]=el.value;markDirty();}));
 main.querySelectorAll('[data-explain-barrier]').forEach(b=>b.addEventListener('click',()=>{const row=state.draft.barriers[Number(b.dataset.explainBarrier)];putInComposer('Please explain my care instructions about '+(row.medicineName||({medication:'medicines',meals:'eating',fluids:'drinking',monitoring:'measurements','skin-care':'skin care'}[row.task]||'home care'))+'.');}));
 document.getElementById('add-barrier').addEventListener('submit',e=>{e.preventDefault();state.draft.barriers.push({id:'barrier-'+Date.now(),task:document.getElementById('barrier-task').value,category:document.getElementById('barrier-category').value,description:document.getElementById('barrier-description').value.trim(),status:'needs-clarification'});markDirty();today();});
}
function refreshFlags(){const region=document.getElementById('safety-flags');if(region)region.innerHTML=C.alerts(state).map(flagHTML).join('');}
function saveDay(){
 const d=state.draft;d.reporter=copy(state.draft.reporter||state.profile.reporter);if(!d.symptoms.some(s=>s.reported)&&!['meals','medications','fluids','rest','notes','barriers'].some(k=>d[k].length)&&!d.temperature){toast('Add a symptom or a note about your day first.');return;}
 const existing=state.records.find(r=>!r.earlier&&r.date===state.date&&r.profile?.treatment===state.profile.treatment);
 const record={id:state.savedDraftId||existing?.id||'day-'+Date.now(),date:state.date,draft:copy(d),profile:copy(state.profile),savedAt:Date.now()};
 state.records=state.records.filter(r=>r.id!==record.id);state.records.push(record);state.savedDraftId=record.id;state.dirty=false;persist();today();toast('Your day is saved. You can find it in My records.');
}
function records(){const list=[...state.records].sort((a,b)=>b.date.localeCompare(a.date)||b.savedAt-a.savedAt);
 main.innerHTML=`<div class="page-heading"><div><p class="eyebrow">My records</p><h1>Keep the story together.</h1><p class="subtle">Symptoms, what you tried, and how you felt afterward.</p></div></div>${briefHTML()}<section class="card"><div class="card-heading"><h2>For my next appointment</h2><button class="secondary" id="export-all">Download summary</button></div><p class="small">A patient-confirmed record you can bring to a conversation with your team.</p>${state.dirty?'<div class="unsaved-note" role="status"><strong>You have changes that are not saved yet.</strong> Your chat added them to today\'s draft. <button type="button" class="primary" id="save-from-records">Save my day</button></div>':''}${state.questions.length?`<h3>Questions for my team</h3><ul class="question-list">${state.questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul>`:''}${list.length?list.map(r=>`<article class="record-card"><h3>${esc(r.date)}</h3><p class="record-reporter">${esc(Treatment.reporterLabel(r.draft.reporter||r.profile?.reporter||{role:'patient'}))}</p><p>${esc(K.treatments[r.profile?.treatment]?.name||'Earlier prototype record')} · ${r.draft.symptoms.filter(s=>s.reported).map(s=>esc(K.symptoms[s.id]?.name||'Another concern')).join(', ')||'Daily care notes'}</p><details><summary>Read this record</summary><pre>${esc(C.exportText({...state,profile:r.profile||state.profile,records:[r]}))}</pre></details></article>`).join(''):'<div class="empty-state"><h3>Your saved days will appear here.</h3><p>Check the panels in My day, then choose Save my day.</p></div>'}</section>`;
 bindBrief();document.getElementById('export-all').addEventListener('click',()=>{const d=briefData();download((VB&&!d.example&&d.records.length?VB.text(VB.build(d.records,{watch:d.watch,names:symptomNames()}),{questions:state.questions})+'\n\n---\n\n':'')+C.exportText(state),'Betweenwell-visit-summary.txt');});
 document.getElementById('save-from-records')?.addEventListener('click',()=>{saveDay();if(!state.dirty)records();});
 const exchange=document.createElement('section');exchange.className='card exchange-card';main.append(exchange);window.BetweenwellFHIRUI.mount(exchange,state);
}


// ---- Brief for a visit (usual vs. worth asking about) and the check-in rhythm ----
let briefExample=false;
const symptomNames=()=>Object.fromEntries(Object.entries(K.symptoms).map(([k,v])=>[k,v.name]));
function briefData(){
 if(briefExample&&window.BetweenwellTrends){const d=window.BetweenwellTrends.demoState();return {records:d.records,watch:K.treatments[d.profile.treatment]?.watch||[],example:true};}
 return {records:state.records,watch:treatment().watch||[],example:false};
}
function briefHTML(){
 if(!VB)return '';
 const d=briefData(),b=VB.build(d.records,{watch:d.watch,names:symptomNames()});
 const toggle=`<button type="button" class="text-button" id="brief-example">${d.example?'Back to my saved days':'See an example with 12 fictional days'}</button>`;
 if(!b.dayCount)return `<section class="card visit-brief" aria-labelledby="brief-title"><div class="card-heading"><h2 id="brief-title">Brief for my visit</h2>${toggle}</div><p class="small">Save a few days and this page sorts them for your team: what is usual for your treatment, and the few things worth asking about.</p></section>`;
 const row=a=>`<li><strong>${esc(a.name)}</strong> <span class="tiny">${a.days} day${a.days===1?'':'s'} · worst: ${esc(a.worst)}</span>${a.reasons?`<ul class="brief-reasons">${a.reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}</li>`;
 return `<section class="card visit-brief" aria-labelledby="brief-title"><div class="card-heading"><div><h2 id="brief-title">Brief for my visit${d.example?' · example':''}</h2><p class="small">${b.dayCount} recorded day${b.dayCount===1?'':'s'}, ${esc(b.from)} to ${esc(b.to)}. Your team does not need to read every usual side effect, so these are sorted first.</p></div>${toggle}</div><div class="brief-grid"><div class="brief-col brief-ask"><h3>Worth asking about</h3>${b.ask.length?`<ul>${b.ask.map(row).join('')}</ul>`:'<p class="small">Nothing stood out by these rules.</p>'}</div><div class="brief-col"><h3>Usual for this treatment</h3>${b.usual.length?`<ul>${b.usual.map(row).join('')}</ul>`:'<p class="small">None recorded.</p>'}</div></div><p class="tiny">Sorted by simple rules on what was recorded: a symptom not on the usual list for the treatment, rated severe, getting worse over the days, or getting in the way of daily life, plus any temperature of 38 °C or more. It is not a clinician’s assessment.</p></section>`;
}
function bindBrief(){document.getElementById('brief-example')?.addEventListener('click',()=>{briefExample=!briefExample;records();});}
function rhythmHTML(){
 if(!VB)return '';
 const r=VB.rhythm(state.records,C.localToday()),hour=new Date().getHours();
 const prompt=hour<12?'Good morning. How did you sleep, and how do you feel?':hour<18?'How is today going? Anything new since this morning?':'How was today? Anything new since this morning?';
 let line;
 if(r.state==='start')line='A short note morning and evening is enough. It takes about a minute, and it is what makes your visit summary useful.';
 else if(r.state==='gap')line=`It has been ${r.gapDays} days since your last saved record. A quick note now keeps the picture complete.`;
 else line=`You saved ${r.recorded} of the last ${r.window} days. Keep it up: the more days you add, the clearer the pattern for your team.`;
 return `<section class="rhythm" aria-label="Check-in rhythm"><div><strong>${esc(prompt)}</strong><p>${esc(line)}</p></div><div class="rhythm-actions"><button type="button" class="secondary" id="rhythm-start">Tell the chat</button></div></section>`;
}
function bindRhythm(){document.getElementById('rhythm-start')?.addEventListener('click',()=>{openMobileChat();document.getElementById('chat-input')?.focus();});}

// ---- First page: the important things together ("Start here") ----
function contactCardHTML(){
 const plan=String(state.plan?.text||'').replace(/\s+/g,' ');
 const own=plan?plan.split(/(?<=[.!?])\s+/).filter(x=>/\b(?:call|contact|phone|emergency|go to)\b/i.test(x)&&/\b(?:fever|temperature|vomit|bleed|breath|pain|rash|swell|diarrh|dehydrat|chills?|faint|dizz)\w*|\d\s*°|degrees/i.test(x)&&x.length<300).slice(0,3):[];
 const Rg=window.BetweenwellRag,id=pathway==='radio'?'rt-call-skin':'ch-fever',p=Rg?.passages.find(x=>x.id===id),src=p&&Rg.sources[p.source];
 return `<section class="card start-contact" aria-labelledby="contact-title"><h2 id="contact-title">When to contact your team</h2>${own.length?`<h4 class="mini-h">From your own instructions</h4><ul>${own.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${p?`<h4 class="mini-h">What the sources say</h4><p class="small"><strong>${esc(p.title)}.</strong> ${esc(p.text)}</p>${sourceLinks([src])}`:''}<p class="tiny">Chest pain, trouble breathing or bleeding that will not stop: call emergency services.</p></section>`;
}
function miniBriefHTML(){
 if(!VB)return '';
 const b=VB.build(state.records,{watch:treatment().watch||[],names:symptomNames()}),q=(state.questions||[]).length;
 const body=b.dayCount?(b.ask.length?`<ul>${b.ask.slice(0,3).map(a=>`<li><strong>${esc(a.name)}</strong> <span class="tiny">${esc(a.reasons[0])}</span></li>`).join('')}</ul>`:'<p class="small">Nothing stood out in your saved days.</p>'):'<p class="small">Save a few days and the things worth asking about will appear here.</p>';
 return `<section class="card start-brief" aria-labelledby="start-brief-title"><h2 id="start-brief-title">For my next visit</h2>${body}<p class="tiny">${q} question${q===1?'':'s'} saved for your team.</p><div class="button-row"><a class="text-button" href="#trends">Open care summary</a><a class="text-button" href="#records">My records</a></div></section>`;
}
function startHereHTML(){return `<div class="start-here"><div class="start-main">${checkCardHTML()}</div><div class="start-side">${contactCardHTML()}${miniBriefHTML()}</div></div>`;}

let checkText='',checkResult=null;
const tierIcon={emergency:'!',contact:'☎',mention:'✓',unknown:'?',feeling:'♡',crisis:'!'};
function checkResultHTML(r){
 if(!r)return '';
 const zh=r.lang==='zh';
 const rules=r.teamRules.length?`<div class="check-block"><h4>${zh?'你自己的护理说明里写着':'From your own instructions'}</h4>${r.teamRules.map(x=>`<p>“${esc(x)}”</p>`).join('')}</div>`:'';
 const info=r.passages.length?`<div class="check-block"><h4>${zh?'资料里怎么说':'What the sources say'}</h4>${r.passages.map(p=>`<p><strong>${esc(p.title)}.</strong> ${esc(p.text)}</p>`).join('')}</div>`:'';
 const call=r.contactPassages.length&&r.tier!=='emergency'?`<div class="check-block"><h4>${zh?'什么时候要联系团队（资料原文的转述）':'When the sources say to contact your team'}</h4>${r.contactPassages.map(p=>`<p><strong>${esc(p.title)}.</strong> ${esc(p.text)}</p>`).join('')}</div>`:'';
 const why=r.reasons.length?`<p class="small check-why">${r.reasons.map(esc).join(' ')}</p>`:'';
 return `<article class="check-card tier-${r.tier}" role="status">${r.empathy?`<p class="check-empathy">${esc(r.empathy)}</p>`:''}<div class="check-verdict"><span class="check-icon" aria-hidden="true">${tierIcon[r.tier]||''}</span><div><h3>${esc(r.headline)}</h3><p>${esc(r.step)}</p>${why}</div></div>${rules}${info}${call}${r.sources.length?sourceLinks(r.sources):''}${r.disclaimer?`<p class="tiny">${esc(r.disclaimer)}</p>`:''}${['emergency','crisis'].includes(r.tier)?'':`<div class="button-row"><button type="button" class="text-button" id="check-to-chat">${zh?'把这个放进我的记录草稿':'Add this to my day (draft)'}</button><button type="button" class="text-button" id="check-to-question">${zh?'存为要问团队的问题':'Save as a question for my team'}</button></div>`}</article>`;
}
function checkCardHTML(){
 if(!SG)return '';
 return `<section class="card symptom-check" id="symptom-check" aria-labelledby="check-title"><h2 id="check-title">Something worrying you?</h2><p class="small">Tell me what you are noticing, or how you feel. I will look in the linked patient-information pages and in your own instructions, and tell you whether they suggest contacting your care team. I am not a clinician and I cannot diagnose.</p><form id="check-form"><label for="check-text">What is going on?</label><textarea id="check-text" rows="3" maxlength="600" placeholder="For example: I am scared because my fingers have been tingling since yesterday.">${esc(checkText)}</textarea><div class="button-row"><button class="primary" type="submit">Check the sources</button><button type="button" class="text-button" id="check-clear">Clear</button></div></form><div id="check-result" aria-live="polite">${checkResultHTML(checkResult)}</div></section>`;
}
function bindCheck(){
 const form=document.getElementById('check-form');if(!form)return;
 const field=document.getElementById('check-text'),out=document.getElementById('check-result');
 const bindAdd=()=>{document.getElementById('check-to-chat')?.addEventListener('click',()=>putInComposer(checkText));document.getElementById('check-to-question')?.addEventListener('click',()=>{if(!state.questions.includes(checkText))state.questions.push(checkText);persist();toast('Saved. It will show under Questions for my team in My records.');});};
 form.addEventListener('submit',e=>{e.preventDefault();checkText=field.value.trim();if(!checkText)return;checkResult=SG.assess(checkText,{pathway,area:areaId(),cancer:setup?.cancer||'',plan:state.plan,extra:drugExtra()});out.innerHTML=checkResultHTML(checkResult);bindAdd();out.firstElementChild?.scrollIntoView({block:'nearest',behavior:'smooth'});});
 document.getElementById('check-clear').addEventListener('click',()=>{checkText='';checkResult=null;field.value='';out.innerHTML='';field.focus();});
 field.addEventListener('input',()=>{checkText=field.value;});
 bindAdd();
}
function care(){const p=state.plan,groups=C.summarizeCare(p.text);
 main.innerHTML=`<div class="page-heading"><div><p class="eyebrow">Care instructions</p><h1>Your plan, easier to follow.</h1><p class="subtle">Ask about a symptom or a worry, then add the instructions your team gave you.</p></div></div>${checkCardHTML()}<section class="card"><h2>Add care instructions</h2><form id="link-form"><div class="url-field"><div><label for="care-url">Patient-information link</label><input id="care-url" type="text" inputmode="url" placeholder="https://…" value="${esc(careSourceUrl)}" required></div><button class="primary" type="submit" ${importing?'disabled':''}>Prepare to paste text</button></div></form><p class="field-note">Open a source page, then paste the instructions you want to discuss. You can also upload a PDF or TXT. This version reads the document you provide.</p>${careSourceUrl?`<p class="small"><a href="${esc(careSourceUrl)}" target="_blank" rel="noopener">Open your source page</a>, copy the relevant text, and paste it below.</p>`:''}<p class="error" id="link-error"></p><div class="care-upload-actions"><label class="file-control">Upload PDF or TXT<input id="care-file" type="file" accept=".pdf,.txt,application/pdf,text/plain"></label><button class="text-button" id="paste-toggle">Paste instructions</button><a href="https://www.cancer.gov/about-cancer/treatment/side-effects/nausea-vomiting" target="_blank" rel="noopener">Read the NCI example</a></div><p class="field-note" id="upload-status" role="status"></p><form class="hidden" id="paste-form" style="margin-top:20px"><label for="care-name">Document name</label><input id="care-name" type="text" placeholder="My clinic instructions"><label for="care-text" style="margin-top:13px">Instructions</label><textarea id="care-text" rows="6" required></textarea><button class="secondary" type="submit" style="margin-top:12px">Use these instructions</button></form></section><section class="card"><p class="source-label">${esc(p.source||'Your document')}<br><strong>${esc(p.name||'Care instructions')}</strong>${p.url?` · <a href="${esc(p.url)}" target="_blank" rel="noopener">Open original</a>`:''}</p><h2>The short version</h2>${groups.map(g=>`<section class="care-group"><h3>${esc(g.title)}</h3><ul>${g.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}<p class="tiny">Keep the full original available for medicine names, schedules, conditions and contact instructions.</p><details><summary class="text-button">Read the imported ${p.excerpt?'excerpt':'instructions'}</summary><div class="care-document">${esc(p.text)}</div></details><div class="button-row"><button class="primary" id="ask-plan">Explain these instructions</button><button class="text-button" id="restore-plan">Use example instructions</button></div></section>`;
 document.getElementById('link-error').textContent=linkError;bindCheck();
 document.getElementById('link-form').addEventListener('submit',e=>{e.preventDefault();importLink(document.getElementById('care-url').value.trim());});
 document.getElementById('paste-toggle').addEventListener('click',()=>{document.getElementById('paste-form').classList.toggle('hidden');document.getElementById('care-text').focus();});
 document.getElementById('paste-form').addEventListener('submit',e=>{e.preventDefault();const text=document.getElementById('care-text').value.trim();if(text.length<30){toast('Please add a few sentences of instructions.');return;}setPlan({name:document.getElementById('care-name').value.trim()||'My care instructions',text,source:'Pasted care instructions',...(careSourceUrl?{url:careSourceUrl}:{})});});
 document.getElementById('care-file').addEventListener('change',importFile);
 document.getElementById('ask-plan').addEventListener('click',()=>{openMobileChat();receive('Please explain my care instructions in plain language.');});
 document.getElementById('restore-plan').addEventListener('click',()=>setPlan({...L.PLANS[state.profile.treatment==='radiation'?'radio':'chemo']}));
}
function setPlan(plan){state.plan={...plan,text:plan.text.slice(0,50000)};careSourceUrl='';persist();if(activeView()==='care')care();toast('Care instructions added. You can ask about them in the chat.');}
function importLink(url){
 let source;
 try{source=new URL(url);if(source.protocol!=='https:'||source.username||source.password)throw new Error('invalid');}
 catch{linkError='Please use a complete https:// source link.';if(activeView()==='care')care();return;}
 careSourceUrl=source.href;linkError='';
 if(activeView()!=='care')route('care');else care();
 addMessage('assistant','Open the source page, copy the instructions you want to discuss, then paste them in Care instructions. You can also upload a PDF or TXT. The chat will explain the document you provide.',{sources:[{title:'Open source page',url:careSourceUrl}]});renderChat();
 const form=document.getElementById('paste-form');if(form){form.classList.remove('hidden');document.getElementById('care-text').focus();}
}
async function importFile(event){const file=event.target.files?.[0];if(!file)return;const field=document.getElementById('upload-status');field.textContent='Reading your document…';
 try{if(file.size>8*1024*1024)throw new Error('Please use a file smaller than 8 MB.');let text='';
  if(/\.txt$/i.test(file.name)||file.type==='text/plain')text=await file.text();
  else{const pdfjs=await import('./vendor/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',location.href.split('#')[0]).href;const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;if(pdf.numPages>30){await pdf.destroy();throw new Error('Please use a document of 30 pages or fewer.');}for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),content=await page.getTextContent();text+='\n[Page '+n+']\n'+content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('');}await pdf.destroy();}
  if(text.replace(/\[Page \d+\]/g,'').trim().length<30)throw new Error('This file did not contain enough readable text. Paste the instructions if it is a scanned PDF.');setPlan({name:file.name,text,source:'Uploaded care instructions'});
 }catch(error){field.textContent=error.message||'The document could not be read. You can paste its text instead.';}
}
function regimenSources(){const r=regimen();if(!r)return [];const S=Drugs.sources,list=[r.source,r.extra,...Drugs.drugsOf(r.id).map(id=>Drugs.drugs[id].source)].filter(Boolean);return [...new Map(list.map(k=>[S[k].url,S[k]])).values()];}
function medicineCards(){const r=regimen();if(!r)return '';const D=Drugs.drugs,li=a=>'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
 const drugs=Drugs.drugsOf(r.id).map(id=>{const d=D[id];return `<details class="drug-card"><summary><strong>${esc(d.name)}</strong>${d.brand?' ('+esc(d.brand)+')':''} · ${esc(d.kind)}</summary><h4>How it is given</h4>${li(d.how)}<h4>Common side effects</h4>${li(d.common)}<h4>When to contact your team</h4>${li(d.contact)}<p class="tiny">Thresholds are quoted from the linked page. Use the numbers and phone line your own team gave you.</p><h4>What can help at home</h4>${li(d.tips)}${sourceLinks([Drugs.sources[d.source]])}</details>`;}).join('');
 const others=r.others.length?`<p class="small">Also part of this plan, with no detailed care page added yet: ${esc(r.others.map(x=>Drugs.names[x]||x).join(', '))}. Ask your team what to watch for with these.</p>`:'';
 const hormone=r.hormone?`<details class="drug-card" open><summary><strong>${esc(Drugs.hormone.name)}</strong></summary><h4>Medicine groups</h4>${li(Drugs.hormone.groups)}<h4>Common side effects</h4>${li(Drugs.hormone.common)}<h4>What can help</h4>${li(Drugs.hormone.tips)}${sourceLinks([Drugs.sources[Drugs.hormone.source]])}</details>`:'';
 return `<section class="card" id="your-medicines"><div class="card-heading"><div><h2>Your medicines</h2><p class="small">${esc(r.label)}</p></div></div>${r.schedule?`<p>${esc(r.schedule)}</p>`:''}${r.note?`<p>${esc(r.note)}</p>`:''}${drugs}${hormone}${others}<p class="tiny">Paraphrased from the linked public pages, checked ${esc(Drugs.checked)}. It is general information, not advice for your situation, and has not been reviewed for your treatment plan.</p>${sourceLinks(regimenSources())}</section>`;}
function ragSections(){if(!pathway||!Rag)return '';const groups=Rag.byPathway(pathway,areaId(),setup?.cancer||'',drugExtra());return `<section class="card rag-library" id="guide-library"><div class="card-heading"><h2>Detailed information by topic</h2></div><p class="small">${groups.reduce((n,g)=>n+g.items.length,0)} short summaries of public patient-information pages, each with its source. The chat searches this same library when you ask a question. Checked ${esc(Rag.checked)}.</p>${groups.map(g=>`<details><summary>${esc(g.topic)}</summary>${g.items.map(i=>`<div class="rag-passage"><h4>${esc(i.title)}</h4><p>${esc(i.text)}</p>${sourceLinks([i.source])}</div>`).join('')}</details>`).join('')}</section>`;}
function guide(){const t=treatment();
 main.innerHTML=`<div class="page-heading"><div><p class="eyebrow">${esc(pathway?Pathway.config[pathway].guide:'Treatment guide')}</p><h1>Information for your treatment.</h1><p class="subtle">Symptoms, medicines and reasons to contact your team, with original sources.</p></div></div><section class="card"><div class="card-heading"><h2>${esc(t.name)}</h2><button class="text-button" id="guide-treatment">Change treatment</button></div><p>${esc(t.summary)}</p>${sourceLinks(regimen()?regimenSources():t.drugIds.length?t.drugIds.map(K.source):[K.sources.radiation])}<div class="guide-summary"><h3>What this guide uses</h3><p class="small">General patient information from NCI, CDC, MedlinePlus and other linked health organizations. Last checked ${K.checked}. Your uploaded care instructions are kept separately.</p><p class="tiny">The daily questions follow symptom-specific attributes reviewed in NCI PRO-CTCAE. Daily-life examples add context; a clinician assesses CTCAE grades. The official questionnaire uses a 7-day recall period.</p>${sourceLinks([K.sources.pro])}<a class="text-button" href="assessment-reference.html" target="_blank" rel="noopener">Assessment sources and question design</a></div>${t.watch.map(id=>`<article class="guide-item"><h3>${esc(K.symptoms[id].name)}</h3><p>${esc(K.symptoms[id].info)}</p><p class="tiny">Daily-life prompt: ${esc(K.symptoms[id].example)}</p>${sourceLinks([K.source(K.symptoms[id].source)])}</article>`).join('')}</section><section class="card"><h2>Reasons to contact the team</h2><div class="guide-item"><h3>Fever during chemotherapy</h3><p>CDC advises calling your doctor right away for a temperature of 100.4°F (38°C) or higher during chemotherapy. Keep your clinic’s urgent-contact instructions available.</p>${sourceLinks([K.sources.fever])}</div><div class="guide-item"><h3>Trouble drinking or keeping liquids down</h3><p>Contact your cancer care team if you cannot drink or keep fluids down. Record what happened and use your clinic’s contact instructions.</p>${sourceLinks([K.sources.fluids])}</div><div class="guide-item"><h3>Breathing difficulty, uncontrolled bleeding or confusion</h3><p>Severe breathing difficulty, bleeding that will not stop, or new confusion may need emergency care. Use your local emergency number.</p>${sourceLinks([K.sources.breathing,K.sources.bleeding])}</div></section><section class="card"><h2>Medicine information</h2>${K.medicines.map(m=>`<article class="guide-item"><h3>${esc(m.name)}</h3><p>${esc(m.purpose)}</p>${sourceLinks([K.source(m.source)])}</article>`).join('')}</section>`;
 document.getElementById('guide-treatment').addEventListener('click',openProfile);
 main.insertAdjacentHTML('beforeend',medicineCards());main.insertAdjacentHTML('beforeend',ragSections());
}
function renderLeft(){const view=activeView();document.body.classList.toggle('view-trends',view==='trends');document.querySelectorAll('[data-view]').forEach(a=>{if(a.dataset.view===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});if(view==='care')care();else if(view==='records')records();else if(view==='guide')guide();else if(view==='trends')window.BetweenwellTrendsUI.mount(main,state,{download});else today();document.title='Betweenwell · '+({today:'My day',care:'Care instructions',records:'My records',guide:pathway?Pathway.config[pathway].guide:'Treatment guide',trends:'Care summary'}[view]);updatePathwayChip();}
function addMessage(role,text,extra={}){state.messages.push({role,text,createdAt:new Date().toISOString(),id:'message-'+Date.now()+'-'+state.messages.length,...extra});if(state.messages.length>100)state.messages=state.messages.slice(-100);persist();}
function planExplanation(){const groups=C.summarizeCare(state.plan.text);return groups.slice(0,4).map(g=>g.title+': '+g.items.slice(0,2).map(plain).join(' ')).join('\n\n');}
function plain(text){return L.plain(text).replace(/\bantiemetics?\b/gi,'anti-nausea medicine').replace(/\bneutropenia\b/gi,'a low number of infection-fighting white blood cells').replace(/\bmucositis\b/gi,'soreness or inflammation in the mouth').replace(/\bperipheral neuropathy\b/gi,'nerve changes, such as numbness or tingling');}
function careAnswer(text){
 const q=String(text).toLowerCase();
 if(/plain language|explain (?:my|these|the) (?:home.?care|care|instructions)|summari|解释.*(?:照护|说明)|总结/.test(q))return {text:planExplanation()||'Add your care instructions so I can help you find the relevant parts.',sources:state.plan.url?[{title:state.plan.name,url:state.plan.url}]:[],passages:[],document:state.plan.name};
 if(/prn|as needed/.test(q))return {text:'“As needed” means the medicine is used when the situation described in your instructions occurs. The dose, allowed frequency and any conditions still come from your own prescription. If those details are missing, keep the question for your team.',document:state.plan.name,question:text};
 const wantsPlan=/my (?:plan|instructions|medicine)|document|schedule|when (?:should|do) i take|how much|dose|我.*(?:药|说明)|怎么吃|什么时候吃/.test(q);
 if(wantsPlan){const a=L.answerQuestion(text,state.plan,state.profile.treatment==='radiation'?'radio':'chemo');return {text:plain(a.text),passages:(a.passages||[]).slice(0,2),document:state.plan.name,sources:state.plan.url?[{title:state.plan.name,url:state.plan.url}]:[],question:a.question};}
 const rag=Rag&&!K.matchMedicines(text).length?Rag.answer(text,{pathway,area:areaId(),cancer:setup?.cancer||'',extra:drugExtra()}):null;if(rag&&rag.passages[0].score>=3.2)return {text:rag.text,sources:rag.sources,retrieved:true};
 const info=K.search(text,state.profile.treatment);if(info)return {text:info.text,sources:info.sources};
 const a=L.answerQuestion(text,state.plan,state.profile.treatment==='radiation'?'radio':'chemo');return {text:plain(a.text),passages:(a.passages||[]).slice(0,2),document:state.plan.name,sources:a.url?[{title:a.title,url:a.url}]:state.plan.url?[{title:state.plan.name,url:state.plan.url}]:[],question:a.question};
}
const isQuestion=text=>/^(?:what|why|how|when|can|could|should|is|are|do|does|please explain|tell me about|解释|请解释|为什么|怎么|什么|是否|能不能)/i.test(text.trim());
function timeLabel(value){return value?new Date(value).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'Earlier message';}
function composerChanged(){
 const field=document.getElementById('chat-input');if(!field)return;
 state.composerDraft=field.value;persist();
 const status=document.getElementById('composer-status');status.textContent=field.value.trim()?'Draft · Not sent':state.lastMessageSent?'Last message sent at '+timeLabel(state.lastMessageSent):'Write a message, then choose Send.';
 document.getElementById('send').disabled=!field.value.trim()||voiceBusy||recording||requesting||importing;
}
function putInComposer(text,{append=false}={}){
 const field=document.getElementById('chat-input');const previous=field.value.trim();
 field.value=append&&previous?previous+'\n'+text:text;composerChanged();
 openMobileChat();field.focus();field.setSelectionRange(field.value.length,field.value.length);
}
function highlightUpdates(labels){
 const map={'Symptoms':'symptoms','Meals':'meals','Medicines':'medications','Water & fluids':'fluids','Sleep & rest':'rest','Notes':'notes','Temperature':'notes','Home-care difficulties':'barriers'};
 for(const label of labels){const card=main.querySelector('[data-panel="'+map[label]+'"]');if(card){card.classList.add('just-updated');setTimeout(()=>card.classList.remove('just-updated'),2200);}}
}
// This GitHub Pages build answers from the bundled source library in this browser.
function receive(text){
 text=String(text||'').trim();if(!text)return;
 const composer=document.getElementById('chat-input');composer.value='';state.composerDraft='';state.lastMessageSent=new Date().toISOString();
 addMessage('patient',text);composerChanged();
 const link=text.match(/https:\/\/[^\s<>]+/i);if(link){renderChat();route('care');importLink(link[0].replace(/[).,，。]+$/,''));return;}
 if(isQuestion(text)){const a=careAnswer(text);addMessage('assistant',a.text,a);renderChat();return;}
 const result=D.turn(state,text);state=result.state;pendingQuestion=result.question;
 if(result.updates.length){state.dirty=true;state.lastRecordUpdate={at:new Date().toISOString(),labels:result.updates};}
 addMessage('assistant',result.reply,{followUp:result.question?.text||'',updates:result.updates,sources:result.sources});
 persist();if(activeView()!=='today')route('today');else today();renderChat();highlightUpdates(result.updates);
}
function chatSource(message){return `${message.modelAnswer?'<p class="tiny" style="margin-top:10px">Written by an AI model from the sources below, which were checked against the library. Check anything important with your care team.</p>':''}${message.notice?`<p class="tiny">${esc(message.notice)}</p>`:''}`+`${message.document?`<p class="tiny" style="margin-top:10px">From: <a href="#care">${esc(message.document)}</a></p>`:''}${message.passages?.length?`<details><summary>Read the source passage</summary><blockquote>${message.passages.map(esc).join('\n\n')}</blockquote></details>`:''}${message.sources?.length?sourceLinks(message.sources):''}${message.question?`<button class="text-button" data-keep-question="${esc(message.question)}" style="margin-top:12px;font-size:11px">Keep this question for my team</button>`:''}`;}
function scrollToLatest(){const region=document.getElementById('chat-messages');if(region)region.scrollTop=region.scrollHeight;}
function renderChat(){
 const region=document.getElementById('chat-messages');
 region.innerHTML=state.messages.map(m=>`<article class="chat-turn ${m.role==='patient'?'patient':'assistant'}" aria-label="${m.role==='patient'?'Message from you':'Betweenwell reply'}"><div class="message-meta"><span>${m.role==='patient'?'You':'Betweenwell'}</span><span>${esc(timeLabel(m.createdAt))}${m.role==='patient'&&m.createdAt?' · Sent':''}</span></div><div class="chat-bubble">${m.text.split(/\n\n+/).map(p=>`<p>${esc(p).replace(/\n/g,'<br>')}</p>`).join('')}${m.followUp?`<p class="chat-follow-up">${esc(m.followUp).replace(/\n/g,'<br>')}</p>`:''}${m.updates?.length?`<div class="record-updates"><span>Added to today's draft · not saved yet</span>${m.updates.map(x=>`<span class="update-chip">${esc(x)}</span>`).join('')}</div>`:''}${chatSource(m)}</div></article>`).join('');
 region.querySelectorAll('[data-keep-question]').forEach(b=>b.addEventListener('click',()=>{if(!state.questions.includes(b.dataset.keepQuestion))state.questions.push(b.dataset.keepQuestion);persist();b.textContent='Question kept';b.disabled=true;}));
 pendingQuestion=state.conversation?.pending||null;
 const quick=document.getElementById('chat-quick');
 const choices=pendingQuestion?.choices||[];
 const multi=!!pendingQuestion?.multi;quick.innerHTML=(multi&&choices.length?'<p class="quick-hint">Pick all that apply, then choose Send.</p>':'')+(choices.length?choices.slice(0,9).map((v,i)=>`<button type="button" data-reply-choice="${i}"${multi?' aria-pressed="false"':''}>${esc(v)}</button>`).join(''):pendingQuestion?'':'<button type="button" id="morning-example">Try a check-in</button><button type="button" id="care-link-example">Add care instructions</button>');
 if(pendingQuestion&&pendingQuestion.kind!=='open')quick.innerHTML+='<button type="button" id="skip-question">Skip for now</button>';
 quick.querySelectorAll('[data-reply-choice]').forEach(b=>b.addEventListener('click',()=>{if(!multi)return putInComposer(choices[Number(b.dataset.replyChoice)]);b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true');const sentences=pendingQuestion?.joinAs==='sentences',picked=[...quick.querySelectorAll('[data-reply-choice][aria-pressed="true"]')].map(x=>choices[Number(x.dataset.replyChoice)]).map(v=>sentences?v:v.replace(/\.$/,''));putInComposer(picked.join(sentences?' ':', '));}));
 quick.querySelector('#skip-question')?.addEventListener('click',()=>putInComposer('Skip for now.'));
 quick.querySelector('#morning-example')?.addEventListener('click',()=>putInComposer('I felt nauseated all day. I took a short nap this morning and felt much better afterward.'));
 quick.querySelector('#care-link-example')?.addEventListener('click',()=>route('care'));
 requestAnimationFrame(scrollToLatest);composerChanged();
}
function buildChat(){
 sidebar.innerHTML=`<div class="chat-header"><div><h2>Chat with Betweenwell</h2><p>Your day, one message at a time.</p></div><button type="button" class="mobile-chat-close" id="close-mobile-chat" aria-label="Close chat">View record ×</button></div><div class="chat-messages" id="chat-messages" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions"></div><button type="button" class="latest-message hidden" id="latest-message">Latest message</button><div class="chat-quick" id="chat-quick" aria-label="Draft a reply"></div><form id="chat-form" class="chat-compose"><label for="chat-input">Your message</label><textarea id="chat-input" rows="3" placeholder="Tell me how you feel, or ask about your care…">${esc(state.composerDraft||'')}</textarea><div class="chat-actions"><button type="button" class="voice-button" id="speak"><span id="speak-label">Speak</span></button><button type="submit" class="primary" id="send">Send</button></div><p class="composer-status" id="composer-status" role="status"></p><p class="voice-status" id="voice-status" role="status"></p><button type="button" class="text-button transcript-resume ${state.pendingTranscript?'':'hidden'}" id="review-transcript">Review transcript</button><details class="voice-details"><summary>Voice options</summary><div class="voice-options"><label for="voice-language">Speaking language<select id="voice-language"><option value="en">English</option><option value="zh">中文 Mandarin</option></select></label><label class="audio-file-label">Use an audio file<input id="audio-file" type="file" accept="audio/*,.wav,.mp3,.m4a,.webm,.aiff"></label></div><p class="tiny">Speech is added to your draft. Choose Send when you are ready. First use downloads the speech model.</p></details></form>`;
 if(!state.messages.length)addMessage('assistant','How’s your day going, Alex? Tell me what you’ve noticed. We can talk through symptoms, food, medicines, and rest together.');
 document.getElementById('chat-form').addEventListener('submit',e=>{e.preventDefault();if(importing||voiceBusy||recording||requesting)return;receive(document.getElementById('chat-input').value);});
 document.getElementById('chat-input').addEventListener('input',composerChanged);
 document.getElementById('voice-language').addEventListener('change',e=>language=e.target.value);
 document.getElementById('speak').addEventListener('click',()=>{if(requesting)voice.cancel();else if(recording)voice.stop();else voice.start();});
 document.getElementById('audio-file').addEventListener('change',e=>{const f=e.target.files?.[0];if(f)voice.transcribeFile(f);e.target.value='';});
 document.getElementById('review-transcript').addEventListener('click',openTranscript);
 document.getElementById('close-mobile-chat').addEventListener('click',closeMobileChat);
 document.getElementById('latest-message').addEventListener('click',scrollToLatest);
 document.getElementById('chat-messages').addEventListener('scroll',()=>{const el=document.getElementById('chat-messages');document.getElementById('latest-message').classList.toggle('hidden',el.scrollHeight-el.scrollTop-el.clientHeight<70);});
 voice=window.BetweenwellVoice.create({getLanguage:()=>language,onText:text=>{state.pendingTranscript={text};persist();document.getElementById('review-transcript').classList.remove('hidden');openTranscript();},onStatus:voiceStatus,preferNative:false});
 renderChat();if(state.pendingTranscript)document.getElementById('voice-status').textContent='You have a transcript to review.';
}
function voiceStatus(info){
 recording=info.state==='recording';requesting=info.state==='requesting';voiceBusy=['transcribing','loading','processing'].includes(info.state);
 const b=document.getElementById('speak');b.classList.toggle('recording',recording);b.disabled=voiceBusy;composerChanged();
 document.getElementById('speak-label').textContent=recording?'Finish speaking':requesting?'Cancel request':voiceBusy?'Working…':'Speak';document.getElementById('voice-status').textContent=info.message||'';
 let retry=document.getElementById('retry-recording');if(retry)retry.remove();if(info.state==='error'&&info.canRetry){retry=document.createElement('button');retry.type='button';retry.className='text-button transcript-resume';retry.id='retry-recording';retry.textContent='Retry this recording';retry.addEventListener('click',()=>voice.retryLastRecording());document.getElementById('voice-status').after(retry);}
}
function openTranscript(){const p=state.pendingTranscript;if(!p)return;const dialog=document.getElementById('transcript-dialog');dialog.innerHTML=`<div class="dialog-head"><h2 id="transcript-title">Check what I heard.</h2><button type="button" class="icon-button" id="close-transcript" aria-label="Close transcript review">×</button></div><p>Fix any misheard words, then add them to your message. Nothing is sent yet.</p><form id="transcript-form"><label for="transcript-text">Your words</label><textarea class="transcript-text" id="transcript-text" rows="5">${esc(p.text)}</textarea><p class="tiny" style="margin-top:10px">You can edit your message again before choosing Send.</p><p class="error" id="transcript-error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" id="cancel-transcript">Cancel</button><button type="submit" class="primary" id="use-transcript">Add to message</button></div></form>`;
 const field=document.getElementById('transcript-text');field.addEventListener('input',()=>{state.pendingTranscript.text=field.value;persist();document.getElementById('transcript-error').textContent='';});
 for(const id of ['close-transcript','cancel-transcript'])document.getElementById(id).addEventListener('click',()=>dialog.close());
 document.getElementById('transcript-form').addEventListener('submit',e=>{e.preventDefault();if(!state.pendingTranscript)return;const text=field.value.trim();if(!text){document.getElementById('transcript-error').textContent='Add a few words, or choose Cancel to keep this for later.';return;}state.pendingTranscript=null;persist();dialog.close();document.getElementById('review-transcript').classList.add('hidden');putInComposer(text,{append:true});document.getElementById('voice-status').textContent='Added to your draft. Choose Send when you’re ready.';});
 dialog.onclose=()=>{if(state.pendingTranscript)document.getElementById('voice-status').textContent='Transcript kept. Choose Review transcript to continue.';};dialog.showModal();field.focus();
}
function openProfile(){
 const dialog=document.getElementById('profile-dialog'),p=Treatment.normalizeProfile(state.profile),r=state.draft.reporter||p.reporter;
 dialog.innerHTML=`<div class="dialog-head"><h2 id="profile-title">Treatment & reporting details</h2><button type="button" class="icon-button" id="close-profile" aria-label="Close treatment details">×</button></div><p class="small">Use the details in your care plan. Leave anything you do not know blank.</p><form id="profile-form"><div class="field-grid"><div class="wide"><label for="treatment-select">Treatment</label><select id="treatment-select">${Object.entries(K.treatments).filter(([id])=>!pathway||id==='unspecified'?id!=='unspecified':Pathway.config[pathway].treatments.includes(id)).map(([id,t])=>`<option value="${id}" ${id===p.treatment?'selected':''}>${esc(t.name)} · ${esc(t.type)}</option>`).join('')}</select></div>${input('last-treatment','Most recent treatment date',p.lastTreatment,'date')}${input('clinic-phone','Care team’s phone',p.clinicPhone,'tel','placeholder="As given by your clinic"')}</div><fieldset class="profile-fields" id="chemo-fields"><legend>Chemotherapy cycle</legend><div class="field-grid">${input('cycle-number','Cycle number',p.chemo.cycleNumber,'number','min="1" max="999" step="1"')}${input('cycle-start','Cycle start date',p.chemo.cycleStart,'date')}${input('next-treatment','Next treatment date',p.chemo.nextTreatment,'date')}</div></fieldset><fieldset class="profile-fields" id="radiotherapy-fields"><legend>Radiotherapy course</legend><div class="field-grid"><div class="wide">${input('radiation-site','Area being treated',p.radiotherapy.site,'text','placeholder="For example: Left breast or chest wall"')}</div>${input('fractions-completed','Treatments completed',p.radiotherapy.completedFractions,'number','min="0" max="999" step="1"')}${input('fractions-planned','Treatments planned',p.radiotherapy.totalFractions,'number','min="1" max="999" step="1"')}${input('radiation-start','Course start date',p.radiotherapy.startDate,'date')}${input('radiation-end','Course end date',p.radiotherapy.endDate,'date')}<div class="wide"><label for="radiation-status">Treatment stage</label><select id="radiation-status">${[['planned','Not started'],['in-treatment','During treatment'],['completed','Treatment completed']].map(([v,l])=>`<option value="${v}" ${p.radiotherapy.status===v?'selected':''}>${l}</option>`).join('')}</select></div></div><p class="field-note">Each treatment session is also called a fraction.</p></fieldset><fieldset class="profile-fields"><legend>Who is making this day’s record?</legend><p class="small">This identifies the source of the whole daily record when you save it.</p><div class="field-grid"><div class="wide"><label for="reporter-role">Reporting as</label><select id="reporter-role"><option value="patient" ${r.role!=='caregiver'?'selected':''}>Patient</option><option value="caregiver" ${r.role==='caregiver'?'selected':''}>Caregiver</option></select></div><div id="caregiver-name-wrap">${input('caregiver-name','Your name',r.name||'')}</div><div id="caregiver-relation-wrap">${input('caregiver-relation','Relationship to patient',r.relationship||'','text','placeholder="For example: Sister"')}</div></div></fieldset><p class="error" id="profile-error" role="alert"></p><div class="dialog-actions"><button class="secondary" type="button" id="profile-cancel">Cancel</button><button class="primary" type="submit">Save details</button></div></form>`;
 const get=id=>document.getElementById(id),toggle=()=>{const radio=get('treatment-select').value==='radiation',chemo=K.treatments[get('treatment-select').value]?.type?.toLowerCase().includes('chemotherapy'),caregiver=get('reporter-role').value==='caregiver';get('chemo-fields').hidden=!chemo;get('radiotherapy-fields').hidden=!(radio||pathway==='both');get('caregiver-name-wrap').hidden=!caregiver;get('caregiver-relation-wrap').hidden=!caregiver;get('caregiver-name').required=caregiver;};
 get('treatment-select').addEventListener('change',()=>{
  const selected=get('treatment-select').value,target=state.dayDrafts?.[state.date+'|'+selected]||state.records.filter(x=>x.date===state.date&&x.profile?.treatment===selected).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))[0],saved=Treatment.normalizeProfile(target?.profile||p),reporter=target?.draft?.reporter||saved.reporter;
  for(const [id,value] of [['last-treatment',saved.lastTreatment],['clinic-phone',saved.clinicPhone],['cycle-number',saved.chemo.cycleNumber],['cycle-start',saved.chemo.cycleStart],['next-treatment',saved.chemo.nextTreatment],['radiation-site',saved.radiotherapy.site],['fractions-completed',saved.radiotherapy.completedFractions],['fractions-planned',saved.radiotherapy.totalFractions],['radiation-start',saved.radiotherapy.startDate],['radiation-end',saved.radiotherapy.endDate],['radiation-status',saved.radiotherapy.status],['reporter-role',reporter.role],['caregiver-name',reporter.name],['caregiver-relation',reporter.relationship]])get(id).value=value||'';
  toggle();
 });get('reporter-role').addEventListener('change',toggle);toggle();
 for(const id of ['close-profile','profile-cancel'])get(id).addEventListener('click',()=>dialog.close());
 get('profile-form').addEventListener('submit',e=>{e.preventDefault();const val=id=>get(id).value.trim(),error=get('profile-error');
 if(val('treatment-select')==='radiation'&&val('fractions-completed')&&val('fractions-planned')&&Number(val('fractions-completed'))>Number(val('fractions-planned'))){error.textContent='Completed treatments cannot exceed planned treatments.';return;}
 if(val('treatment-select')==='radiation'&&val('radiation-start')&&val('radiation-end')&&val('radiation-end')<val('radiation-start')){error.textContent='The course end date must be on or after the start date.';return;}
 if(!get('chemo-fields').hidden&&val('cycle-start')&&val('next-treatment')&&val('next-treatment')<val('cycle-start')){error.textContent='The next treatment date must be on or after the cycle start date.';return;}
 const nextProfile={...p,treatment:val('treatment-select'),lastTreatment:val('last-treatment'),clinicPhone:val('clinic-phone'),chemo:{cycleNumber:val('cycle-number'),cycleStart:val('cycle-start'),nextTreatment:val('next-treatment')},radiotherapy:{site:val('radiation-site'),completedFractions:val('fractions-completed'),totalFractions:val('fractions-planned'),startDate:val('radiation-start'),endDate:val('radiation-end'),status:val('radiation-status')},reporter:{role:val('reporter-role'),name:val('reporter-role')==='caregiver'?val('caregiver-name'):'',relationship:val('reporter-role')==='caregiver'?val('caregiver-relation'):''}};
 if(nextProfile.treatment!==state.profile.treatment){
  const key=state.date+'|'+state.profile.treatment;state.dayDrafts={...(state.dayDrafts||{}),[key]:{draft:copy(state.draft),profile:copy(state.profile),savedDraftId:state.savedDraftId,dirty:!!state.dirty,conversation:copy(state.conversation||null)}};
  const target=state.dayDrafts[state.date+'|'+nextProfile.treatment]||state.records.filter(x=>x.date===state.date&&x.profile?.treatment===nextProfile.treatment).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))[0];
  state.draft=copy(target?.draft||C.initialState(state.date).draft);state.savedDraftId=target?.savedDraftId||target?.id||null;
  const previousExample=Object.values(L.PLANS).some(plan=>plan.name===state.plan.name&&plan.text===state.plan.text);if(previousExample)state.plan={...L.PLANS[nextProfile.treatment==='radiation'?'radio':'chemo']};
 }
 state.profile=nextProfile;state.draft.reporter=copy(nextProfile.reporter);state=upgradeState(state);state.conversation=null;pendingQuestion=null;state.lastRecordUpdate=null;state.dirty=true;persist();dialog.close();renderLeft();renderChat();toast('Details saved for this day. Check the record before saving your day.');});dialog.showModal();
}
function openSettings(){const dialog=document.getElementById('settings-dialog');dialog.innerHTML=`<div class="dialog-head"><h2 id="settings-title">Demo guide</h2><button type="button" class="icon-button" id="close-settings" aria-label="Close demo guide">×</button></div><ol class="walkthrough"><li>Open Treatment details to add a chemotherapy cycle or a radiotherapy site and progress. Choose Patient or Caregiver for the day’s record.</li><li>Use the chat on the right to describe a morning or evening. Choose Try a check-in to prepare a draft, then Send when ready.</li><li>Watch the left panels fill in. Counts and time are separate from patient-rated severity. Read the everyday prompts below the rating choices.</li><li>Speak or upload audio. Correct the transcript, choose Add to message, then Send when ready.</li><li>Upload a PDF or paste care instructions. Ask the chat to explain them and open the original source.</li><li>Try “My temperature is 38.2 C today” with a chemotherapy example to see a source-linked contact prompt.</li><li>Try “I did not take ondansetron because the instructions were unclear” to record a home-care difficulty.</li><li>Check and save the day, then download the summary from My records.</li></ol><details><summary>What this prototype uses</summary><p class="small">Browser-local Whisper transcription; English/Chinese record extraction covering ${Object.keys(K.symptomPatterns).length} symptom categories and ${K.medicines.length} medicine entries, including generic and brand names; separate frequency, severity and daily impact; a sourced breast-cancer knowledge library; uploaded or pasted document reading; extractive document outlines and source retrieval. There is no connected large language model or hospital monitoring. These example controls do not assign CTCAE grades.</p><p class="small">This GitHub Pages demo reads uploaded and pasted instructions in your browser. Notes, uploads, and recordings are not sent to a clinic.</p></details><div class="dialog-actions"><button class="secondary" id="reset-example">Reset this demo</button><button class="primary" id="done-settings">Done</button></div>`;
 for(const id of ['close-settings','done-settings'])document.getElementById(id).addEventListener('click',()=>dialog.close());
 document.getElementById('reset-example').addEventListener('click',()=>{voice.cancel();state=upgradeState(C.initialState(C.localToday()));pendingQuestion=null;skipped=[];persist();dialog.close();renderLeft();buildChat();toast('The fictional example has been reset.');});dialog.showModal();
}
function download(text,name){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function openMobileChat(){document.body.classList.add('mobile-chat-open');document.getElementById('mobile-chat-toggle').setAttribute('aria-expanded','true');document.getElementById('chat-input').focus();requestAnimationFrame(scrollToLatest);}
function closeMobileChat(){document.body.classList.remove('mobile-chat-open');document.getElementById('mobile-chat-toggle').setAttribute('aria-expanded','false');}
document.getElementById('open-profile').addEventListener('click',openProfile);document.getElementById('demo-settings').addEventListener('click',openSettings);
document.getElementById('mobile-chat-toggle').addEventListener('click',()=>document.body.classList.contains('mobile-chat-open')?closeMobileChat():openMobileChat());
window.addEventListener('hashchange',()=>{renderLeft();main.focus({preventScroll:true});});window.addEventListener('beforeunload',()=>voice?.cancel());
state.messages.forEach(m=>{if(m.pending){m.text='That question was interrupted. Please ask it again.';delete m.pending;}});
document.getElementById('switch-pathway').addEventListener('click',showChooser);
if(pathway&&!Pathway.config[pathway].treatments.includes(state.profile.treatment))switchTreatment(Pathway.config[pathway].defaultTreatment);
renderLeft();buildChat();persist();
if(!pathway||!(()=>{try{return localStorage.getItem(Pathway.SETUP_KEY)}catch{return 1}})())showChooser();
})();
