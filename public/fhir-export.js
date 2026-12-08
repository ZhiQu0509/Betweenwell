(function(root){
'use strict';
const T=root.BetweenwellTrends||(typeof require==='function'?require('./trends-core.js'):null);
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const BM=root.BetweenwellBodyMap||(typeof require==='function'?require('./body-map.js'):null);
const BASE='https://zhiqu0509.github.io/Betweenwell/fhir';
const QUESTIONNAIRE_URL=BASE+'/Questionnaire/betweenwell-diary';
const VERSION='1.1';
const QUESTION_ITEMS=[
 ['record-date','Date described','date',false],['treatment-context','Reported treatment context','text',true],['reporter','Person making this record','text',true],['home-care-barriers','Reported difficulties carrying out home care','text',true],
 ['meals','Meal records','text',true],['medicines','Medicine records in the patient diary','text',true],
 ['fluids','Fluid records as reported, including unmeasured containers','text',true],['rest','Sleep and rest records','text',true],
 ['notes','Patient notes and observations','text',true],['temperature-report','Temperature as reported','text',true],
 ['original-words','Original patient messages contributing to this record','text',true]
];
const copy=x=>JSON.parse(JSON.stringify(x));
const text=x=>String(x??'').trim();
const code=x=>text(x).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'unspecified';
function uuid(){
 if(root.crypto?.randomUUID)return root.crypto.randomUUID();
 if(typeof require==='function')return require('node:crypto').randomUUID();
 if(root.crypto?.getRandomValues){const b=new Uint8Array(16);root.crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const s=[...b].map(v=>v.toString(16).padStart(2,'0')).join('');return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20);}
 throw new Error('Secure identifiers are unavailable in this browser. Open the HTTPS website to export.');
}
const coding=(system,id,label)=>({system,code:id,...(label?{display:label}:{})});
const concept=(system,id,label)=>({coding:[coding(system,id,label)],text:label});
const local=(kind,id,label)=>concept(BASE+'/CodeSystem/'+kind,id,label);
const annotation=value=>({text:String(value)});
const ref=fullUrl=>({reference:fullUrl});
function renderLog(item){return Object.entries(item||{}).filter(([k,v])=>!['sourceRecordId','reporter'].includes(k)&&v!==null&&v!==undefined&&v!=='').map(([k,v])=>k+': '+(typeof v==='object'?JSON.stringify(v):String(v))).join(' · ');}
function meaningfulMedicine(m){const name=text(m?.name);return !!name&&!/^(?:medicines today|medicine\s*[—-]\s*name not given|medicine\s*[—-]\s*earlier record|prescribed nausea medicine)$/i.test(name);}
function medicationStatus(m){
 if(m.status==='Not taken')return 'not-taken';
 if(m.status==='Planned')return 'intended';
 if(m.status!=='Taken')return 'unknown';
 const note=text(m.note);
 if(/\b(?:am|currently|still) taking\b|\btake\b.{0,40}\b(?:daily|every day|each day|every morning)\b|正在服|一直在服/i.test(note))return 'active';
 if(/\b(?:took|received|was given|have taken|had an? infusion)\b|吃了|服了|注射了|用了/i.test(note))return 'completed';
 return 'unknown';
}
function questionnaire(id){return {resourceType:'Questionnaire',id,url:QUESTIONNAIRE_URL,version:VERSION,name:'BetweenwellDailyDiary',title:'Betweenwell patient-entered home-care diary',status:'draft',experimental:true,subjectType:['Patient'],description:'Local prototype diary questions. This is not a validated PRO-CTCAE instrument. Original words and recorded amounts are retained without a clinical grade or causal interpretation.',item:QUESTION_ITEMS.map(([linkId,label,type,repeats])=>({linkId,text:label,type,...(repeats?{repeats:true}:{})}))};}
function exportBundle(state,{includeDraft=false,includeOriginals=true,sample=false,now=new Date().toISOString(),idFactory=uuid}={}){
 if(!T||!K)throw new Error('The record export library did not load. Refresh this page.');
 const timestamp=typeof now==='function'?now():now;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(String(timestamp))||!Number.isFinite(Date.parse(timestamp)))throw new Error('The export time must be a complete ISO timestamp.');
 const entries=[],used=new Set();
 const nextId=()=>{const id=String(idFactory());if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||used.has(id))throw new Error('FHIR export requires unique UUID identifiers.');used.add(id);return id;};
 const add=resource=>{const id=nextId(),fullUrl='urn:uuid:'+id;entries.push({fullUrl,resource:{...resource,id}});return fullUrl;};
 const patient=add({resourceType:'Patient',...(text(state.profile?.name)?{name:[{text:state.profile.name}]}:{})});
 const patientReference=ref(patient);
 const qUrl=add(questionnaire('betweenwell-diary'));
 // The entry resource receives its own id; the canonical url/version identifies
 // the questionnaire and is used by QuestionnaireResponse.questionnaire.
 const questionnaireEntry=entries.find(e=>e.fullUrl===qUrl);
 const q=questionnaireEntry.resource;
 const targets=[],byReporter=new Map(),caregivers=new Map();
 function reporterReference(reporter){
  const r=reporter||{role:'patient'};if(r.role!=='caregiver')return patientReference;
  const key=JSON.stringify([text(r.name),text(r.relationship)]);if(!caregivers.has(key)){
   const who=add({resourceType:'RelatedPerson',patient:patientReference,...(text(r.name)?{name:[{text:r.name}]}:{}),...(text(r.relationship)?{relationship:[{text:r.relationship}]}:{})});caregivers.set(key,ref(who));
  }return caregivers.get(key);
 }
 function addTarget(resource,who=patientReference){const url=add(resource);targets.push(url);const key=who.reference;if(!byReporter.has(key))byReporter.set(key,[]);byReporter.get(key).push(url);return url;}

 const days=T.collect(state,{includeDraft});
 function addSymptom(s){
  const who=reporterReference(s.reporter);
  const components=[];
  const attr=(id,label,value)=>{if(text(value)&&!['Not recorded','Time not recorded'].includes(text(value)))components.push({code:local('symptom-attributes',id,label),valueCodeableConcept:local(id,code(value),String(value))});};
  attr('severity','Patient-rated severity',s.severity);attr('frequency','Patient-reported frequency',s.frequency);attr('daily-interference','Earlier activity description',s.interference);attr('activity-interference-daily','Daily activity interference rating',s.interferenceStandard);attr('presence','Reported presence',s.presence);attr('amount','Reported amount',s.amount);attr('time-of-day','Reported time of day',s.time);
  const baseline=text(s.baselineCount)===''?null:Number(s.baselineCount);if(Number.isInteger(baseline)&&baseline>=0)components.push({code:local('symptom-attributes','usual-bowel-movements-per-day','Usual bowel movements per whole day before treatment'),valueInteger:baseline});
  const n=text(s.count)===''?null:Number(s.count);
  if(Number.isInteger(n)&&n>=0)components.push({code:local('symptom-attributes','episode-count',s.id==='diarrhea'?'Reported loose stool count':'Reported episode count'),valueInteger:n});
  if(BM&&Array.isArray(s.marks)&&BM.cleanMarks(s.marks).length)components.push({code:local('symptom-attributes','body-map-spots','Exact spots marked on body map (patient’s own left and right)'),valueString:BM.describeMarks(s.marks)});
  if(BM&&Array.isArray(s.sites)&&s.sites.length)components.push({code:local('symptom-attributes','body-map-location','Location marked on body map (patient’s own left and right)'),valueString:BM.describe(s.sites)});
  if(text(s.intensityText))components.push({code:local('symptom-attributes','intensity-wording','Patient intensity wording'),valueString:s.intensityText});
  const obs={resourceType:'Observation',status:s.status==='draft'?'preliminary':'final',category:[concept('http://terminology.hl7.org/CodeSystem/observation-category','survey','Survey')],code:local('symptoms',s.id,K.symptoms[s.id]?.name||s.id),subject:patientReference,performer:[who],valueString:s.reporter?.role==='caregiver'?'Caregiver-entered symptom report':'Patient-entered symptom report',...(components.length?{component:components}:{}),note:[annotation(s.reporter?.role==='caregiver'?'Reported by a caregiver on the patient’s behalf. Ratings may reflect a proxy account; no clinician-assigned toxicity grade or cause is established.':'Patient-reported app record. No clinician-assigned toxicity grade or cause is established.'),annotation('Recorded under '+s.recordDate+'; day described: '+(s.day||'Today')+'.'),...(text(s.notes)?[annotation(s.notes)]:[])]};
  if(s.assessmentVersion)obs.note.push(annotation('Question wording: '+s.assessmentVersion+'; recall: '+(s.recallPeriod||'reported-day')+'. Daily original wording informed by reviewed NCI symptom attributes.'));if(s.attributeVersions)obs.note.push(annotation('Daily question versions by attribute: '+JSON.stringify(s.attributeVersions)));if(s.clinicalDetails)for(const [key,value] of Object.entries(s.clinicalDetails))if(text(value))obs.note.push(annotation(key+': '+value));
  if(T.validDate(s.reportDate))obs.effectiveDateTime=s.reportDate;
  else obs.note.push(annotation('The date of this symptom report is uncertain; no effective date was assigned.'));
  addTarget(obs,who);
 }
 for(const day of days){
  for(const s of day.rawSymptoms)addSymptom(s);
  for(const context of day.contexts||[{profile:day.profile,reporter:{role:'patient'},status:day.status,originals:day.originals}]){
   const who=reporterReference(context.reporter);
   const items=[{linkId:'record-date',text:'Date described',answer:[{valueDate:day.date}]}];
   const addAnswers=(id,values)=>{const answers=values.map(text).filter(Boolean);if(answers.length)items.push({linkId:id,text:QUESTION_ITEMS.find(x=>x[0]===id)[1],answer:answers.map(valueString=>({valueString}))});};
   addAnswers('treatment-context',[T.treatmentContext(context.profile,day.date)]);
   addAnswers('reporter',[T.reporterText(context.reporter)]);
   const own=field=>(day[field]||[]).filter(item=>!context.sourceRecordId||item.sourceRecordId===context.sourceRecordId);
   for(const [id,field] of [['meals','meals'],['medicines','medications'],['fluids','fluids'],['rest','rest'],['notes','notes']])addAnswers(id,own(field).map(renderLog));
   addAnswers('home-care-barriers',own('barriers').map(T.barrierText));
   addAnswers('temperature-report',(day.temperatures||[]).filter(item=>!context.sourceRecordId||item.sourceRecordId===context.sourceRecordId).map(renderLog));
   if(includeOriginals)addAnswers('original-words',context.originals||[]);
   const qr={resourceType:'QuestionnaireResponse',questionnaire:q.url+'|'+q.version,status:context.status==='saved'?'completed':'in-progress',subject:patientReference,source:who,author:who,item:items};
   addTarget(qr,who);
  }
  const temps=day.temperatures?.length?day.temperatures:day.temperature?[day.temperature]:[];
  for(const m of day.medications||[]){if(!meaningfulMedicine(m))continue;
   const who=reporterReference(m.reporter);
   const statement={resourceType:'MedicationStatement',status:medicationStatus(m),medicationCodeableConcept:{...(m.medicineId?{coding:[coding(BASE+'/CodeSystem/medicine-names',m.medicineId,m.name)]}:{}),text:m.reportedName?m.reportedName+' (recorded as '+m.name+')':m.name},subject:patientReference,effectiveDateTime:day.date,informationSource:who,note:[annotation('App report status: '+(m.status||'Not recorded')+'. This statement describes reported use, not the prescribed regimen or adherence.'),...(text(m.note)?[annotation(m.note)]:[]),...(text(m.time)?[annotation('Reported time of day: '+m.time)]:[]),...(m.needsNameCheck?[annotation('Medicine name has not yet been checked by the patient.')]:[])]};
   if(statement.status==='completed')statement.note.push(annotation('Completed refers to the historical use episode described by the patient; it does not indicate that the treatment course was discontinued.'));
   if(text(m.dose))statement.dosage=[{text:'Patient-reported amount: '+m.dose}];
   addTarget(statement,who);
  }
  for(const temp of temps){const n=text(temp.value)===''?NaN:Number(temp.value);if(!Number.isFinite(n)||!['C','F'].includes(temp.unit))continue;
   const who=reporterReference(temp.reporter);
   addTarget({resourceType:'Observation',status:day.status==='saved'?'final':'preliminary',code:concept('http://loinc.org','8310-5','Body temperature'),subject:patientReference,performer:[who],effectiveDateTime:day.date,valueQuantity:{value:n,unit:temp.unit==='C'?'°C':'°F',system:'http://unitsofmeasure.org',code:temp.unit==='C'?'Cel':'[degF]'},note:[annotation((temp.reporter?.role==='caregiver'?'Temperature entered by a caregiver.':'Temperature entered by the patient.')+' Measurement time and method were not established.')]},who);
  }
 }
 for(const s of days.undated||[])addSymptom(s);
 for(const [who,resourceUrls] of byReporter)add({resourceType:'Provenance',target:resourceUrls.map(ref),recorded:timestamp,activity:local('export-activities','patient-record-export','Export of patient or caregiver app records'),agent:[{who:ref(who)}],reason:[{text:'Home-care diary export, attributed to its reported source. The receiving system must establish patient and caregiver identity and review the local terminology mapping.'}]});
 const bundle={resourceType:'Bundle',id:nextId(),meta:{source:BASE,tag:[coding(BASE+'/CodeSystem/export-source',sample?'synthetic-example':'patient-entered-records',sample?'Fictional example data':'Patient-entered local app records')]},type:'collection',timestamp,entry:entries};
 const check=validateBundle(bundle);if(!check.valid)throw new Error('The FHIR export could not pass its local checks: '+check.issues.filter(i=>i.severity==='error').map(i=>i.diagnostics).join(' '));
 return bundle;
}
function summary(bundle){
 const counts={},dates=new Set();
 for(const e of bundle?.entry||[]){const r=e.resource;if(!r)continue;counts[r.resourceType]=(counts[r.resourceType]||0)+1;if(r.resourceType==='QuestionnaireResponse')for(const item of r.item||[])if(item.linkId==='record-date')for(const a of item.answer||[])if(a.valueDate)dates.add(a.valueDate);}
 return {resources:(bundle?.entry||[]).length,counts,recordDays:dates.size,dates:[...dates].sort(),sample:(bundle?.meta?.tag||[]).some(t=>t.system===BASE+'/CodeSystem/export-source'&&t.code==='synthetic-example')};
}
function validateBundle(bundle){
 const issues=[],error=(code,diagnostics)=>issues.push({severity:'error',code,diagnostics});
 if(!bundle||bundle.resourceType!=='Bundle'||bundle.type!=='collection')error('structure','Expected a FHIR collection Bundle.');
 if(bundle?.total!==undefined)error('structure','A collection Bundle must not contain search/history total.');
 if(!Array.isArray(bundle?.entry)||!bundle.entry.length)error('required','The collection must include its resources.');
 const fullUrls=new Set(),ids=new Set(),types=new Set(['Patient','RelatedPerson','Questionnaire','QuestionnaireResponse','Observation','MedicationStatement','Provenance']);
 const entries=Array.isArray(bundle?.entry)?bundle.entry:[];
 for(const entry of entries){
  if(!entry||typeof entry!=='object'){error('structure','Every bundle entry must be an object.');continue;}
  if(!/^urn:uuid:[0-9a-f-]{36}$/i.test(entry.fullUrl||''))error('value','Each entry requires a UUID fullUrl.');
  if(fullUrls.has(entry.fullUrl))error('duplicate','Resource fullUrls must be unique.');fullUrls.add(entry.fullUrl);
  if(entry.request||entry.response)error('structure','Collection entries cannot contain transaction request or response.');
  const r=entry.resource;if(!r||!types.has(r.resourceType)){error('structure','An unsupported resource appears in the export.');continue;}
  if(!/^[A-Za-z0-9\-.]{1,64}$/.test(r.id||'')||ids.has(r.id))error('value','Resource IDs must be unique and valid FHIR IDs.');ids.add(r.id);
  if(r.resourceType==='RelatedPerson'&&!r.patient)error('required','Caregiver resources require the patient reference.');
  if(r.resourceType==='Observation'&&(!r.status||!r.code||!r.subject))error('required','Observation status, code and patient reference are required by this export.');
  if(r.resourceType==='MedicationStatement'&&(!r.status||!r.medicationCodeableConcept||!r.subject))error('required','Medication statements require a status, medicine and patient.');
  if(r.resourceType==='QuestionnaireResponse'&&(!r.status||!r.questionnaire||!r.subject))error('required','Diary responses require their questionnaire and patient.');
  if(r.resourceType==='Provenance'&&(!r.recorded||!r.agent?.length||!r.target?.length))error('required','Provenance requires a recorded time, agent and targets.');
  if(r.effectiveDateTime&&!T.validDate(r.effectiveDateTime))error('value','Report effective dates must be calendar dates without invented clock times.');
 }
 const questionnaires=new Map(entries.filter(e=>e?.resource?.resourceType==='Questionnaire').map(e=>[e.resource.url+'|'+e.resource.version,e.resource]));
 const visit=value=>{if(!value||typeof value!=='object')return;if(value.reference&&String(value.reference).startsWith('urn:uuid:')&&!fullUrls.has(value.reference))error('not-found','An internal resource reference does not resolve.');for(const child of Object.values(value)){if(Array.isArray(child))child.forEach(visit);else if(child&&typeof child==='object')visit(child);}};
 for(const entry of entries){visit(entry?.resource);const r=entry?.resource;if(r?.resourceType==='QuestionnaireResponse'){
  const q=questionnaires.get(r.questionnaire);if(!q)error('not-found','A diary response questionnaire is not included.');
  else {const links=new Set(q.item.map(i=>i.linkId));for(const i of r.item||[])if(!links.has(i.linkId))error('structure','A diary answer has an unknown question link.');}
 }}
 return {valid:issues.length===0,issues,scope:'Betweenwell application-level export checks; not a full HL7 FHIR validator or receiving-system profile validation.'};
}
const api={exportBundle,summary,validateBundle,questionnaire,medicationStatus,BASE,QUESTIONNAIRE_URL,VERSION};
root.BetweenwellFHIR=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
