(function(root){
'use strict';
// These are Betweenwell daily-diary questions. NCI item text is not reproduced.
// The reviewed NCI sources define the reference attributes and response scales;
// daily narratives, episode counts and practical context retain their own fields.
const sources={
 proOverview:{title:'NCI · PRO-CTCAE overview',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/overview.html'},
 proGuide:{title:'NCI · PRO-CTCAE item-library quick guide',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/item-library.pdf'},
 proLibrary:{title:'NCI · PRO-CTCAE English item library',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/instruments/pro-ctcae/pro-ctcae_english.pdf'},
 correspondence:{title:'NCI · PRO-CTCAE and CTCAE terminology correspondence',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/terms.html'},
 proFaq:{title:'NCI · PRO-CTCAE recall periods and branching',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/faqs.html'},
 proTerms:{title:'NCI · PRO-CTCAE terms of use',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/terms_of_use.html'},
 ctcae:{title:'NCI · CTCAE v6.0',url:'https://dctd.cancer.gov/research/ctep-trials/for-sites/adverse-events/ctcae-v6.pdf'}
};
const labels={
 frequency:['Never','Rarely','Occasionally','Frequently','Almost constantly'],
 severity:['None','Mild','Moderate','Severe','Very severe'],
 interference:['Not at all','A little bit','Somewhat','Quite a bit','Very much'],
 presence:['No','Yes'],
 amount:['Not at all','A little bit','Somewhat','Quite a bit','Very much']
};
const scales=Object.fromEntries(Object.entries(labels).map(([key,values])=>[key,values.map((value,score)=>({value,score}))]));
const map={};
function add(id,term,itemNumber,attributes,ctcaeTerm,spoken,clinicalPrompts=[]){map[id]={id,proTerm:term,itemNumber,attributes,ctcaeTerm,spoken,clinicalPrompts};}
const prompt=(id,text,kind='text')=>({id,key:id,text,kind});
add('nausea','Nausea',9,['frequency','severity'],'Nausea','the sick feeling',[prompt('oralIntake','Did the sick feeling change how much you could eat or drink today?')]);
add('vomiting','Vomiting',10,['frequency','severity'],'Vomiting','the vomiting',[prompt('fluidTolerance','Could you keep drinks down between vomiting episodes?'),prompt('vomitingSupport','Did you need help from your care team for the vomiting today?')]);
add('diarrhea','Diarrhea',16,['frequency'],'Diarrhea','loose or watery stools',[prompt('baselineCount','Before treatment, about how many bowel movements did you usually have in a day?','count'),prompt('bowelChange','How did today’s bowel movements differ from your usual pattern?'),prompt('stoolBlood','Did you see any blood in your stool today?')]);
add('fatigue','Fatigue',53,['severity','interference'],'Fatigue','the tiredness',[prompt('restRelief','Did resting ease the tiredness today?'),prompt('selfCare','Did tiredness make washing, getting dressed or feeding yourself harder?')]);
add('numbness','Numbness & tingling',39,['severity','interference'],'Peripheral sensory neuropathy','the numbness or tingling',[prompt('dailyTasks','Did numbness or tingling make your usual tasks harder, such as using your phone, preparing food or getting dressed? Think about what you normally do; there is no need to try a task now.')]);
add('mouth','Mouth/throat sores',3,['severity','interference'],'Mucositis oral','the mouth or throat soreness',[prompt('mouthIntake','Did soreness change the foods or drinks you could manage today?')]);
add('constipation','Constipation',15,['severity'],'Constipation','the constipation',[prompt('bowelChange','Was passing a bowel movement different from what is usual for you?')]);
add('handFoot','Hand-foot syndrome',30,['severity'],'Palmar-plantar erythrodysesthesia syndrome','the discomfort in your hands or feet',[prompt('handFootTasks','Did hand or foot discomfort change what you could hold, wear or do today?')]);
add('pain','General pain',48,['frequency','severity','interference'],'Pain','the pain',[prompt('painLocation','Where did you feel the pain?')]);
add('headache','Headache',49,['frequency','severity','interference'],'Headache','the headache');
add('musclePain','Muscle pain',50,['frequency','severity','interference'],'Myalgia','the muscle aches');
add('jointPain','Joint pain',51,['frequency','severity','interference'],'Arthralgia','the joint pain');
add('abdominalPain','Abdominal pain',17,['frequency','severity','interference'],'Abdominal pain','the abdominal discomfort',[prompt('abdominalPainType','Is the discomfort cramping, constant, or mostly when you pass a stool?')]);
add('dizziness','Dizziness',40,['severity','interference'],'Dizziness','the dizziness');
add('breathlessness','Shortness of breath',19,['severity','interference'],'Dyspnea','the breathing difficulty',[prompt('breathChange','Is your breathing different from yesterday?')]);
add('cough','Cough',20,['severity','interference'],'Cough','the cough',[prompt('coughBlood','Did you cough up any blood today?')]);
add('wheezing','Wheezing',21,['severity'],'Wheezing','the wheezing');
add('palpitations','Heart palpitations',23,['frequency','severity'],'Palpitations','the pounding or racing heartbeat');
add('appetite','Decreased appetite',8,['severity','interference'],'Anorexia','the reduced appetite');
add('taste','Taste changes',7,['severity'],'Dysgeusia','the taste changes');
add('dryMouth','Dry mouth',1,['severity'],'Dry mouth','the dry mouth');
add('swallowing','Difficulty swallowing',2,['severity'],'Dysphagia','the swallowing difficulty',[prompt('swallowEating','Has swallowing made it hard to eat or drink enough today?')]);
add('heartburn','Heartburn',11,['frequency','severity'],'Dyspepsia','the heartburn');
add('bloating','Bloating',13,['frequency','severity'],'Bloating','the bloating');
add('gas','Gas',12,['presence'],'Flatulence','more gas than usual');
add('hiccups','Hiccups',14,['frequency','severity'],'Hiccups','the hiccups');
add('insomnia','Insomnia',52,['severity','interference'],'Insomnia','the trouble sleeping');
add('hotFlashes','Hot flashes',77,['frequency','severity'],'Hot flashes','the hot flashes');
add('sweating','Increased sweating',75,['frequency','severity'],'Hyperhidrosis','the unexpected sweating');
add('anxiety','Anxious',54,['frequency','severity','interference'],'Anxiety','the anxious feelings');
add('sadness','Sad',56,['frequency','severity','interference'],'Depression','the sad feelings');
add('concentration','Concentration',46,['severity','interference'],'Concentration impairment','the trouble concentrating');
add('memory','Memory',47,['severity','interference'],'Memory impairment','the memory changes');
add('vision','Blurred vision',41,['severity','interference'],'Blurred vision','the blurred vision');
add('wateryEyes','Watery eyes',44,['severity','interference'],'Watering eyes','the watery eyes');
add('tinnitus','Ringing in ears',45,['severity'],'Tinnitus','the ringing in your ears');
add('hairLoss','Hair loss',27,['amount'],'Alopecia','hair loss');
add('itching','Itching',28,['severity'],'Pruritus','the itching');
add('drySkin','Skin dryness',25,['severity'],'Dry skin','the dry skin');
add('hives','Hives',29,['presence'],'Urticaria','hives');
add('swelling','Swelling',22,['frequency','severity','interference'],'Edema limbs','the arm or leg swelling');
add('breastTenderness','Breast swelling and tenderness',72,['severity'],'Breast pain','the breast-area tenderness or swelling');
add('urinationPain','Painful urination',61,['severity'],'Urinary tract pain','the discomfort when urinating',[prompt('urineSigns','Have you noticed cloudy or smelly urine, blood in the urine, or a fever?')]);
add('urinaryFrequency','Urinary frequency',63,['frequency','interference'],'Urinary frequency','needing to urinate often');
add('urinaryUrgency','Urinary urgency',62,['frequency','interference'],'Urinary urgency','the sudden need to urinate');
add('urinaryLeakage','Urinary incontinence',65,['frequency','interference'],'Urinary incontinence','urine leakage');
add('vaginalDryness','Vaginal dryness',60,['severity'],'Vaginal dryness','the vaginal dryness');
add('sexualInterest','Decreased libido',68,['severity'],'Libido decreased','the reduced sexual interest');
add('injectionSite','Pain and swelling at injection site',79,['presence'],'Injection site reaction','discomfort, swelling or redness where you had an injection or IV');
add('hoarseness','Hoarseness',6,['severity'],'Hoarseness','the hoarse voice');
add('chills','Chills',74,['frequency','severity'],'Chills','the chills');
function get(id,profile={}){
 let raw=map[id];
 if(id==='skin'&&(profile.treatment==='radiation'||(profile.modalities||[]).includes('radio')))raw={id,proTerm:'Radiation skin reaction',itemNumber:36,attributes:['severity'],ctcaeTerm:'Dermatitis radiation',spoken:'the skin discomfort in the treatment area',clinicalPrompts:[prompt('skinAppearance','How does the skin in the treatment area look or feel today?'),prompt('skinOpen','Is the skin blistering, peeling, open or weeping fluid anywhere?'),prompt('skinCare','Have you had to stop using, or change, anything you put on the skin?')]};
 const mapped=!!raw;
 raw=raw||{id,proTerm:null,itemNumber:null,attributes:['severity','interference'],ctcaeTerm:null,spoken:'this symptom',clinicalPrompts:[]};
 const everyday={
 nausea:'Think about a meal you would usually eat. Did the sick feeling change how much you managed?',
 vomiting:'Think about the time between episodes. Could you keep a drink down?',
 diarrhea:'Compare with your usual bowel pattern. Record the number and timing separately from how often it happened.',
 fatigue:'Think about preparing food, washing or getting dressed, and whether resting helped.',
 numbness:'Think about a usual task such as holding your phone or getting dressed. You do not need to find an object or try a task now.',
 mouth:'Think about foods and drinks you normally have, and whether soreness changed what you could manage.',
 skin:'Think about how the area felt against normal clothing or while resting. You do not need to test it now.',
 pain:'Think about an activity that matters to you, such as resting, moving around or eating.'
 };
 const term=raw.spoken;
 const questions={frequency:'How often did you notice '+term+' today?',severity:'At its strongest today, how bad did '+term+' feel?',interference:'How much did '+term+' get in the way of your usual activities today?',presence:'Did you notice '+term+' today?',amount:'How much '+term+' did you notice today?'};
 return {...raw,everydayPrompt:everyday[id]||'Think about what you usually do and describe any change. There is no need to perform a task now.',attributes:[...raw.attributes],clinicalPrompts:raw.clinicalPrompts.map(x=>({...x})),questions,mapping:mapped?'NCI PRO-CTCAE attribute reference':null,instrument:'Betweenwell daily diary',recallDays:1,recallLabel:'Today',source:sources.proGuide,ctcaeSource:sources.ctcae,correspondenceSource:sources.correspondence,ctcaeCorrespondenceVersion:'5.0'};
}
function supports(id,attribute,profile){return get(id,profile).attributes.includes(attribute);}
function optionScore(attribute,value){const row=scales[attribute]?.find(x=>x.value===value);return row?row.score:null;}
function activeAttributes(id,answers={},profile={}){
 const attrs=get(id,profile).attributes,selected=[];
 for(const a of attrs){if(a==='severity'&&attrs.includes('frequency')&&answers.frequency==='Never')continue;if(a==='interference'&&((attrs.includes('frequency')&&answers.frequency==='Never')||(attrs.includes('severity')&&answers.severity==='None')))continue;selected.push(a);}
 return selected;
}
function visibleAttributes(symptom,profile={}){return activeAttributes(symptom.id,symptom,profile);}
const metadata={checked:'2026-11-28',referenceInstrument:'NCI PRO-CTCAE',referenceLibraryVersion:'1.0',referenceLibraryDate:'2023-05-11',referenceQuickGuideDate:'2025-05-12',standardRecallDays:7,dailyRecallDays:1,diaryInstrument:'Betweenwell daily diary',ctcaeVersion:'6.0',ctcaePublished:'2025-07-22',scoresAreClinicianGrades:false,questionWording:'Original daily-diary wording',formalInstrumentUrl:sources.proLibrary.url,termsUrl:sources.proTerms.url};
const api={get,supports,optionScore,activeAttributes,visibleAttributes,scales,labels,sources,metadata,standardRecallDays:7,dailyRecallDays:1};
root.BetweenwellProAssessment=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
