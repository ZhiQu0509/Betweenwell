(function(root){
'use strict';
const C=root.BetweenwellWorkspaceCore||(typeof require==='function'?require('./workspace-core.js'):null);
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const T=root.BetweenwellTreatmentContext||(typeof require==='function'?require('./treatment-context.js'):null);
const PE=root.BetweenwellPatientEvidence||(typeof require==='function'?(()=>{try{return require('./patient-evidence.js');}catch(e){return null;}})():null);
const P=root.BetweenwellProAssessment||(typeof require==='function'?require('./pro-assessment.js'):null);
const copy=x=>JSON.parse(JSON.stringify(x));
const norm=x=>String(x||'').replace(/[’‘]/g,"'").trim().toLowerCase();
const noAnswer=t=>/^(?:no(?:pe)?|not (?:yet|today)|nothing(?: yet)?|none|还没|没有|没吃|没喝|没用|今天没有)[.!。！]?$/i.test(t);
const YES_A_LITTLE_NO=['Yes','A little','No','Not sure'];
const MEAL_CHOICES=["I haven't eaten yet.",'I ate toast or bread.','I ate porridge or oatmeal.','I ate rice or noodles.','I ate soup or broth.','I ate eggs.','I ate fruit or yogurt.','I ate chicken or fish.','I ate only a few bites.'];
const MULTI_CLINICAL=new Set(['skinAppearance','skinOpen','abdominalPainType','urineSigns','bowelChange']);
const CLINICAL_CHOICES={oralIntake:YES_A_LITTLE_NO,selfCare:YES_A_LITTLE_NO,dailyTasks:YES_A_LITTLE_NO,mouthIntake:YES_A_LITTLE_NO,handFootTasks:YES_A_LITTLE_NO,restRelief:YES_A_LITTLE_NO,
 fluidTolerance:['Yes, most of the time','Only small sips','No, it came back up','Not sure'],vomitingSupport:['Yes, I contacted them','No, I managed at home','Not sure'],
 bowelChange:['Looser than usual','Harder than usual','More often','Less often','No change'],
 stoolBlood:['No','A little','More than a little','Not sure'],breathChange:['Better','About the same','Worse','Not sure'],coughBlood:['No','A small amount','Yes, fresh blood','Not sure'],
 swallowEating:YES_A_LITTLE_NO,skinAppearance:['Pink or red','Dry or itchy','Darker than usual','Tender or sore','Peeling','No change'],skinOpen:['No','Peeling only','Blisters','Open or weeping','Not sure'],skinCare:YES_A_LITTLE_NO,abdominalPainType:['Cramping','Constant','Mostly with a stool','Not sure'],urineSigns:['None of these','Cloudy or smelly urine','Blood in the urine','Fever','More than one of these']};
const clinicalChoices=key=>[...(CLINICAL_CHOICES[key]||[])];
function context(state){
 const previous=state.conversation;
 return previous?.date===state.date?{...previous,known:{...previous.known},skipped:[...(previous.skipped||[])],focus:[...(previous.focus||[])],clarifications:(previous.clarifications||[]).map(x=>({...x})),treatmentAnswered:[...(previous.treatmentAnswered||[])]}:{date:state.date,known:{meals:false,medications:false,fluids:false},skipped:[],focus:[],clarifications:[],treatmentAnswered:[],pending:null,finished:false};
}
function updateLabels(parsed){
 const labels=[];
 if(parsed.symptoms.length)labels.push('Symptoms');
 for(const [key,label] of [['meals','Meals'],['medications','Medicines'],['fluids','Water & fluids'],['rest','Sleep & rest'],['notes','Notes']])if(parsed[key].length)labels.push(label);
 if(parsed.barriers?.length)labels.push('Home-care difficulties');if(parsed.temperature)labels.push('Temperature');return labels;
}
function questionText(text,s){return s.day&&s.day!=='Today'?text.replace(/today/gi,'on the day described'):text;}
function attributeQuestion(row,attribute,state){
 const s=row.s,config=P.get(s.id,state.profile),key=attribute==='interference'?'interferenceStandard':attribute,kind=attribute==='severity'?'rating':attribute==='interference'?'impact':attribute;
 let text=questionText(config.questions[attribute],s);
 if(state.draft.reporter?.role==='caregiver'||state.profile.reporter?.role==='caregiver')text='If the patient has told you: '+text+' You can leave this blank.';
 if(attribute==='severity'&&s.intensityText)text='You described it as “'+s.intensityText+'”. '+text;
 if(attribute==='severity'&&P.severityAnchors)text+='\n'+P.severityAnchors(s.id,state.profile).map(a=>a.level+': '+a.text).join('\n');
 return {id:s.id+':'+attribute,kind,symptom:s.id,entryIndex:row.entryIndex,key,text,choices:[...P.labels[attribute]]};
}
function ratingQuestion(row,state){return attributeQuestion(row,'severity',state);}
function available(s,attribute,state){return P.visibleAttributes(s,state.profile).includes(attribute);}
const NORMAL={
 nausea:{text:'Feeling sick is common with chemotherapy. About 4 to 6 in 10 people have it.',anchor:'nausea'},
 vomiting:{text:'It is common with chemotherapy: about 4 to 6 in 10 people feel sick, and 1 in 10 to 1 in 4 vomit. Fever of 100.4°F (38°C) or more: call your care team right away.',anchor:'nausea'},
 fatigue:{text:'Feeling very tired is very common during chemotherapy or radiotherapy. About 8 in 10 people have it.',anchor:'fatigue'},
 skin:{text:'Skin changes are common during breast radiotherapy. Almost everyone gets some, and about 1 in 3 get moderate or worse.',anchor:'skin'},
 numbness:{text:'Numb or tingling hands and feet are common early with some chemotherapy drugs, and it eases for many. Tell your care team about any new change.',anchor:'neuropathy'},
 fever:{text:'A temperature of 100.4°F (38°C) or more during chemotherapy: call your care team right away, even at night.',anchor:'fever'}
};
function next(state,ctx){
 const required=C.nextQuestion(state,ctx.skipped,ctx.focus);if(required&&required.key!=='baselineCount')return {...required,kind:required.key==='baselineCount'?'baseline':'symptom',multi:required.key==='time',choices:required.key==='time'?['Morning','Afternoon','Evening','Overnight','All day, constant','Off and on through the day']:required.key==='baselineCount'?['Usually once a day.','Usually twice a day.']:['Once','Twice']};
 const barrier=T.nextBarrier(state,ctx);if(barrier)return barrier;
 if(required)return {...required,kind:'baseline',choices:['Usually once a day.','Usually twice a day.']};
 const unnamedMissed=state.draft.medications.findIndex((m,i)=>m.status==='Not taken'&&m.name==='Medicine — name not given'&&!ctx.skipped.includes('missed-medicine-name:'+i)&&state.draft.barriers?.some(b=>b.task==='medication'&&b.category==='forgot'));
 if(unnamedMissed>=0)return {id:'missed-medicine-name:'+unnamedMissed,kind:'missed-medicine-name',entryIndex:unnamedMissed,text:'Which medicine did you forget to take? You can type the name as it appears on the label.',choices:["I don't know the name."]};
 const unclear=(ctx.clarifications||[]).find(x=>!x.resolved&&!ctx.skipped.includes(x.id));
 if(unclear)return {id:unclear.id,kind:'clarify',text:'What do you mean by “'+unclear.text+'”? You can describe what happened or how it felt.',choices:[]};
 const rows=[...new Set([...(ctx.focus||[]),...state.draft.symptoms.map((_,i)=>i)])].map(entryIndex=>({entryIndex,s:state.draft.symptoms[entryIndex]})).filter(row=>row.s);
 const priorityRows=[...rows].sort((a,b)=>Number(!!K.symptoms[b.s.id]?.askSeverityFirst)-Number(!!K.symptoms[a.s.id]?.askSeverityFirst));
 for(const row of priorityRows){const s=row.s;if(!s.reported)continue;const attributes=P.visibleAttributes(s,state.profile);for(const attribute of ['frequency','severity','interference','presence','amount']){if(!attributes.includes(attribute)||ctx.skipped.includes(s.id+':'+attribute))continue;if(attribute==='frequency'&&K.symptoms[s.id]?.countUnit&&s.count!==''&&s.count!==undefined)continue;const key=attribute==='interference'?'interferenceStandard':attribute;if(s[key]===undefined||s[key]===''||s[key]==='Not recorded')return attributeQuestion(row,attribute,state);}}
 const medicineIndex=state.draft.medications.findIndex((m,i)=>m.needsNameCheck&&!ctx.skipped.includes('medicine-name:'+i));
 if(medicineIndex>=0){const m=state.draft.medications[medicineIndex];return {id:'medicine-name:'+medicineIndex,kind:'medicine-check',entryIndex:medicineIndex,text:'I’ve kept “'+m.name+'” as you wrote it. Could you check the name on the package or prescription and type it here?',choices:['That is the name on the label.']};}
 if(ctx.finished)return null;
 const treatment=T.nextPrompt(state,ctx);if(treatment)return treatment;
 const hasDay=state.draft.symptoms.some(s=>s.reported)||['meals','medications','fluids','rest'].some(k=>state.draft[k].length);
 if(!hasDay)return {id:'day',kind:'day',text:'What has your day been like? Tell me about any symptoms, food, medicines, or rest.',choices:[]};
 if(!ctx.known.meals&&!ctx.skipped.includes('meals'))return {id:'meals',kind:'meals',text:state.draft.meals.length?'Have you had anything else to eat since your earlier note? What did you have, and was eating comfortable?':'Have you had anything to eat today? What did you eat, and was eating comfortable?',multi:true,choices:MEAL_CHOICES};
 if(!ctx.known.medications&&!ctx.skipped.includes('medications'))return {id:'medications',kind:'medications',text:state.draft.medications.length?'Have you taken any more medicine since your earlier note? Tell me the name and when you took it.':'Have you taken any medicines today? If so, tell me the name and when you took it.',choices:["I haven't taken any medicine today.",'I took my prescribed nausea medicine this morning.']};
 if(!ctx.known.fluids&&!ctx.skipped.includes('fluids'))return {id:'fluids',kind:'fluids',text:state.draft.fluids.length?'Have you had more to drink since your earlier note? Tell me what you drank and roughly how much, if you know.':'What have you had to drink today? Pick the closest, or type it your own way, such as "2 glasses", "a 500 mL bottle" or "a little tea". Cups are different sizes, so a rough idea is fine.',choices:['Only a few sips','Less than usual','About what I usually drink','More than usual',"I haven't had anything to drink yet."]};
 for(const row of rows){const s=row.s;if(!s.reported||s.frequency==='Never'||s.severity==='None')continue;const prompt=P.get(s.id,state.profile).clinicalPrompts.find(p=>p.kind!=='count'&&!s.clinicalDetails?.[p.key]&&!ctx.skipped.includes(s.id+':clinical:'+p.key));if(prompt)return {id:s.id+':clinical:'+prompt.key,kind:'clinical-details',symptom:s.id,entryIndex:row.entryIndex,key:prompt.key,text:questionText(prompt.text,s),multi:MULTI_CLINICAL.has(prompt.key),choices:clinicalChoices(prompt.key)};}
 if(!ctx.known.rest&&!ctx.skipped.includes('rest'))return {id:'rest',kind:'rest',text:'How has your sleep or rest been today? A nap, a poor night or no rest yet all count.',choices:['I slept well','I slept poorly','I took a nap',"I haven't rested yet"]};
 return {id:'anything-else',kind:'open',text:'Is there anything else you want to add or ask about? You can also paste a link to your care instructions.',choices:[]};
}
function contextualEntries(state,ctx,text,parsed){
 const q=ctx.pending,t=norm(text),d=state.draft;let answered=false;
 if(!q)return answered;
 if(['meals','medications','fluids'].includes(q.kind)){
  if(parsed[q.kind].length)answered=true;
  else if(noAnswer(t)||/haven't (?:eaten|had|taken|drunk)|didn't (?:eat|take|drink)|没有(?:吃|喝|服)|还没(?:吃|喝)/i.test(t)){
   const item=q.kind==='meals'?{name:'Meal note',time:'Time not recorded',note:text}:q.kind==='medications'?{name:'Medicines today',status:'Not taken',time:'Time not recorded',note:text}:{amount:'',unit:'Not measured',time:'Time not recorded',note:text};
   d[q.kind].push(item);parsed[q.kind].push(item);answered=true;
  }else if(q.kind==='meals'&&/toast|soup|rice|bread|oatmeal|porridge|yogurt|sandwich|banana|egg|chicken|pasta|粥|面包|米饭|汤|鸡蛋|燕麦|面条/i.test(t)){
   const item={name:'Meal',time:C.timeOfDay(text)||'Time not recorded',note:text};d.meals.push(item);parsed.meals.push(item);answered=true;
  }else if(q.kind==='medications'){
   const matches=K.matchMedicines(text);
   if(matches.length){for(const m of matches){const item={medicineId:m.medicine.id,name:m.medicine.name,reportedName:m.reportedName,status:'Taken',time:C.timeOfDay(text)||'Time not recorded',note:text,verifiedName:true};d.medications.push(item);parsed.medications.push(item);}answered=true;}
   else if(/^(yes|是的|吃了|服了)[.!。！]?$/i.test(t)){const item={name:'Medicine — name not given',status:'Taken',time:'Time not recorded',note:text};d.medications.push(item);parsed.medications.push(item);answered=true;}
  }else if(q.kind==='fluids'&&(/water|tea|juice|broth|coffee|milk|soda|smoothie|drink|drank|sips?|usual|little|lot|cups?|glass(?:es)?|bottles?|\bml\b|litres?|liters?|\boz\b|水|茶|果汁|汤|咖啡|牛奶|喝/i.test(t))&&t.length<160){
   const item={amount:'',unit:'Not measured',time:C.timeOfDay(text)||'Time not recorded',note:text};d.fluids.push(item);parsed.fluids.push(item);answered=true;
  }
  if(answered)ctx.known[q.kind]=true;
 }
 if(q.kind==='rest'){
  if(parsed.rest.length)answered=true;
  else if(t.length<160&&(/sleep|slept|rest|nap|bed|awake|insomnia|睡|休息|困/i.test(t)||noAnswer(t))){const item={name:/nap|小睡|午睡/i.test(t)?'Nap':/sleep|slept|睡/i.test(t)?'Sleep':'Rest',duration:'Not measured',time:'Time not recorded',note:text};d.rest.push(item);parsed.rest.push(item);answered=true;}
  if(answered)ctx.known.rest=true;
 }
 if(q.kind==='rating'){
  const rating=P.labels.severity.find(v=>v.toLowerCase()===t.replace(/[.!。！]$/,''))||C.severity(text),target=d.symptoms[q.entryIndex]?.id===q.symptom?d.symptoms[q.entryIndex]:d.symptoms.find(s=>s.id===q.symptom);
  if(rating&&target&&(!parsed.symptoms.length||parsed.symptoms.every(s=>s.id===q.symptom))){target.severity=rating;answered=true;if(!parsed.symptoms.length)parsed.symptoms.push({...target});}
 }
 if(['frequency','presence','amount'].includes(q.kind)){
  const value=P.labels[q.kind].find(v=>v.toLowerCase()===t.replace(/[.!。！]$/,''))||(q.kind==='frequency'?C.frequency(text):'');
  const target=d.symptoms[q.entryIndex]?.id===q.symptom?d.symptoms[q.entryIndex]:d.symptoms.find(s=>s.id===q.symptom);
  if(value&&target&&(!parsed.symptoms.length||parsed.symptoms.every(s=>s.id===q.symptom))){target[q.key]=value;answered=true;if(!parsed.symptoms.length)parsed.symptoms.push({...target});}
 }
 if(q.kind==='impact'){
  const target=d.symptoms[q.entryIndex]?.id===q.symptom?d.symptoms[q.entryIndex]:d.symptoms.find(s=>s.id===q.symptom);
  const standard=P.labels.interference.find(v=>v.toLowerCase()===t.replace(/[.!。！]$/,''));
  const legacy=K.interference.find(v=>v!=='Not recorded'&&v.toLowerCase()===t.replace(/[.!。！]$/,''));
  if(target&&standard&&(!parsed.symptoms.length||parsed.symptoms.every(s=>s.id===q.symptom))){target.interferenceStandard=standard;answered=true;parsed.symptoms.push({...target});}
  else if(target&&legacy&&(!parsed.symptoms.length||parsed.symptoms.every(s=>s.id===q.symptom))){target.interference=legacy;answered=true;parsed.symptoms.push({...target});}
 }
 if(q.kind==='clinical-details'&&clinicalChoices(q.key).length&&String(text).split(/\s*,\s*/).every(x=>clinicalChoices(q.key).includes(x.trim()))){parsed.symptoms.length=0;parsed.notes=(parsed.notes||[]).filter(n=>n.kind!=='My words'||n.text!==String(text));}
 if(q.kind==='clinical-details'&&(!parsed.symptoms.length||parsed.symptoms.every(s=>s.id===q.symptom))){
  const target=d.symptoms[q.entryIndex]?.id===q.symptom?d.symptoms[q.entryIndex]:d.symptoms.find(s=>s.id===q.symptom);
  if(target){target.clinicalDetails={...(target.clinicalDetails||{}),[q.key]:String(text)};parsed.symptoms.push({...target});answered=true;}
 }
 if(q.kind==='missed-medicine-name'){
  const item=d.medications[q.entryIndex],match=K.matchMedicines(text)[0],name=String(text).replace(/^(?:it was|it is|it's|the name is|called)\s+/i,'').replace(/[.!。！]$/,'').trim();
  if(/(?:don't|do not) know|not sure|cannot remember|can't remember|不知道|不记得/i.test(text)){if(!ctx.skipped.includes(q.id))ctx.skipped.push(q.id);answered=true;}
  else if(item&&(match||(/^[a-z][a-z0-9.-]*(?: [a-z][a-z0-9.-]*){0,3}$/i.test(name)&&!(/^(?:i |no|not |it |them|that |none|nothing|my |the )/i.test(name))))){
   const label=match?.medicine.name||name;
   const duplicates=parsed.medications.filter(m=>m.status!=='Taken'&&(match?m.medicineId===match.medicine.id:m.name===name));
   d.medications=d.medications.filter(m=>!duplicates.some(x=>JSON.stringify(x)===JSON.stringify(m)));parsed.medications=parsed.medications.filter(m=>!duplicates.includes(m));
   Object.assign(item,{name:label,reportedName:match?.reportedName||name,...(match?{medicineId:match.medicine.id,verifiedName:true,needsNameCheck:false}:{verifiedName:false,needsNameCheck:true})});
   for(const b of d.barriers||[])if(b.task==='medication'&&b.category==='forgot'&&(!b.medicineName||b.medicineName==='Medicine — name not given')){b.medicineName=label;parsed.barriers.push({...b});}
   parsed.medications.push({...item});answered=true;
  }
 }
 if(q.kind==='medicine-check'){
  const item=d.medications[q.entryIndex],match=K.matchMedicines(text)[0];
  if(item&&match){
   const newlyParsed=parsed.medications.find(m=>m.medicineId===match.medicine.id);
   if(newlyParsed){const duplicate=d.medications.findIndex((m,i)=>i!==q.entryIndex&&m.medicineId===match.medicine.id&&m.note===text);if(duplicate>=0)d.medications.splice(duplicate,1);}
   Object.assign(item,{medicineId:match.medicine.id,name:match.medicine.name,reportedName:match.reportedName,needsNameCheck:false,verifiedName:true});parsed.medications=parsed.medications.filter(m=>m!==newlyParsed);parsed.medications.push({...item});answered=true;
  }
  else if(item&&/^(?:that is|that's|yes[, ]*that is|yes[, ]*that's) (?:the |the exact )?name on (?:the |my )?label[.!]?$/i.test(text)){item.needsNameCheck=false;item.nameConfirmed=true;parsed.medications.push({...item});answered=true;}
 }
 if(q.kind==='treatment'&&!parsed.symptoms.length&&(q.contextKey==='chemo-onset'?/before|after|started|began|since|not sure|don't (?:know|remember)|do not (?:know|remember)|\d{4}-\d{2}-\d{2}|治疗前|治疗后/.test(t):q.contextKey==='radiation-location'?/area|breast|chest|arm|neck|side|both|elsewhere|somewhere|皮肤|胸|手臂/.test(t):/^(?:yes|no)\b|difficulty|hard|unclear|instructions|directions|skin care|skin-care|没|难|说明/.test(t))){ctx.treatmentAnswered=ctx.treatmentAnswered||[];if(!ctx.treatmentAnswered.includes(q.contextKey))ctx.treatmentAnswered.push(q.contextKey);const item={kind:'Treatment context — '+q.contextKey,text};d.notes=d.notes.filter(n=>n.kind!=='My words'||n.text!==text);d.notes.push(item);parsed.notes.push(item);answered=true;}
 if(q.kind==='barrier'){const b=(d.barriers||[])[q.entryIndex];if(b&&!parsed.symptoms.length){const instructionMentions=parsed.medications.filter(m=>m.status==='Question about instructions');d.medications=d.medications.filter(m=>!instructionMentions.some(x=>JSON.stringify(x)===JSON.stringify(m)));parsed.medications=parsed.medications.filter(m=>m.status!=='Question about instructions');const category=T.barrierCategory(text);if(b.category==='not-recorded'){b.category=category==='not-recorded'?'other':category;b.status=b.category==='unclear-instructions'?'needs-clarification':'recorded';}else b.status='recorded';b.detail=[b.detail,text].filter(Boolean).join(' · ');const duplicates=(parsed.barriers||[]).filter(x=>x.id!==b.id).map(x=>x.id);d.barriers=d.barriers.filter(x=>!duplicates.includes(x.id));parsed.barriers=(parsed.barriers||[]).filter(x=>x.id!==b.id&&!duplicates.includes(x.id));parsed.barriers.push({...b});answered=true;}}
 if(answered)parsed.notes=parsed.notes.filter(n=>n.kind!=='My words'||n.text!==text);
 if(answered)d.notes=d.notes.filter(n=>n.kind!=='My words'||n.text!==text);
 return answered;
}
function turn(previous,text){
 text=String(text||'').trim();let ctx=context(previous),state,parsed,clarified=false;
 if(/^(?:skip(?: (?:this|for now))?|later|先跳过|跳过|稍后)[.!。！]?$/i.test(text)){
  state=copy(previous);parsed=C.parse('');if(ctx.pending&&!ctx.skipped.includes(ctx.pending.id))ctx.skipped.push(ctx.pending.id);
  ctx.pending=next(state,ctx);state.conversation=ctx;
  return {state,reply:'We can leave that for later.',question:ctx.pending,updates:[],sources:[]};
 }
 if(/^(?:done|that's all|that is all|nothing else|先这样|没了|没有别的了)[.!。！]?$/i.test(text)){
  state=copy(previous);ctx.finished=true;ctx.pending=null;state.conversation=ctx;
  return {state,reply:'Your notes are here whenever you want to add more. You can check the panels and choose Save my day when you’re ready.',question:null,updates:[],sources:[]};
 }
 if(/^(?:hi|hello|hey|你好|嗨)[.!。！]?$/i.test(text)){
  state=copy(previous);ctx.pending=ctx.pending||next(state,ctx);state.conversation=ctx;
  return {state,reply:previous.profile.reporter?.role==='caregiver'?'Hi. You’re making today’s record for '+(previous.profile.name||'the patient')+'.':'Hi, '+String(previous.profile.name||'there').split(' ')[0]+'.',question:ctx.pending,updates:[],sources:[]};
 }
 const incoming=C.parse(text,previous.profile),responding=['symptom','baseline'].includes(ctx.pending?.kind)&&(!incoming.symptoms.length||incoming.symptoms.some(s=>s.id===ctx.pending.symptom));
 if(responding){
  const result=C.answerFollowUp(previous,ctx.pending,text);state=result.state;parsed=result.parsed;clarified=result.understood;
 }else if(ctx.pending?.kind==='clinical-details'&&clinicalChoices(ctx.pending.key).length&&String(text).split(/\s*,\s*/).every(x=>clinicalChoices(ctx.pending.key).includes(x.trim()))){const result=C.apply(previous,'');state=result.state;parsed=result.parsed;
 }else {const result=C.apply(previous,text,{freshReports:!/^actually\b|^correction\b|^其实|^应该是/i.test(text)});state=result.state;parsed=result.parsed;}
 // A prompted rating belongs to that symptom, not a different symptom mentioned later.
 if(ctx.pending?.kind==='rating'&&!parsed.symptoms.length){const targetIndex=Number.isInteger(ctx.pending.entryIndex)?ctx.pending.entryIndex:previous.draft.symptoms.findIndex(s=>s.id===ctx.pending.symptom);for(let i=0;i<previous.draft.symptoms.length;i++)if(i!==targetIndex)state.draft.symptoms[i].severity=previous.draft.symptoms[i].severity;}
 const answered=contextualEntries(state,ctx,text,parsed);
 if(ctx.pending?.kind==='clarify'&&parsed.symptoms.length){const item=ctx.clarifications.find(x=>x.id===ctx.pending.id);if(item)item.resolved=true;}
 for(const item of parsed.unresolved||[])if(!ctx.clarifications.some(x=>x.text===item.text))ctx.clarifications.push({id:'clarify-symptom:'+ctx.clarifications.length,text:item.text,resolved:false});
 if(parsed.symptoms.length){
  const indices=parsed.symptoms.map(s=>{for(let i=state.draft.symptoms.length-1;i>=0;i--){const row=state.draft.symptoms[i];if(row.id===s.id&&row.day===s.day&&(s.time==='Time not recorded'||row.time===s.time))return i;}return -1;}).filter(i=>i>=0);
  ctx.focus=[...new Set([...indices,...ctx.focus])];
  if(!responding)ctx.skipped=ctx.skipped.filter(id=>!parsed.symptoms.some(s=>id===s.id+':count'||id===s.id+':time'));
 }
 for(const kind of ['meals','medications','fluids','rest'])if(parsed[kind].length)ctx.known[kind]=true;
 const priorFlagIds=new Set((C.alerts(previous)||[]).map(f=>f.id));
 const flags=C.alerts(state),urgent=flags.find(f=>f.level==='urgent'||f.level==='emergency');
 if(urgent){ctx.pending=null;state.conversation=ctx;return {state,reply:urgent.title+'. '+urgent.detail,question:null,updates:updateLabels(parsed),sources:[urgent.source]};}
 ctx.finished=false;
 let reply='I’ve kept that with today’s notes.';
 if(parsed.notes.some(n=>n.kind==='Felt better afterward')&&parsed.rest.length)reply='You felt better after resting. I’ve kept that alongside what you told me about your symptoms.';
 else if(parsed.notes.some(n=>n.kind==='No improvement reported'))reply='I’ve noted that resting or what you tried did not make things better.';
 else if(clarified)reply='Thanks, that fills in the missing detail about your symptom.';
 else if(parsed.symptoms.length){const bits=parsed.symptoms.map(s=>{const name=K.symptoms[s.id]?.name.toLowerCase();if(!name)return null;const d=[];if(K.symptoms[s.id]?.countUnit&&s.count!==''&&s.count!==undefined)d.push(s.count==='1'?'1 time':s.count+' times');if(s.time&&s.time!=='Time not recorded')d.push(s.time.toLowerCase());return name+(d.length?' ('+d.join(', ')+')':'');}).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);reply='I’ve recorded '+bits.join(' and ')+(bits.some(x=>x.includes('('))?'.':', including the details you gave me.');}
 else if(parsed.barriers?.some(b=>b.category==='forgot'&&b.task==='medication'))reply='I’ve recorded the missed medicine and “Forgot” in Home-care difficulties.';
 else if(parsed.barriers?.length)reply='I’ve recorded what made your home care difficult, so it can be reviewed with your team.';
 else if(parsed.meals.length)reply='I’ve added what you told me about eating to Meals.';
 else if(parsed.medications.length)reply='I’ve added '+(parsed.medications.length>1?'those medicines':'that medicine information')+' to your record.';
 else if(parsed.fluids.length)reply='I’ve added that to Water & fluids.';
 if(parsed.symptoms.length>1&&!parsed.symptoms.every(s=>reply.toLowerCase().includes(K.symptoms[s.id].name.toLowerCase())))reply+=' I’ve also recorded '+[...new Set(parsed.symptoms.map(s=>K.symptoms[s.id].name.toLowerCase()))].join(' and ')+'.';
 const question=next(state,ctx);ctx.pending=question;state.conversation=ctx;
 const sources=flags.filter(f=>!priorFlagIds.has(f.id)).map(f=>f.source).slice(0,1);
 ctx.normalShown=ctx.normalShown||[];
 const ids=[...new Set(parsed.symptoms.map(s=>s.id))];
 let pe=null;
 if(PE){try{pe=PE.respond(ids,text,state,{shown:ctx.normalShown});}catch(e){pe=null;}}
 if(pe&&pe.text){
  reply+=' '+pe.text;pe.ids.forEach(id=>{if(!ctx.normalShown.includes(id))ctx.normalShown.push(id);});
  pe.anchors.slice(0,2).forEach(a=>{if(!sources.some(x=>x.url==='evidence.html#'+a))sources.push({title:'Where these numbers come from',url:'evidence.html#'+a});});
 }else{
  const fresh=ids.filter(id=>NORMAL[id]&&!ctx.normalShown.includes(id)).slice(0,2);
  if(fresh.length){reply+=' Is this normal? '+fresh.map(id=>NORMAL[id].text).join(' ');fresh.forEach(id=>{ctx.normalShown.push(id);if(!sources.some(x=>x.url==='evidence.html#'+NORMAL[id].anchor))sources.push({title:'Where these numbers come from',url:'evidence.html#'+NORMAL[id].anchor});});}
 }
 return {state,reply,question,updates:updateLabels(parsed),sources,answered};
}
root.BetweenwellConversation={turn,next,context,clinicalChoices};if(typeof module!=='undefined'&&module.exports)module.exports=root.BetweenwellConversation;
})(typeof globalThis!=='undefined'?globalThis:this);
