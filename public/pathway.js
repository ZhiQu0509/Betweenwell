(function(root){
'use strict';
const KEY='betweenwell-pathway';
const Drugs=root.BetweenwellDrugs||(typeof require==='function'?require('./drug-library.js'):null);
const config={
 chemo:{
  id:'chemo',label:'Chemotherapy',guide:'Chemotherapy guide',summaryLine:'Cycle-by-cycle symptom tracking',
  treatments:['paclitaxel','ac','tc','capecitabine','trastuzumab'],defaultTreatment:'paclitaxel',
  blurb:'Check in between infusions or tablets, line up cycles day by day, and keep infection, nausea, mouth and nerve questions in one place.',
  points:['Compare the same day of each cycle','Fever, blood-count and hydration guidance','Paclitaxel, AC, TC, capecitabine and trastuzumab examples']
 },
 radio:{
  id:'radio',label:'Radiotherapy',guide:'Radiotherapy guide',summaryLine:'Skin and tiredness notes between sessions and after the course',
  treatments:['radiation'],defaultTreatment:'radiation',
  blurb:'You see your radiation therapist at every session. Use Betweenwell for the time in between: weekends, short skin and tiredness notes, and the weeks after your last session.',
  points:['A short skin and tiredness note, not a long form','A one-page summary for your weekly check','Skin-care guidance and what to do after the last session']
 },
 both:{
  id:'both',label:'Chemotherapy + radiotherapy',guide:'Treatment guide',summaryLine:'Chemotherapy and radiotherapy together',
  treatments:['paclitaxel','ac','tc','capecitabine','trastuzumab'],defaultTreatment:'paclitaxel',
  blurb:'Chemotherapy and radiotherapy together. One daily record covers both, with your chemotherapy cycle and your radiotherapy course side by side.',
  points:['Chemotherapy cycle and radiotherapy course in one place','Fever, hydration, skin and tiredness guidance together','Switch the guide between the two at any time']
 }
};
const SETUP_KEY='betweenwell-setup';
const cancers=[
 {id:'breast',label:'Breast cancer',ready:true},{id:'lung',label:'Lung cancer'},{id:'prostate',label:'Prostate cancer'},
 {id:'colorectal',label:'Colorectal cancer'},{id:'headneck',label:'Head and neck cancer'},{id:'other',label:'Another cancer, or not sure'}
];
const areas=[
 {id:'breast',label:'Breast or chest wall, with nearby lymph nodes'},{id:'chest',label:'Chest (lung, esophagus)'},{id:'headneck',label:'Head and neck'},
 {id:'abdomen',label:'Abdomen'},{id:'pelvis',label:'Pelvis'},{id:'other',label:'Another area, or not sure'}
];
const areaForCancer={breast:'breast',lung:'chest',prostate:'pelvis',colorectal:'pelvis',headneck:'headneck'};
const cancerLabel=id=>(cancers.find(c=>c.id===id)||cancers[0]).label;
const areaLabel=id=>(areas.find(a=>a.id===id)||{}).label||'';
const idFor=m=>{const a=m.includes('chemo'),b=m.includes('radio');return a&&b?'both':b?'radio':a?'chemo':'';};
function getSetup(storage){
 try{const v=JSON.parse(storage.getItem(SETUP_KEY)||'null');if(v&&cancers.some(c=>c.id===v.cancer)&&Array.isArray(v.modalities)&&idFor(v.modalities))return {cancer:v.cancer,modalities:v.modalities.filter(x=>x==='chemo'||x==='radio'),area:areas.some(a=>a.id===v.area)?v.area:'',regimen:Drugs&&Drugs.regimenById(v.regimen)?v.regimen:''};}catch{}
 const old=get(storage);return old?{cancer:'breast',modalities:[old],area:old==='radio'?'breast':''}:null;
}
function setSetup(storage,s){try{if(s)storage.setItem(SETUP_KEY,JSON.stringify(s));else storage.removeItem(SETUP_KEY);}catch{}}
function get(storage){try{const v=storage.getItem(KEY);return config[v]?v:'';}catch{return '';}}
function set(storage,id){try{if(config[id])storage.setItem(KEY,id);else storage.removeItem(KEY);}catch{}}
function ofTreatment(id){return config.radio.treatments.includes(id)?'radio':config.chemo.treatments.includes(id)?'chemo':'';}
function includes(pathway,treatmentId){if(pathway==='both')return true;const owner=ofTreatment(treatmentId);return !owner||!config[pathway]||owner===pathway;}
function chooserHTML(current,setup){
 const s=setup||{cancer:'',modalities:[],area:'',regimen:''},chem=s.modalities.includes('chemo'),rad=s.modalities.includes('radio');
 const cancerBtn=c=>`<button type="button" class="pathway-card pathway-cancer" data-cancer="${c.id}" aria-pressed="${s.cancer===c.id}"><span class="pathway-name">${c.label}</span>${c.ready?'<span class="pathway-blurb">Full guide and check-ins</span>':'<span class="pathway-blurb">General check-ins; content being built</span>'}</button>`;
 const notice='';
 return `<div class="pathway-panel" role="dialog" aria-modal="true" aria-labelledby="pathway-title"><p class="eyebrow">Betweenwell · care between visits</p><h1 id="pathway-title">Tell us about your treatment</h1><p class="subtle">Your answers set the check-ins, guide and summary. Records stay in this browser, and you can change them at any time.</p>
 <h2 class="pathway-step">1. What type of cancer?</h2><div class="pathway-cards pathway-cancers">${cancers.map(cancerBtn).join('')}</div>${notice}
 <h2 class="pathway-step">2. Which treatment are you having now?</h2><p class="small">Choose both if you are having them together or one after the other.</p><div class="pathway-checks"><label><input type="checkbox" data-modality="chemo" ${chem?'checked':''}> Chemotherapy</label><label><input type="checkbox" data-modality="radio" ${rad?'checked':''}> Radiotherapy</label></div>
 <div id="pathway-regimen" ${chem?'':'hidden'}><h2 class="pathway-step">3. Which chemotherapy or medicine plan are you on?</h2><p class="small">Pick the closest match from your treatment plan or medicine labels. If you are not sure, choose that option and ask your care team.</p><select id="pathway-regimen-select" aria-label="Chemotherapy or medicine plan"><option value="">Choose your plan</option>${s.cancer&&Drugs?Drugs.groupedFor(s.cancer).map(g=>`<optgroup label="${g.group}">${g.items.map(r=>`<option value="${r.id}" ${s.regimen===r.id?'selected':''}>${r.label}</option>`).join('')}</optgroup>`).join(''):''}</select>${s.cancer?'':'<p class="tiny">Choose a cancer type first.</p>'}</div>
 <div id="pathway-area" ${rad?'':'hidden'}><h2 class="pathway-step">${chem?'4':'3'}. Which area is the radiotherapy treating?</h2><select id="pathway-area-select" aria-label="Area being treated"><option value="">Choose the area</option>${areas.map(a=>`<option value="${a.id}" ${s.area===a.id?'selected':''}>${a.label}</option>`).join('')}</select></div>
 <div class="pathway-actions"><button type="button" class="primary" id="pathway-continue" ${s.cancer&&s.modalities.length&&(!rad||s.area)&&(!chem||s.regimen)?'':'disabled'}>Continue</button></div><p class="tiny">Fictional demo. Information comes from the linked public sources and does not replace your care team’s instructions.</p></div>`;
}
const api={KEY,SETUP_KEY,config,cancers,areas,areaForCancer,cancerLabel,areaLabel,idFor,getSetup,setSetup,get,set,ofTreatment,includes,chooserHTML};
root.BetweenwellPathway=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
