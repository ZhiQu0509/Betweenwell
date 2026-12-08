(function(root){
'use strict';
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const old=root.BetweenwellCore||(typeof require==='function'?require('./core.js'):null);
const R=root.BetweenwellRecordLanguage||(typeof require==='function'?require('./record-language.js'):null);
const T=root.BetweenwellTreatmentContext||(typeof require==='function'?require('./treatment-context.js'):null);
const P=root.BetweenwellProAssessment||(typeof require==='function'?require('./pro-assessment.js'):null);
const BM=root.BetweenwellBodyMap||(typeof require==='function'?require('./body-map.js'):null);
const numberWords={zero:0,one:1,once:1,two:2,twice:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,零:0,一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
const numeric=x=>/^an?$/i.test(String(x).trim())?1:/^half an?$/i.test(String(x).trim())?0.5:Object.hasOwn(numberWords,String(x).toLowerCase())?numberWords[String(x).toLowerCase()]:Number(String(x).replace(/,/g,''));
const normalized=x=>String(x||'').replace(/[’‘]/g,"'").toLowerCase();
// Normalize a small list of clear spelling variants for recognition only.
// The patient's original wording is always retained unchanged.
const symptomText=x=>normalized(x).replace(/\b(?:diarria|diarrea|diarhea|diarreah|diarhhea|diahrea|diarhrea|diareha)\b/g,'diarrhea').replace(/\b(?:nausia|nausous|nausious|nauseaus)\b/g,'nauseous').replace(/\b(?:headake|headach|headace|hedache)\b/g,'headache');
const clone=x=>JSON.parse(JSON.stringify(x));
function affirmed(text,re){
 const s=normalized(text);
 return [...s.matchAll(new RegExp(re.source,'gi'))].some(m=>{
  const before=s.slice(Math.max(0,m.index-75),m.index).split(/[.!?;。！？；]|\bbut\b|但是|不过/).pop();
  return !/\b(?:no|not|never|without|haven't|didn't|don't|wasn't|isn't|denies)\b(?:\s+[a-z']+){0,4}\s*$/.test(before)&&!/(?:没有|没|不|无)[^，,。；！？]{0,4}$/.test(before);
 });
}
const patterns=K.symptomPatterns;
function timeOfDay(text){const t=normalized(text);
 const m=/morning|breakfast|早上|上午|早晨|今早/.test(t),a=/afternoon|午后|下午/.test(t),e=/evening|dinner|今晚|傍晚|晚上/.test(t);
 if(m&&e&&!a)return 'Morning and evening';if(m&&a&&!e)return 'Morning and afternoon';if(a&&e&&!m)return 'Afternoon and evening';
 return m?'Morning':a?'Afternoon':e?'Evening':/overnight|last night|during the night|半夜|昨晚|夜里/.test(t)?'Overnight':/off and on|on and off|comes and goes|intermittent/.test(t)?'Off and on through the day':/all day|throughout the day|一整天|全天/.test(t)?'All day':'';}
const TIME_ONLY=/^\s*(?:it was |this was |that was |actually |时间是|是)?(?:in the |during the |both )?(?:morning|afternoon|evening|overnight|all day(?:, constant)?|off and on(?: through the day| all day)?|on and off|constantly|early morning|早上|上午|下午|晚上)(?:\s*(?:and|&|,|和)\s*(?:in the )?(?:morning|afternoon|evening|overnight|all day|off and on(?: through the day)?|早上|上午|下午|晚上))*\s*[.!。！]?\s*$/i;
function dayHint(text){const t=normalized(text);return /yesterday|last night|昨天|昨晚/.test(t)?'Yesterday':/today|今天|今早|今晚/.test(t)?'Today':'';}
function severity(text){
 const s=normalized(text);const found=[];
 for(const [value,re] of [['Very severe',/very severe|extremely severe|非常严重|极其严重/],['Severe',/(?<!very )(?<!extremely )\bsevere\b|(?<!非常)(?<!极其)严重/],['Moderate',/\bmoderate(?:ly)?\b|中度|中等程度/],['Mild',/\bmild(?:ly)?\b|轻微|轻度/]])if(affirmed(s,re))found.push(value);
 const rating=s.match(/(?:severity|rated? (?:it|the \w+)|严重程度|评分)[^.!?。]{0,18}([1-5])\s*(?:\/\s*5|out of five|out of 5|分)/);
 return rating?K.severity[Number(rating[1])-1].value:found.length===1?found[0]:'';
}
function frequency(text){const t=normalized(text);return /^(?:never|从不|没有)[.!。！]?$/i.test(t.trim())?'Never':affirmed(t,/almost constantly|nearly constant|all the time|all day|throughout the day|一直|持续不断|一整天|整天/)?'Almost constantly':affirmed(t,/\boften\b|\bfrequently\b|经常|频繁/)?'Frequently':affirmed(t,/\bsometimes\b|\boccasionally\b|off and on|on and off|comes and goes|intermittent|有时|偶尔/)?'Occasionally':affirmed(t,/\brarely\b|很少/)?'Rarely':'';}
function impact(text){const t=normalized(text);return /no change|did not affect|didn't affect|没有影响|没影响/.test(t)?'No change':/couldn't do it|could not do it|couldn't get dressed|做不了|无法完成/.test(t)?'Could not do it':/needed help|need help|帮忙|别人帮/.test(t)?'Needed help':/more breaks|extra breaks|休息更多|多休息/.test(t)?'Needed more breaks':/harder.*managed|difficult.*managed|费劲.*自己/.test(t)?'Harder, but I managed':'';}
function episodeCount(text,id){
 const t=symptomText(text);if(!['vomiting','diarrhea'].includes(id))return '';
 const subject=id==='vomiting'?'(?:vomit\\w*|threw up|throwing up|呕吐|吐了?|吐过)':'(?:diarrh\\w*|loose stools?|watery stools?|腹泻|拉肚子|稀便)';
 const word='(\\d+|zero|once|twice|one|two|three|four|five|six|seven|eight|nine|ten|[零一二两三四五六七八九十])';
 const after=t.match(new RegExp(subject+'(?:[^.!?。,，;；]{0,20}?)'+word+'\\s*(?:times?|episodes?|次|回|stools?)','i'))||t.match(new RegExp(subject+'(?:[^.!?。,，;；]{0,16}?)\\b(once|twice)\\b','i'));
 const before=t.match(new RegExp(word+'\\s*(?:episodes? of |次|回|loose |watery )'+subject,'i'));
 const m=after||before;return m&&Number.isFinite(numeric(m[1]))?String(numeric(m[1])):'';
}
function baselineCount(text,answer=false){
 const t=normalized(text),number='(\\d+|once|twice|one|two|three|four|five|six|seven|eight|nine|ten|zero|[零一二两三四五六七八九十])';
 const m=t.match(new RegExp('(?:usually|normally|before treatment|usual pattern|平时|治疗前|通常)[^.!?。]{0,45}?\\b'+number+'\\b','i'))||(answer?t.match(new RegExp('^(?:about |around |i (?:went|had|usually have) )?'+number+'(?=\\s|[,.!，。！]|$)','i')):null);
 if(!m)return '';const n=numeric(m[1]);return Number.isInteger(n)&&n>=0&&n<=999?String(n):'';
}
function blankSymptom(id){return {id,reported:false,count:'',frequency:'Not recorded',time:'Time not recorded',day:'Today',severity:'',interference:'Not recorded',interferenceStandard:'',baselineCount:'',presence:'',amount:'',notes:''};}
function localToday(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
function initialState(date='2026-11-25'){
 return {version:4,profile:T.normalizeProfile({name:'Alex Morgan',cancer:'Breast cancer',treatment:'paclitaxel',lastTreatment:'2026-11-23',clinicPhone:''}),date,
  draft:{symptoms:[],meals:[],medications:[],fluids:[],rest:[],notes:[],barriers:[],reporter:{role:'patient',name:'',relationship:''},temperature:null,originals:[]},records:[],plan:{...old.PLANS.chemo},questions:[],messages:[],pendingTranscript:null,savedDraftId:null};
}
function parse(text,profile={}){
 const result={symptoms:[],meals:[],medications:[],fluids:[],rest:[],notes:[],barriers:[],unresolved:[],temperature:null,original:String(text),day:dayHint(text)||'Today'};
 const raw=String(text||'').trim(),t=normalized(raw);
 const sentenceParts=raw.split(/(?<=[!?。！？])\s*|(?<=\.)(?!\d)\s*|[;；\n]+/).filter(Boolean);
 let contextTime='';
 for(const sentence of sentenceParts){
  if(TIME_ONLY.test(sentence)&&result.symptoms.length){const last=result.symptoms[result.symptoms.length-1];if(last.time==='Time not recorded')last.time=timeOfDay(sentence);continue;}
  const sentenceTime=timeOfDay(sentence)||contextTime;if(timeOfDay(sentence))contextTime=sentenceTime;
  const scoped=R.clauses(sentence,{timeOfDay,affirmed,normalize:symptomText,fallbackTime:sentenceTime});
  scoped.forEach((sc,i)=>{const nx=scoped[i+1];if(sc.ids.length&&nx&&!nx.ids.length&&TIME_ONLY.test(nx.text)&&timeOfDay(sc.text)){sc.time=timeOfDay(sc.text+' and '+nx.text)||sc.time;}});
  const clauses=scoped.map(x=>x.text);
  for(const scope of scoped){const clause=scope.text;let ids=scope.ids;if(ids.includes('pain')&&(ids.includes('skin')||scoped.some(s=>s.ids.includes('skin')))&&!/\b(?:pain\w*|hurt\w*|ach\w+)\b/i.test(clause))ids=ids.filter(x=>x!=='pain');
   for(const id of ids){
    const part={...blankSymptom(id),reported:true,recallPeriod:'reported-day',assessmentVersion:'betweenwell-daily-v2',time:scope.time||'Time not recorded',day:dayHint(clause)||dayHint(sentence)||result.day};
    part.count=episodeCount(clause,id);if(part.count===''&&clauses.length===1)part.count=episodeCount(sentence,id);
    part.frequency=frequency(clause)||'Not recorded';
    if(P.supports(id,'presence',profile))part.presence='Yes';
    if(ids.length===1)part.severity=severity(clause);
    part.interference=impact(clause)||'Not recorded';
    const intensity=clause.match(/\b(?:very strong|really bad|strong|intense|terrible|unbearable)\b|剧烈|特别厉害|很厉害/i);
    if(!part.severity&&intensity)part.intensityText=intensity[0];
    if(part.count==='0')part.frequency='Never';
    if(BM&&BM.eligible(id,K.symptoms)){
     const typed=BM.parse(clause),found=typed.regions.length||typed.unsided.length;
     const loc=BM.forSymptom(id,found||clauses.length!==1?clause:sentence);
     if(loc.regions.length){part.sites=loc.regions;part.siteSource=loc.inferred?'inferred':'words';}
     if(loc.unsided.length)part.siteUnsided=loc.unsided;
    }
    result.symptoms.push(part);
   }
   if(R.unresolved(scope))result.unresolved.push({text:clause.trim(),time:scope.time||'Time not recorded'});
  }
  for(const action of clauses){
  const meal=/\b(?:ate|eaten|breakfast|lunch|dinner|meal|snack)\b|早餐|午餐|晚餐|早饭|午饭|晚饭|吃饭|吃了/.test(normalized(action));
  if(meal&&!/吃了.{0,8}药|\bate\b.{0,20}\b(?:tablet|pill|medicine|medication)\b/i.test(action))result.meals.push({name:/breakfast|早餐|早饭/i.test(action)?'Breakfast':/lunch|午餐|午饭/i.test(action)?'Lunch':/dinner|晚餐|晚饭/i.test(action)?'Dinner':'Meal',time:timeOfDay(action)||sentenceTime||'Time not recorded',note:action.trim()});
  }
  result.medications.push(...R.medicines(sentence,scoped,timeOfDay));
  const water=sentence.match(/(?:drank|drink|had)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|an?|half an?)\s*(cups?|glasses?|bottles?|mugs?|ml|mL|litres?|liters?|L|oz|ounces?)\s*(?:of )?(?:water|fluids?|tea|juice|broth|coffee|milk|soda)/i)||sentence.match(/(?:drank|drink|had)\b[^.]{0,24}?(\d+(?:\.\d+)?)\s*(ml|mL|litres?|liters?|L|oz|ounces?)\b/i)||sentence.match(/喝(?:了)?\s*(\d+(?:\.\d+)?|[一二两三四五六七八])\s*(杯|瓶|毫升|升)\s*(?:水|茶)/);
  if(water&&affirmed(sentence,/drank|drink|喝/))result.fluids.push({amount:String(numeric(water[1])),unit:water[2],time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim()});
  else if(affirmed(sentence,/drank water|had water|drinking water|喝了水|喝水了/))result.fluids.push({amount:'',unit:'Not measured',time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim()});
  const hours=sentence.match(/(?:slept|sleep|nap(?:ped)?)\s+(?:for )?(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine)\s*(hours?|minutes?)/i)||sentence.match(/睡(?:了)?\s*(\d+(?:\.\d+)?|[一二两三四五六七八九])\s*(?:个)?(小时|分钟)/);
  if(hours&&affirmed(sentence,/slept|sleep|napped|nap|睡/))result.rest.push({name:/nap|午睡|小睡/i.test(sentence)?'Nap':'Sleep',duration:numeric(hours[1])+' '+hours[2],time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim()});
  else if(affirmed(sentence,/\bnap\b|\brested\b|after resting|took a rest|slept|睡了一觉|休息了|小睡|午睡/))result.rest.push({name:/nap|午睡|小睡/i.test(sentence)?'Nap':'Rest',duration:'Not measured',time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim()});
  if(/felt|feel|better|worse|improv|help|好|舒服|难受|加重|缓解/i.test(sentence)&&(/after|since|then|后来|之后|以后|睡|休息|喝|药/.test(sentence)||(result.rest.length&&!/before|之前/i.test(sentence)))){
   const response=/didn't help|did not help|did(?:n't| not) feel (?:any )?better|not better|no improvement|没有好转|没好|没有缓解/i.test(sentence)?'No improvement reported':affirmed(sentence,/better|improved|relieved|好点|好一点|好多|好很多|好些|舒服些|缓解/)?'Felt better afterward':affirmed(sentence,/worse|加重|更糟/)?'Felt worse afterward':'Patient observation';
   result.notes.push({kind:response,text:sentence.trim()});
  }
 }
 const temp=t.match(/(?:temperature|temp|体温)\s*(?:was|is|of|:|是|为)?\s*(\d+(?:\.\d+)?)\s*(°?\s*[cf]|摄氏度|华氏度|度)?/);
 if(temp)result.temperature={value:temp[1],unit:temp[2]?(/华氏|f/i.test(temp[2])?'F':'C'):'Unit not recorded'};
 if(result.symptoms.some(s=>s.id==='handFoot')&&!/\b(?:pain\w*|hurt\w*|ach\w*)\b/i.test(raw.replace(/\bsore\b/gi,''))){result.symptoms=result.symptoms.filter(s=>s.id!=='pain');}
 for(const s of result.symptoms)if(s.id==='diarrhea')s.baselineCount=baselineCount(raw);
 if(result.symptoms.length===1){const s=result.symptoms[0];if(!s.severity)s.severity=severity(raw);if(s.interference==='Not recorded')s.interference=impact(raw)||'Not recorded';}
 result.barriers=T.parseBarriers(raw,result.medications);
 for(const item of result.unresolved)result.notes.push({kind:'Symptom description to clarify',text:item.text});
 if(!result.notes.some(n=>n.text===raw)&&!result.symptoms.length&&!result.meals.length&&!result.medications.length&&!result.fluids.length&&!result.rest.length&&!temp)result.notes.push({kind:'My words',text:raw});
 return result;
}
function apply(state,text,options={}){
 const next=clone(state),p=parse(text,state.profile);next.profile=T.normalizeProfile(next.profile);const d=next.draft;d.barriers=d.barriers||[];d.reporter=d.reporter||clone(next.profile.reporter);
 const correction=normalized(text).match(/^(?:actually[, ]*|it was |make that |其实(?:是)?|应该是)\s*(\d+|one|two|three|four|five|six|once|twice|[一二两三四五六])\s*(?:times?|次)/);
 if(correction){const recent=[...d.symptoms].reverse().find(s=>s.id==='vomiting'||s.id==='diarrhea');if(recent)recent.count=String(numeric(correction[1]));}
 for(const incoming of p.symptoms){
  let existing=Number.isInteger(options.targetIndex)&&d.symptoms[options.targetIndex]?.id===incoming.id?d.symptoms[options.targetIndex]:d.symptoms.find(s=>s.id===incoming.id&&s.day===incoming.day&&(s.time===incoming.time||s.time==='Time not recorded'||incoming.time==='Time not recorded'));
  if(options.freshReports&&existing&&K.symptoms[incoming.id]?.countUnit&&((incoming.count===''&&existing.count!=='')||(incoming.time==='Time not recorded'&&existing.time!=='Time not recorded')))existing=null;
  if(existing){
   for(const [k,v] of Object.entries(incoming)){if(k==='sites'||k==='siteSource'||k==='siteUnsided')continue;if(v!==''&&v!=='Not recorded'&&v!=='Time not recorded')existing[k]=v;}
   if(incoming.sites?.length&&!(incoming.siteSource==='inferred'&&existing.sites?.length)){existing.sites=incoming.sites;existing.siteSource=incoming.siteSource;if(incoming.siteUnsided?.length)existing.siteUnsided=incoming.siteUnsided;else delete existing.siteUnsided;}
   else if(incoming.siteUnsided?.length&&!existing.sites?.length)existing.siteUnsided=incoming.siteUnsided;
  }
  else d.symptoms.push({...incoming});
 }
 // A standalone severity or time correction refers to the most recent symptom.
 if(!p.symptoms.length&&d.symptoms.length){const latest=d.symptoms[d.symptoms.length-1];if(severity(text))latest.severity=severity(text);if(TIME_ONLY.test(String(text).trim()))latest.time=timeOfDay(text)||latest.time;}
 for(const field of ['meals','medications','fluids','rest','notes'])for(const item of p[field])if(!d[field].some(x=>JSON.stringify(x)===JSON.stringify(item)))d[field].push(item);
 for(const barrier of p.barriers)if(!d.barriers.some(b=>b.id===barrier.id))d.barriers.push({...barrier});
 if(p.temperature)d.temperature=p.temperature;
 if(!d.originals.includes(String(text)))d.originals.push(String(text));
 next.savedDraftId=null;return {state:next,parsed:p};
}
function restoreForgottenDifficulties(previous){
 if(previous.draft.barrierRecoveryVersion===1)return previous;
 const state=clone(previous),d=state.draft;d.barriers=d.barriers||[];let changed=false;
 const words=[...new Set([...(d.originals||[]),...(d.medications||[]).map(m=>m.note).filter(Boolean)])];
 for(const text of words)for(const b of parse(text,state.profile).barriers.filter(x=>x.category==='forgot'))if(!d.barriers.some(x=>x.id===b.id||x.description===b.description)){d.barriers.push(b);changed=true;}
 d.barrierRecoveryVersion=1;if(changed)state.dirty=true;return state;
}
function alerts(state){
 const out=[],d=state.draft,t=K.treatments[state.profile.treatment]||K.treatments.unspecified;
 const text=d.originals.join('\n')+'\n'+d.notes.map(n=>n.text).join('\n');
 const add=(id,level,title,detail,source)=>{if(!out.some(a=>a.id===id))out.push({id,level,title,detail,source:K.source(source)});};
 if(d.temperature){const v=Number(d.temperature.value),u=d.temperature.unit;const hot=u==='C'?v>=38:u==='F'?v>=100.4:false;
  if(hot&&/chemotherapy/i.test(t.type))add('fever','urgent','Contact your care team now','You recorded '+v+'°'+u+'. CDC advises calling your doctor right away for a fever of 100.4°F (38°C) or higher during chemotherapy. Follow your clinic’s urgent-contact instructions.','fever');
 }
 if(affirmed(text,/can't keep (?:any )?(?:water|fluids?|liquids?) down|cannot keep (?:water|fluids?|liquids?) down|unable to keep (?:water|fluids?|liquids?) down|cannot drink|can't drink|喝不下水|喝水就吐|水也留不住/))add('fluids','urgent','Contact your care team now','Trouble drinking or keeping liquids down can require medical attention. Use the contact instructions your team gave you rather than waiting for the next visit.','fluids');
 if(affirmed(text,/severe difficulty breathing|can't breathe|cannot breathe|gasping|喘不过气|严重呼吸困难/))add('breathing','emergency','Get emergency help now','Severe breathing difficulty can be an emergency. Call your local emergency number or seek emergency care.','breathing');
 if(affirmed(text,/bleeding (?:that )?(?:won't|will not|doesn't|does not) stop|出血不止|new confusion|suddenly confused|突然意识混乱/))add('emergency','emergency','Get emergency help now','Bleeding that will not stop or new confusion can need emergency care. Call your local emergency number.','bleeding');
 if(affirmed(text,/vomit(?:ed|ing)? blood|blood in (?:my )?(?:vomit|stool)|bloody stool|吐血|便血/))add('blood','urgent','Contact your care team now','Blood in vomit or stool should be reported right away. Follow your team’s urgent-contact instructions.','bleeding');
 if(state.profile.treatment==='capecitabine'&&d.symptoms.some(s=>s.reported&&s.id==='handFoot'))add('hand-foot','contact','Tell your oncology team promptly','Pain, redness, swelling, blistering, or peeling of the palms or soles is important to report while taking capecitabine. Follow your prescription’s own instructions.','capecitabine');
 if(['paclitaxel','tc'].includes(state.profile.treatment)&&d.symptoms.some(s=>s.reported&&s.id==='numbness'))add('nerves','contact','Tell your team about nerve changes','Report new or worsening numbness, tingling, or weakness, including changes in walking or usual hand tasks.','neuropathy');
 if(state.profile.treatment==='trastuzumab'&&d.symptoms.some(s=>s.reported&&s.id==='breathlessness'))add('heart-lung','urgent','Contact your care team now','Breathing changes need prompt assessment during trastuzumab treatment. Follow your team’s contact instructions. Severe breathing difficulty needs emergency help.','trastuzumab');
 if(d.symptoms.some(s=>s.id==='mouth'&&s.reported&&(s.interference==='Could not do it'||s.severity==='Very severe')))add('mouth','contact','Tell your team about mouth soreness','Mouth pain that makes eating, drinking, or sleeping difficult should be reported to your doctor or nurse.','mouth');
 return out.sort((a,b)=>({emergency:0,urgent:1,contact:2}[a.level]-{emergency:0,urgent:1,contact:2}[b.level]));
}
function nextQuestion(state,skipped=[],preferred=[]){
 const d=state.draft;
 const order=[...new Set([...preferred,...d.symptoms.map((_,i)=>i)])];
 for(const entryIndex of order){const s=d.symptoms[entryIndex];if(!s?.reported||s.frequency==='Never'||s.severity==='None')continue;
  if(K.symptoms[s.id]?.countUnit&&s.count===''&&!skipped.includes(s.id+':count'))return {id:s.id+':count',symptom:s.id,entryIndex,key:'count',text:'How many '+(s.id==='vomiting'?'times did you vomit':'loose stools did you have')+'?'};
  if(s.time==='Time not recorded'&&!skipped.includes(s.id+':time'))return {id:s.id+':time',symptom:s.id,entryIndex,key:'time',text:'Was the '+K.symptoms[s.id].name.toLowerCase()+' in the morning, afternoon, evening, or overnight?'};
 }
 for(const entryIndex of order){const s=d.symptoms[entryIndex];if(s?.reported&&s.id==='diarrhea'&&s.frequency!=='Never'&&s.count!=='0'&&(s.baselineCount===undefined||s.baselineCount==='')&&!skipped.includes(s.id+':baselineCount')){const prompt=P.get(s.id,state.profile).clinicalPrompts.find(x=>x.kind==='count');return {id:s.id+':baselineCount',symptom:s.id,entryIndex,key:'baselineCount',text:prompt?.text||'Before treatment, about how many bowel movements did you usually have in a day?'};}}
 return null;
}
function answerFollowUp(state,q,text){
 let targetIndex=Number.isInteger(q.entryIndex)&&state.draft.symptoms[q.entryIndex]?.id===q.symptom?q.entryIndex:state.draft.symptoms.findIndex(s=>s.id===q.symptom&&s.reported&&(q.key==='count'?s.count==='':q.key==='baselineCount'?s.baselineCount===undefined||s.baselineCount==='':s.time==='Time not recorded'));
 if(targetIndex<0)targetIndex=state.draft.symptoms.findIndex(s=>s.id===q.symptom&&s.reported);
 const applied=apply(state,text,{targetIndex});const next=applied.state;
 const target=next.draft.symptoms[targetIndex];if(!target)return {...applied,understood:false};
 const related=!applied.parsed.symptoms.length||applied.parsed.symptoms.some(s=>s.id===q.symptom);
 let value='';if(related&&q.key==='count'){const m=normalized(text).match(/^(?:about |around |i went |i had |it happened |大概)?(\d+|once|twice|one|two|three|four|five|six|seven|eight|nine|ten|[零一二两三四五六七八九十])(?:\s*(?:times?|episodes?|loose stools?|次|回))?(?=\s*(?:[,.!，。！]|$|this |in the |last |at |earlier |today|yesterday|morning|afternoon|evening|overnight|早上|上午|下午|晚上))/);if(m){value=String(numeric(m[1]));const timing=timeOfDay(text);if(timing)target.time=timing;}}
 if(related&&q.key==='time'){value=timeOfDay(text);const f=frequency(text);if(value&&f&&(!target.frequency||target.frequency==='Not recorded'))target.frequency=f;}
 if(related&&q.key==='baselineCount'&&!applied.parsed.medications.length)value=baselineCount(text,true);
 if(value){target[q.key]=value;if(q.key==='baselineCount')for(const s of next.draft.symptoms)if(s.id==='diarrhea'&&(s.baselineCount===undefined||s.baselineCount===''))s.baselineCount=value;const day=dayHint(text);if(day)target.day=day;next.draft.notes=next.draft.notes.filter(n=>n.kind!=='My words'||n.text!==String(text));applied.parsed.notes=applied.parsed.notes.filter(n=>n.kind!=='My words'||n.text!==String(text));}
 if(!applied.parsed.symptoms.length)for(let i=0;i<state.draft.symptoms.length;i++)if(i!==targetIndex){next.draft.symptoms[i].count=state.draft.symptoms[i].count;next.draft.symptoms[i].time=state.draft.symptoms[i].time;}
 const understood=!!value||applied.parsed.symptoms.some(s=>s.id===q.symptom&&s[q.key]!==''&&s[q.key]!=='Time not recorded');
 if(understood){const record={...target};const present=applied.parsed.symptoms.findIndex(s=>s.id===q.symptom);if(present<0)applied.parsed.symptoms.push(record);else applied.parsed.symptoms[present]=record;}
 return {...applied,state:next,understood};
}
function daysSince(profile,date){if(!profile.lastTreatment)return null;const n=Math.round((new Date(date+'T12:00:00Z')-new Date(profile.lastTreatment+'T12:00:00Z'))/86400000);return Number.isFinite(n)&&n>=0?n:null;}
function switchDate(previous,date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date===previous.date)return clone(previous);
 const state=clone(previous),key=previous.date+'|'+previous.profile.treatment;
 state.dayDrafts={...(state.dayDrafts||{}),[key]:{draft:clone(previous.draft),profile:clone(previous.profile),savedDraftId:previous.savedDraftId,dirty:!!previous.dirty,conversation:previous.conversation||null}};
 const draft=state.dayDrafts[date+'|'+state.profile.treatment];
 const record=state.records.filter(r=>r.date===date&&r.profile?.treatment===state.profile.treatment).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))[0];
 state.date=date;state.draft=clone(draft?.draft||record?.draft||initialState(date).draft);
 state.savedDraftId=draft?.savedDraftId||record?.id||null;state.dirty=draft?draft.dirty:false;
 state.conversation=draft?.conversation||null;state.lastRecordUpdate=null;
 if(draft?.profile)state.profile=clone(draft.profile);else if(record)state.profile=clone(record.profile);
 if((!draft&&!record)||!state.draft.reporter)state.draft.reporter=clone(T.normalizeProfile(state.profile).reporter);
 return state;
}
function summarizeCare(text){
 const glossary=s=>old.plain(s).replace(/\bantiemetics?\b/gi,'anti-nausea medicine').replace(/\bneutropenia\b/gi,'a low number of infection-fighting white blood cells').replace(/\bmucositis\b/gi,'soreness or inflammation in the mouth').replace(/\bperipheral neuropathy\b/gi,'nerve changes, such as numbness or tingling').replace(/\banti-nausea\s*\(antiemetic\)\s*/gi,'anti-nausea ');
 const lines=String(text||'').split(/\n+|(?<=[.!?])(?!\d)\s+/).map(s=>s.replace(/^[-•]\s*|^\[Page \d+\]\s*/g,'').trim()).filter(s=>s.length>25&&!/:$/.test(s)&&(/[.!?]/.test(s)||/\b(?:if|take|call|contact|keep|drink|eat|tell|may|can|should|use|avoid|check|record|follow)\b/i.test(s))&&!/\b(?:children|child|pediatric|paediatric)\b|questions? to ask|what .*should i|learn more|related resources|on this page|credit:|NIH Websites|Executive Order|Super Intelligence|\?$/i.test(s));
 const groups=[{title:'When to contact your team',items:[]},{title:'Medicines',items:[]},{title:'Eating, drinking and daily care',items:[]},{title:'What to keep track of',items:[]},{title:'Key points',items:[]}];
 for(const line of lines){
  let index=4;
  if(/\b(?:call|contact|tell|notify|report to)\b.{0,60}\b(?:doctor|nurse|team|clinic|provider)\b|seek (?:medical|emergency)|\bcall\b.{0,35}\b(?:if|when)\b/i.test(line))index=0;
  else if(/\b(?:record|keep (?:a )?(?:note|diary)|track|write down|make a (?:short )?note)\b/i.test(line))index=3;
  else if(/\b(?:medicines?|medications?|prescription|anti-?nausea|dose|tablet|antiemetic)\b/i.test(line)&&/^(?:take|follow|use|keep|check|ask|your doctor|your team|you (?:may|should|can))\b|prescri.{0,30}(?:before|prevent|take)|doctor.{0,40}suggest/i.test(line))index=1;
  else if(/\b(?:eat|drink|sip|meal|food|water|fluid|mouth|rest|sleep|wash|rinse)\b/i.test(line)&&/^(?:try|eat|sip|drink|avoid|choose|rest|ask|keep|use|take|rinse|wash|you (?:can|may|should)|if (?:you|your))\b|to help|it (?:may|can) help|small|soft|frequent/i.test(line))index=2;
  if(groups[index].items.length<3&&!groups.some(g=>g.items.includes(glossary(line))))groups[index].items.push(glossary(line));
 }
 return groups.filter(g=>g.items.length);
}
function exportText(state){
 const treatment=K.treatments[state.profile.treatment]||K.treatments.unspecified;
 const lines=['BETWEENWELL · PATIENT RECORD',state.profile.name+' · '+state.profile.cancer,treatment.name,'Date: '+state.date,'Last treatment: '+(state.profile.lastTreatment||'Not recorded'),''];
 const records=state.records.length?state.records:[{date:state.date,draft:state.draft}];
 for(const record of records){const d=record.draft,profile=record.profile||state.profile,context=T.describe(profile,record.date);lines.push('DATE '+record.date,context.title,...context.lines,'Reported by: '+T.reporterLabel(d.reporter||profile.reporter));
  for(const b of d.barriers||[])lines.push('Home-care difficulty: '+[b.task,b.category,b.medicineName,b.description,b.detail,b.status].filter(Boolean).join(' · '));
  for(const s of d.symptoms.filter(x=>x.reported)){lines.push(K.symptoms[s.id]?.name||s.id);for(const [label,key] of [['Frequency / count','count'],['Frequency','frequency'],['Time','time'],['Day described','day'],['Patient-rated severity','severity'],['Patient’s intensity wording','intensityText'],['Daily interference response','interferenceStandard'],['Daily-life context','interference'],['Usual bowel movements per day before treatment','baselineCount'],['Presence','presence'],['Amount','amount'],['Notes','notes']])if(s[key]!==''&&s[key]&&s[key]!=='Not recorded')lines.push(label+': '+s[key]);if(BM&&s.sites?.length)lines.push('Where it was felt (body map, patient’s own left and right): '+BM.describe(s.sites));if(BM&&s.marks?.length)lines.push('Exact spots marked on the body map: '+BM.describeMarks(s.marks));for(const [key,value] of Object.entries(s.clinicalDetails||{}))lines.push('Clinical context — '+(((typeof P!=='undefined'&&P.get?P.get(s.id,state.profile).clinicalPrompts:[]).find(q=>q.key===key)||{}).text||key).replace(/\s*Think about what you normally do.*$/,'')+': '+value);}
  for(const [label,key] of [['Meals','meals'],['Medicines','medications'],['Fluids','fluids'],['Sleep and rest','rest'],['Notes and changes','notes']])for(const item of d[key]||[])lines.push(label+': '+[item.name,item.dose,item.amount?item.amount+' '+item.unit:'',item.duration,item.status,item.time,item.kind,item.note||item.text].filter(Boolean).join(' · '));
  if(d.temperature)lines.push('Temperature: '+d.temperature.value+' '+d.temperature.unit);
  lines.push('Patient’s original words:',...(d.originals||[]),'');
 }
 if(state.questions.length)lines.push('QUESTIONS FOR MY TEAM',...state.questions.map(q=>'- '+q));
 lines.push('This record has not been sent to or reviewed by a clinic.');return lines.join('\n');
}
const api={restoreForgottenDifficulties,initialState,localToday,blankSymptom,parse,apply,alerts,nextQuestion,answerFollowUp,timeOfDay,dayHint,severity,frequency,affirmed,daysSince,switchDate,summarizeCare,exportText,numeric,baselineCount};
root.BetweenwellWorkspaceCore=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
