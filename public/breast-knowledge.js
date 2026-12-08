(function(root){
'use strict';
const V=root.BetweenwellVocabulary||(typeof require==='function'?require('./clinical-vocabulary.js'):null);
const sources={
 pro:{title:'NCI · PRO-CTCAE overview',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/overview.html'},
 nausea:{title:'NCI · Nausea and vomiting',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/nausea-vomiting'},
 fatigue:{title:'NCI · Cancer fatigue',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/fatigue'},
 neuropathy:{title:'NCI · Nerve problems',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/nerve-problems'},
 mouth:{title:'NCI · Mouth and throat problems',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/mouth-throat'},
 diarrhea:{title:'NCI · Diarrhea',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/diarrhea'},
 constipation:{title:'NCI · Constipation',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/constipation'},
 pain:{title:'NCI · Pain and cancer',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/pain'},
 radiation:{title:'NCI · Breast radiation therapy',url:'https://www.cancer.gov/types/breast/treatment/radiation'},
 fever:{title:'CDC · Preventing infections during chemotherapy',url:'https://www.cdc.gov/cancer/features/preventing-infections.html'},
 fluids:{title:'American Cancer Society · Dehydration',url:'https://www.cancer.org/cancer/side-effects/eating-problems/fluids-and-dehydration.html'},
 bleeding:{title:'American Cancer Society · Bleeding and low platelets',url:'https://www.cancer.org/cancer/side-effects/low-blood-counts/bleeding.html'},
 breathing:{title:'NHS · Shortness of breath',url:'https://www.nhs.uk/symptoms/shortness-of-breath/'},
 paclitaxel:{title:'MedlinePlus · Paclitaxel injection',url:'https://medlineplus.gov/druginfo/meds/a607070.html'},
 docetaxel:{title:'MedlinePlus · Docetaxel injection',url:'https://medlineplus.gov/druginfo/meds/a696031.html'},
 doxorubicin:{title:'MedlinePlus · Doxorubicin',url:'https://medlineplus.gov/druginfo/meds/a682221.html'},
 cyclophosphamide:{title:'MedlinePlus · Cyclophosphamide',url:'https://medlineplus.gov/druginfo/meds/a682080.html'},
 capecitabine:{title:'MedlinePlus · Capecitabine',url:'https://medlineplus.gov/druginfo/meds/a699003.html'},
 trastuzumab:{title:'MedlinePlus · Trastuzumab',url:'https://medlineplus.gov/druginfo/meds/a699019.html'},
 ondansetron:{title:'MedlinePlus · Ondansetron',url:'https://medlineplus.gov/druginfo/meds/a601209.html'}
};
const symptoms={
 vomiting:{name:'Vomiting',countUnit:'episodes',example:'Did you have to stop a meal? Could you keep a drink down between episodes?',source:'nausea',info:'Vomiting means actually throwing up. Record the number of episodes and when they happened. Nausea is the feeling that you might throw up; it can be recorded separately.'},
 nausea:{name:'Nausea',example:'Could you finish your usual meal, or did the sick feeling interrupt eating?',source:'nausea',info:'Nausea is feeling sick to your stomach, with an urge to throw up. Your team may give you anti-nausea medicines. The timing and instructions depend on your own treatment plan.'},
 fatigue:{name:'Tiredness',example:'Did getting washed, preparing food, or walking around home take more effort than usual?',source:'fatigue',info:'Cancer-related tiredness can affect ordinary activities and may not go away completely with sleep or rest. Note what you were able to do, any extra rest, and how you felt afterward.'},
 numbness:{name:'Numbness or tingling',example:'Did getting dressed, holding a phone, or opening a container become harder? Choose a task you normally do; you do not need to try one now.',source:'neuropathy',info:'Some cancer treatments can affect nerves and cause tingling, numbness, or weakness. Record changes in your hands or feet and their effect on usual tasks, and tell your team about new or worsening changes.'},
 diarrhea:{name:'Diarrhea',countUnit:'loose stools',example:'Did loose stools interrupt a meal, sleep, or a trip outside? Note how this differs from your usual bowel pattern.',source:'diarrhea',info:'Diarrhea can mean stools that are looser or more frequent than your normal pattern. Record the number, timing, and any difficulty eating or drinking. Your care team can explain the cause and your treatment instructions.'},
 constipation:{name:'Constipation',example:'Was passing a stool harder than usual? Did discomfort interrupt eating or resting?',source:'constipation',info:'A change from your normal bowel pattern is useful to record. Keep the timing, discomfort, and medicines you have taken together for your care team.'},
 mouth:{name:'Mouth soreness',example:'Could you eat your usual food, or did you switch to softer food because your mouth hurt?',source:'mouth',info:'Some cancer treatments can cause soreness, dry mouth, or changes in taste. Record whether this affects eating, drinking, or sleep. Your team can explain mouth-care instructions for your treatment.'},
 skin:{name:'Skin discomfort',example:'Did clothing rubbing against your skin make dressing, resting, or sleeping uncomfortable?',source:'radiation',info:'Breast radiotherapy can cause changes in the treated skin, breast tenderness, and tiredness. Record where the change is and how clothing or daily activities affect it. Use the skin-care instructions from your radiation team.'},
 handFoot:{name:'Sore hands or feet',example:'Did holding an object, wearing shoes, or walking around home become uncomfortable?',source:'capecitabine',info:'Capecitabine can cause pain, redness, swelling, blistering, or peeling of the palms or soles. Report these changes to your oncology team promptly and follow your own treatment instructions.'},
 pain:{name:'Pain or discomfort',example:'Did discomfort interrupt a meal, movement, or sleep? Describe the activity that matters to you.',source:'pain',info:'Record where the discomfort is, when it happened, how it felt, and what changed after any measures you took.'},
 breathlessness:{name:'Breathing difficulty',example:'Was breathing harder while resting, speaking, or doing a usual activity?',source:'breathing',info:'Severe breathing difficulty needs urgent help. New breathing changes should be discussed with your care team; record when they began and what you were doing.'},
 bleeding:{name:'Bleeding or unusual bruising',example:'Did you notice blood in vomit or stool, a nosebleed, or bleeding that did not stop?',source:'bleeding',info:'Unusual bleeding or bruising during cancer treatment should be reported promptly. Bleeding that will not stop or new confusion needs emergency help.'},
 other:{name:'Another concern',example:'Describe what changed in an activity you usually do.',source:'pro',info:'Your own words remain part of the record, including details that do not fit a symptom category.'}
};
const treatments={
 paclitaxel:{name:'Paclitaxel',type:'Chemotherapy',drugIds:['paclitaxel'],watch:['numbness','fatigue','nausea','vomiting','mouth'],summary:'A chemotherapy used in breast cancer. Nerve changes and infection symptoms are important to report. This example does not set a treatment schedule or dose.'},
 ac:{name:'Doxorubicin + cyclophosphamide',type:'Chemotherapy',drugIds:['doxorubicin','cyclophosphamide'],watch:['nausea','vomiting','fatigue','mouth'],summary:'Two chemotherapy medicines used in breast cancer care. Blood-cell changes can increase infection or bleeding risk; doxorubicin also has important heart-related precautions.'},
 tc:{name:'Docetaxel + cyclophosphamide',type:'Chemotherapy',drugIds:['docetaxel','cyclophosphamide'],watch:['fatigue','nausea','vomiting','numbness','mouth'],summary:'A breast-cancer chemotherapy example. Your team supplies the schedule, premedication instructions, and when-to-call guidance for your regimen.'},
 capecitabine:{name:'Capecitabine',type:'Oral chemotherapy',drugIds:['capecitabine'],watch:['diarrhea','handFoot','nausea','vomiting','mouth'],summary:'An oral chemotherapy used for some breast cancers. Diarrhea, mouth soreness, and changes in the hands or feet need attention. Follow your prescribed schedule.'},
 trastuzumab:{name:'Trastuzumab',type:'Targeted therapy',drugIds:['trastuzumab'],watch:['fatigue','nausea','diarrhea','breathlessness'],summary:'A targeted treatment for certain HER2-positive breast cancers. It has heart, lung, and infusion-reaction precautions that differ from chemotherapy alone.'},
 radiation:{name:'Breast radiotherapy',type:'Radiotherapy',drugIds:[],watch:['skin','fatigue','pain'],summary:'Radiotherapy to the breast can affect the treated skin and cause tenderness and tiredness. Its expected effects differ from radiation to the abdomen or other parts of the body.'},
 unspecified:{name:'Treatment not selected',type:'Not specified',drugIds:[],watch:['nausea','vomiting','fatigue'],summary:'Select the treatment listed in your care plan so the information shown here has the right context.'}
};
const medicines=[
 {id:'ondansetron',name:'Ondansetron',aliases:['ondansetron','zofran','昂丹司琼'],purpose:'A medicine used to prevent nausea and vomiting related to cancer treatment. Use the directions on your prescription and care plan.',source:'ondansetron'},
 {id:'paclitaxel',name:'Paclitaxel',aliases:['paclitaxel','taxol','紫杉醇'],purpose:'A chemotherapy medicine used in breast cancer care.',source:'paclitaxel'},
 {id:'docetaxel',name:'Docetaxel',aliases:['docetaxel','taxotere','多西他赛'],purpose:'A taxane chemotherapy used in some breast-cancer regimens.',source:'docetaxel'},
 {id:'doxorubicin',name:'Doxorubicin',aliases:['doxorubicin','adriamycin','多柔比星','阿霉素'],purpose:'A chemotherapy medicine with infection, bleeding, and heart-related precautions.',source:'doxorubicin'},
 {id:'cyclophosphamide',name:'Cyclophosphamide',aliases:['cyclophosphamide','cytoxan','环磷酰胺'],purpose:'A chemotherapy medicine used in combination regimens for breast cancer.',source:'cyclophosphamide'},
 {id:'capecitabine',name:'Capecitabine',aliases:['capecitabine','xeloda','卡培他滨'],purpose:'An oral chemotherapy with specific instructions and precautions, including diarrhea and hand-foot symptoms.',source:'capecitabine'},
 {id:'trastuzumab',name:'Trastuzumab',aliases:['trastuzumab','herceptin','曲妥珠单抗','赫赛汀'],purpose:'A HER2-targeted treatment with heart, lung, and infusion-reaction precautions.',source:'trastuzumab'}
];
Object.assign(sources,V.sources);
for(const [id,item] of Object.entries(V.symptoms))symptoms[id]={...item,...(symptoms[id]||{}),pattern:item.pattern};
for(const item of V.medicines)if(!medicines.some(m=>m.id===item.id))medicines.push(item);
function matchMedicines(text){
 const raw=String(text||'').replace(/[‐–—]/g,'-').toLowerCase(),found=[];
 for(const medicine of medicines)for(const alias of [...new Set(medicine.aliases)]){
  const escaped=alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/-/g,'[-\\s]?').replace(/\s+/g,'\\s+');
  const re=new RegExp('(?<![a-z0-9])'+escaped+'(?![a-z0-9])','gi');
  for(const m of raw.matchAll(re))found.push({medicine,index:m.index,end:m.index+m[0].length,reportedName:String(text).slice(m.index,m.index+m[0].length)});
 }
 const chosen=[];for(const match of found.sort((a,b)=>(b.end-b.index)-(a.end-a.index)))if(!chosen.some(m=>match.index<m.end&&match.end>m.index))chosen.push(match);
 return chosen.sort((a,b)=>a.index-b.index);
}
const severity=[
 {value:'None',hint:'I did not have this symptom.'},
 {value:'Mild',hint:'Noticeable, but easy for me to tolerate.'},
 {value:'Moderate',hint:'Difficult for me to ignore.'},
 {value:'Severe',hint:'Very hard for me to tolerate.'},
 {value:'Very severe',hint:'Extremely hard for me to tolerate.'}
];
const frequency=['Not recorded','Never','Rarely','Sometimes','Often','Almost constantly','Not sure'];
const interference=['Not recorded','No change','Harder, but I managed','Needed more breaks','Needed help','Could not do it','Not relevant to me'];
const times=['Time not recorded','Morning','Afternoon','Evening','Overnight','All day','Morning and evening','Morning and afternoon','Afternoon and evening'];
function source(id){return sources[id]||sources.pro;}
function search(query,treatment){
 const q=String(query).toLowerCase();
 const drug=matchMedicines(query)[0]?.medicine;if(drug)return {title:drug.name,text:drug.purpose+' Your own prescription label determines when and how to take it.',sources:[source(drug.source)]};
 let id=/nause|恶心|想吐/.test(q)?'nausea':/vomit|throw up|呕吐|吐了/.test(q)?'vomiting':/tired|fatigue|rest|sleep|累|疲|休息/.test(q)?'fatigue':/numb|tingl|neuropathy|麻/.test(q)?'numbness':/diarrh|loose stool|腹泻|拉肚子/.test(q)?'diarrhea':/mouth|口腔|口疮/.test(q)?'mouth':/hand.?foot|手足|手掌|脚底/.test(q)?'handFoot':/skin|radiation|radiotherapy|皮肤|放疗/.test(q)?'skin':null;
 if(/fever|temperature|体温|发烧/.test(q))return {title:'Fever during chemotherapy',text:'During chemotherapy, CDC advises calling your doctor right away for a temperature of 100.4°F (38°C) or higher. Follow the contact instructions your own team gave you.',sources:[sources.fever]};
 if(id){const s=symptoms[id];return {title:s.name,text:s.info,sources:[source(s.source)]};}
 const t=treatments[treatment];if(t&&/treatment|regimen|药物|方案|治疗/.test(q))return {title:t.name,text:t.summary,sources:t.drugIds.length?t.drugIds.map(source):[sources.radiation]};
 const recognized=Object.entries(V.symptoms).filter(([,s])=>s.pattern.test(q));
 if(recognized.length){const named=recognized.find(([id])=>id!=='pain')||recognized[0],s=symptoms[named[0]];return {title:s.name,text:s.info,sources:[source(s.source)]};}
 return null;
}
const api={sources,symptoms,treatments,medicines,severity,frequency,interference,times,source,search,matchMedicines,symptomPatterns:Object.fromEntries(Object.entries(V.symptoms).map(([id,s])=>[id,s.pattern])),checked:'2026-11-25'};
root.BreastKnowledge=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
