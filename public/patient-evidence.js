(function(root){
'use strict';
// "Patients like you": numbers shown only for the patient's own breast-cancer treatment.
// A number appears only where a published source gives one for that treatment. Otherwise the
// text says the effect is common and does not invent a count.
const CHEMO_N={ // people on chemotherapy for breast cancer (see evidence.html)
 nausea:'About 4 to 6 in 10',vomiting:'About 1 to 4 in 10',fatigue:'About 8 in 10'};
const U={ // source links per topic
 chemoGeneral:'evidence.html#nausea', fatigue:'evidence.html#fatigue', neuropathy:'evidence.html#neuropathy', fever:'evidence.html#fever',
 cape:'evidence.html#capecitabine', tdm1:'evidence.html#tdm1', rt:'evidence.html#radiotherapy', pembro:'evidence.html#immunotherapy', skin:'evidence.html#skin', regimen:'evidence.html#regimens'
};
// Regimen families. "usual" = symptoms this treatment commonly causes. "n" = sourced counts for this treatment only.
const FAMILIES={
 ac:{name:'AC (doxorubicin + cyclophosphamide)',usual:['nausea','vomiting','fatigue','mouth','constipation','diarrhea'],extra:['Doxorubicin can affect the heart. New breathlessness, swollen ankles, or a racing heartbeat: tell your care team.']},
 act:{name:'AC then a taxane',usual:['nausea','vomiting','fatigue','mouth','constipation','diarrhea','numbness','pain'],taxane:true},
 tac:{name:'TAC',usual:['nausea','vomiting','fatigue','mouth','constipation','diarrhea','numbness','pain'],taxane:true},
 ec:{name:'EC (epirubicin + cyclophosphamide)',usual:['nausea','vomiting','fatigue','mouth','constipation','diarrhea']},
 tc:{name:'TC (docetaxel + cyclophosphamide)',usual:['nausea','fatigue','mouth','diarrhea','numbness','pain','vomiting'],taxane:true},
 dc:{name:'docetaxel + carboplatin',usual:['nausea','fatigue','mouth','diarrhea','numbness','pain','vomiting','bleeding'],taxane:true},
 cmf:{name:'CMF',usual:['nausea','vomiting','fatigue','mouth','diarrhea']},
 pc:{name:'paclitaxel + carboplatin',usual:['numbness','fatigue','pain','nausea','vomiting','bleeding','diarrhea'],taxane:true},
 pacl:{name:'paclitaxel',usual:['numbness','fatigue','pain','nausea','diarrhea','skin'],taxane:true},
 cape:{name:'capecitabine',usual:['handFoot','diarrhea','nausea','vomiting','mouth','fatigue','pain','abdominalPain','drySkin','skin','taste','appetite'],
  n:{handFoot:'Up to 6 in 10',diarrhea:'Up to 5 or 6 in 10',nausea:'Up to 4 in 10',vomiting:'Up to 3 in 10',mouth:'About 2 in 10',fatigue:'Up to 4 in 10',abdominalPain:'Up to 3 in 10'},nsrc:U.cape,
  extra:['Diarrhea on capecitabine can turn serious quickly. Call your care team early, and do not wait for it to pass.']},
 tch:{name:'TCH',usual:['diarrhea','fatigue','nausea','vomiting','numbness','mouth','bleeding'],taxane:true,extra:['Trastuzumab can affect the heart. New breathlessness, swollen ankles, or a racing heartbeat: tell your care team.']},
 tchp:{name:'TCHP',usual:['diarrhea','fatigue','nausea','vomiting','numbness','mouth','bleeding'],taxane:true,extra:['Trastuzumab can affect the heart. New breathlessness, swollen ankles, or a racing heartbeat: tell your care team.']},
 thp:{name:'paclitaxel + trastuzumab',usual:['numbness','fatigue','pain','diarrhea','nausea','skin'],taxane:true,extra:['Trastuzumab can affect the heart. New breathlessness, swollen ankles, or a racing heartbeat: tell your care team.']},
 tdm1:{name:'T-DM1',usual:['fatigue','nausea','constipation','pain','bleeding','numbness','diarrhea','headache'],
  n:{headache:'About 3 in 10',fatigue:'About 5 in 10',nausea:'About 4 in 10',constipation:'About 3 in 10',bleeding:'About 3 in 10 have low platelets, which can cause nosebleeds or easy bruising'},nsrc:U.tdm1},
 pembro:{name:'pembrolizumab with chemotherapy',usual:['nausea','vomiting','fatigue','numbness','mouth','diarrhea','skin','bleeding','pain'],immune:true}
};
const REGIMEN_TO_FAMILY={'br-ac':'ac','br-act':'act','br-tac':'tac','br-ec':'ec','br-tc':'tc','br-cmf':'cmf','br-pc':'pc','br-dc':'dc','br-pacl':'pacl','br-cape':'cape','br-tch':'tch','br-tchp':'tchp','br-thp':'thp','br-tdm1':'tdm1','br-pembro':'pembro'};
const TREATMENT_TO_FAMILY={paclitaxel:'pacl',ac:'ac',tc:'tc',capecitabine:'cape'};
const SYMPTOM_WORD={abdominalPain:'stomach pain',drySkin:'dry skin',itching:'itching',taste:'taste changes',appetite:'less appetite',hairLoss:'hair loss',musclePain:'muscle aches',jointPain:'joint aches',bonePain:'bone pain',heartburn:'heartburn',bloating:'bloating',insomnia:'trouble sleeping',anxiety:'worry or anxiety',dizziness:'dizziness',headache:'headaches',cough:'a cough',chestPain:'chest pain',palpitations:'a racing heartbeat',vision:'blurred vision',chills:'chills',swelling:'swelling',backPain:'back pain',nausea:'nausea',vomiting:'vomiting',fatigue:'tiredness',mouth:'mouth sores',constipation:'constipation',diarrhea:'diarrhea',numbness:'numb or tingling hands and feet',pain:'aches and pain',skin:'skin changes',handFoot:'sore, red hands or feet',bleeding:'nosebleeds or easy bruising',breathlessness:'trouble breathing'};
// Red flags found in the patient's own words. These never wait on the regimen.
const FLAGS=[
 {re:/(?:chest (?:pain|pressure|tight)|can'?t breathe|cannot breathe|struggling to breathe|short of breath at rest|gasping)/i,level:'emergency',text:'Chest pain or trouble breathing needs help now. Call 911 (or your local emergency number).'},
 {re:/(?:(?:one|1|left|right)\s+(?:calf|leg)\s+(?:is\s+)?(?:swollen|painful|red|warm)|swollen,? (?:painful |red |warm )?(?:calf|leg)|calf pain)/i,level:'urgent',text:'A swollen, sore or warm leg can be a blood clot. Call your care team now. If you also have chest pain or trouble breathing, call 911.'},
 {re:/(?:black stools?|black poop|blood in (?:my )?(?:stool|poop|vomit|urine|pee)|vomiting blood|coughing (?:up )?blood|bleeding that (?:won'?t|does not) stop)/i,level:'urgent',text:'Blood in vomit, stool, urine, or bleeding that will not stop: call your care team now.'},
 {re:/(?:confus(?:ed|ion)|can'?t think straight|very drowsy|hard to wake|fainted|passed out|seizure)/i,level:'urgent',text:'New confusion, fainting or being hard to wake: call your care team now, or 911 if you cannot reach them.'},
 {re:/(?:can'?t (?:keep|hold) (?:any )?(?:fluids?|water|drinks?|anything) down|not (?:able to )?drink(?:ing)? anything|haven'?t (?:peed|urinated) (?:in|for) (?:\d+|many|over)|very dry mouth and (?:dizzy|faint))/i,level:'urgent',text:'Not keeping fluids down, or hardly passing urine, can lead to dehydration. Call your care team now.'},
 {re:/(?:red,? (?:hot |warm |swollen |painful )+(?:arm|breast|skin|area)|(?:arm|hand) (?:is |has )?(?:suddenly )?swollen|(?:breast|arm) (?:feels )?(?:hot|warm) and (?:red|swollen)|blister(?:s|ing)?|skin (?:is )?peeling off|open (?:wound|sore) (?:on|in) (?:my )?(?:breast|chest|underarm))/i,level:'soon',text:'Hot, red, swollen or blistering skin, or a swollen arm, can be an infection or another problem. Tell your care team today.'},
 {re:/(?:severe headache|worst headache|sudden (?:vision|sight) (?:loss|change)|double vision|can'?t (?:move|feel) (?:my )?(?:arm|leg|face)|face (?:is )?droop|slurred)/i,level:'emergency',text:'A sudden severe headache, vision loss, weakness or slurred speech needs help now. Call 911.'},
 {re:/(?:thoughts? of (?:killing|hurting) myself|want to die|suicid)/i,level:'emergency',text:'I am sorry you are going through this. Please call or text 988 (US) now, or tell someone near you. Your care team can help too.'}
];
// Symptoms that mean "call now" at any time during treatment.
const ALWAYS_CALL={fever:{level:'urgent',text:'A temperature of 100.4°F (38°C) or more during chemotherapy: call your care team right away, even at night.'}};
// Words for things the app files under "other" that are not typical for any breast treatment.
const OTHER_CAUSE=[
 {re:/\b(?:cough|sore throat|runny nose|congest|sneez|flu|cold)\b/i,label:'a cough or cold-type symptom',hint:'This can be an infection. Infections matter more during chemotherapy.'},
 {re:/\b(?:headache|migraine)\b/i,label:'a headache'},
 {re:/\b(?:heart(?:beat)? (?:racing|pound|flutter)|palpitation|ankle swelling|swollen ankles?)\b/i,label:'heart-type symptoms'},
 {re:/\b(?:burning (?:when|while) (?:i )?(?:pee|urinat)|urinary|bladder|frequent urination|pelvic pain)\b/i,label:'urinary symptoms',hint:'This can be an infection.'},
 {re:/\b(?:joint pain|bone pain|back pain|hot flash|night sweat|vaginal|dry eyes|blurry|dizz|lighthead|insomnia|can'?t sleep|anxi|depress|low mood)\b/i,label:'this symptom'},
 {re:/\b(?:stomach pain|belly pain|abdominal pain|heartburn|reflux|indigestion)\b/i,label:'stomach pain'}
];
function setupOf(state,storage){
 if(state&&state.setup&&typeof state.setup==='object')return state.setup;
 try{const s=storage||(root.localStorage||null);return s?JSON.parse(s.getItem('betweenwell-setup')||'null'):null;}catch(e){return null;}
}
function context(state,storage){
 const p=(state&&state.profile)||{},setup=setupOf(state,storage)||{};
 const cancer=setup.cancer||'breast';
 const mods=setup.modalities||[];
 const chemo=mods.length?mods.includes('chemo'):['paclitaxel','ac','tc','capecitabine','trastuzumab'].includes(p.treatment);
 const radio=mods.length?mods.includes('radio'):p.treatment==='radiation';
 let family=chemo?(REGIMEN_TO_FAMILY[setup.regimen]||TREATMENT_TO_FAMILY[p.treatment]||null):null;
 const frac=Number(p.radiotherapy&&p.radiotherapy.totalFractions);
 let schedule=null;if(radio&&frac){schedule=frac<=5?'five':frac<=21?'short':'long';}
 return {breast:cancer==='breast',chemo,radio,family,schedule,regimenKnown:!!family};
}
function sevenOf(n){return n;}
function rtNumbers(schedule){
 // Shaitelman et al., JAMA Oncology 2015: 287 women, whole-breast radiotherapy, doctor-rated during treatment.
 if(schedule==='short')return {skin:'About 4 in 10 have moderate or worse skin redness or soreness',pain:'About 5 to 6 in 10 have breast pain',fatigue:'About 1 in 10 have moderate or worse tiredness',itch:'About 5 in 10 have itching'};
 if(schedule==='long')return {skin:'About 7 in 10 have moderate or worse skin redness or soreness',pain:'About 7 in 10 have breast pain',fatigue:'About 2 in 10 have moderate or worse tiredness',itch:'About 8 in 10 have itching'};
 return {skin:'Almost everyone gets some skin changes, and about 1 in 3 get moderate or worse ones',pain:'Breast soreness is common',fatigue:'Tiredness is common',itch:'Itching is common'};
}
const RT_USUAL=['skin','fatigue','pain'];
const CHEMO_ALL=['taste','appetite','insomnia','anxiety','heartburn','bloating','dizziness'];
const HAIR_LOSS_NOT=['cape','tdm1'];
const TAXANE_ACHES=['musclePain','jointPain','bonePain'];
const SKINISH=['itching','drySkin'];
const SOON={swelling:'Swelling in your arm, hand, leg or breast can be lymphedema, an infection or a clot. Tell your care team today. If one arm or leg is suddenly swollen and painful, call now.',palpitations:'A racing or fluttering heartbeat: tell your care team today. If you also have chest pain, trouble breathing or feel faint, call 911.',vision:'New blurred vision or changes in your sight: tell your care team today. If it is sudden, call 911.'};
function assess(id,ctx,text){
 // returns {level:'usual'|'unusual'|'urgent'|'unknown', text, anchor}
 const t=String(text||'');
 if(id==='chestPain')return {level:'emergency',text:'Chest pain needs help now. Call 911 (or your local emergency number).',anchor:'regimens'};
 if(id==='chills'&&(ctx.chemo||!ctx.regimenKnown))return {level:'urgent',text:'Chills or shaking can be the first sign of infection. Take your temperature and call your care team now, even at night.',anchor:'fever'};
 if(SOON[id])return {level:'soon',text:SOON[id],anchor:'regimens'};
 if(ALWAYS_CALL[id]&&(ctx.chemo||ctx.radio||!ctx.regimenKnown))return {level:ALWAYS_CALL[id].level,text:ALWAYS_CALL[id].text,anchor:'fever'};
 if(id==='other'){
  const hit=OTHER_CAUSE.find(o=>o.re.test(t));
  const why=hit?hit.label:'this';
  return {level:'unusual',text:'I cannot tell if '+why+' is from your treatment. It is not a symptom I can link to it, and it may have another cause. '+(hit&&hit.hint?hit.hint+' ':'')+'Tell your care team about it.',anchor:'regimens'};
 }
 if(!ctx.breast)return null;
 const fam=ctx.family?FAMILIES[ctx.family]:null;
 const w=SYMPTOM_WORD[id]||'this';
 if(ctx.radio&&ctx.chemo&&id==='skin'){const r=rtNumbers(ctx.schedule);return {level:'usual',text:'Patients like you, on breast radiotherapy: '+r.skin.charAt(0).toLowerCase()+r.skin.slice(1)+'.',anchor:'skin',rt:true};}
 if(ctx.radio&&!ctx.chemo){
  if(SKINISH.includes(id)&&ctx.radio){const r=rtNumbers(ctx.schedule);return {level:'usual',text:id==='itching'?'Patients like you, on breast radiotherapy: '+r.itch.charAt(0).toLowerCase()+r.itch.slice(1)+'.':'Dry or peeling skin is common in the treated area during breast radiotherapy.',anchor:'skin',rt:true};}
  if(RT_USUAL.includes(id)){
   const r=rtNumbers(ctx.schedule);
   const line=id==='skin'?r.skin:id==='pain'?r.pain:r.fatigue;
   return {level:'usual',text:'Patients like you, on breast radiotherapy: '+line.charAt(0).toLowerCase()+line.slice(1)+'.',anchor:id==='skin'?'skin':'radiotherapy',rt:true};
  }
  if(id==='breathlessness'||id==='bleeding')return {level:'urgent',text:'Breast radiotherapy does not usually cause '+w+'. Call your care team now.',anchor:'radiotherapy'};
  return {level:'unusual',text:'Breast radiotherapy does not usually cause '+w+'. It may have another cause. Tell your care team about it.',anchor:'radiotherapy'};
 }
 if(id==='breathlessness')return {level:'urgent',text:'Trouble breathing during treatment needs a call to your care team now. If it is severe or you have chest pain, call 911.',anchor:'regimens'};
 if(id==='bleeding')return {level:fam&&fam.usual.includes('bleeding')?'soon':'urgent',text:(fam&&fam.n&&fam.n.bleeding?fam.n.bleeding+'. ':'')+'Nosebleeds, easy bruising or any bleeding that is new or will not stop: tell your care team today. Bleeding that will not stop, or blood in vomit or stool: call now.',anchor:'regimens'};
 if(!ctx.chemo&&!fam){
  return null; // no regimen: caller falls back to the general text
 }
 if(!fam){
  const g=CHEMO_N[id];
  if(g)return {level:'usual',text:g+' people on chemotherapy for breast cancer also have '+w+'. Pick your treatment plan in Instructions and I will show numbers for your own treatment.',anchor:'nausea'};
  return null;
 }
 const common=CHEMO_ALL.includes(id)||(id==='hairLoss'&&!HAIR_LOSS_NOT.includes(ctx.family))||(fam.taxane&&TAXANE_ACHES.includes(id))||(fam.taxane&&id==='handFoot')||SKINISH.includes(id)&&(fam.usual.includes('skin')||ctx.radio);
 if(common&&!fam.usual.includes(id)){return {level:'usual',text:'It is common during chemotherapy for breast cancer, including '+fam.name+', to have '+w+'. I do not have a reliable count for it. Tell your care team if it stops you doing usual things.',anchor:'regimens'};}
 if(fam.usual.includes(id)){
  const own=fam.n&&fam.n[id];
  let line;
  if(own)line='Patients like you, on '+fam.name+': '+own.charAt(0).toLowerCase()+own.slice(1)+(/low platelets/.test(own)?'.':' also have '+w+'.');
  else if(CHEMO_N[id])line='Patients like you, on chemotherapy for breast cancer: '+CHEMO_N[id].charAt(0).toLowerCase()+CHEMO_N[id].slice(1)+' also have '+w+'. '+'It is a known effect of '+fam.name+'.';
  else line='It is common with '+fam.name+'. I do not have a reliable count for it.';
  if(id==='numbness'&&fam.taxane)line+=' Tell your care team about any new change, because it can need a dose change.';
  if(id==='diarrhea'&&ctx.family==='cape')line+=' '+fam.extra[0];
  if(id==='diarrhea'&&fam.immune)line+=' On immunotherapy, diarrhea that is bloody, or 4 or more stools a day over your usual, can be bowel inflammation: call your care team.';
  if(id==='skin'&&fam.immune)line+=' A new rash on immunotherapy: tell your care team.';
  return {level:'usual',text:line,anchor:ctx.family==='cape'?'capecitabine':ctx.family==='tdm1'?'tdm1':id==='numbness'?'neuropathy':id==='fatigue'?'fatigue':'nausea',own:!!own};
 }
 return {level:'unusual',text:'Patients on '+fam.name+' do not usually have '+w+' from it. It may have another cause. Tell your care team about it.',anchor:'regimens'};
}
function flagsIn(text){return FLAGS.filter(f=>f.re.test(String(text||''))).map(f=>({level:f.level,text:f.text}));}
function respond(ids,text,state,opts){
 opts=opts||{};const ctx=context(state,opts.storage),out=[],shown=opts.shown||[];
 const flags=flagsIn(text);
 ids=[...ids];const T0=String(text||'');
 if(/\b(?:mouth|tongue|gums?|lips?)\b/i.test(T0)&&/\b(?:sore|sores|ulcer|ulcers|blister|painful|hurts?)\b/i.test(T0)&&ids.includes('pain')){ids.splice(ids.indexOf('pain'),1);ids.push('mouth');}
 if(/\b(?:hands?|feet|palms?|soles?)\b/i.test(T0)&&/\b(?:red|peel|peeling|burn|burning|blister|cracked|tender|sore)\b/i.test(T0)&&!/\bnumb|tingl/i.test(T0)&&(ids.includes('pain')||ids.includes('skin'))){ids=ids.filter(x=>x!=='pain'&&x!=='skin');ids.push('handFoot');}
 const order={emergency:0,urgent:1,soon:2,unusual:3,usual:4};
 const items=[];
 flags.forEach(f=>items.push({level:f.level,text:f.text,anchor:'fever',flag:true}));
 [...new Set(ids)].forEach(id=>{
  if(shown.includes(id)&&!ALWAYS_CALL[id])return;
  const a=assess(id,ctx,text);if(a)items.push({...a,id});
 });
 const hardFlag=items.some(i=>i.flag&&(i.level==='emergency'||i.level==='urgent'));
 if(hardFlag){const em=items.some(i=>i.flag&&i.level==='emergency');for(let k=items.length-1;k>=0;k--)if(!items[k].flag&&(em||(items[k].level!=='emergency'&&items[k].level!=='urgent')))items.splice(k,1);}
 items.sort((a,b)=>order[a.level]-order[b.level]);
 const seen=new Set(),pick=[];
 for(const it of items){if(seen.has(it.text))continue;seen.add(it.text);pick.push(it);}
 const high=pick.filter(i=>order[i.level]<=2),rest=pick.filter(i=>order[i.level]>2);
 const body=[...high.slice(0,2),...rest.slice(0,Math.max(0,2-high.slice(0,2).length))];
 const anyUnusual=body.some(i=>i.level==='unusual'||order[i.level]<=2);
 const parts=body.map(i=>i.text);
 if(anyUnusual&&!body.some(i=>/care team|911/.test(i.text)))parts.push('Tell your care team about it.');
 return {context:ctx,items:body,ids:body.filter(i=>i.id).map(i=>i.id),text:parts.join(' '),level:body.length?body[0].level:null,anchors:[...new Set(body.map(i=>i.anchor).filter(Boolean))]};
}
root.BetweenwellPatientEvidence={respond,assess,context,flagsIn,FAMILIES,REGIMEN_TO_FAMILY};
if(typeof module!=='undefined'&&module.exports)module.exports=root.BetweenwellPatientEvidence;
})(typeof window!=='undefined'?window:globalThis);
