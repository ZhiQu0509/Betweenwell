(function(root){
'use strict';
// A simple front-and-back body map for recording where a symptom is felt.
// "Left" and "right" always mean the patient's own left and right. In the front
// view the patient's right is on the viewer's left; in the back view it is on the
// viewer's right. Both views say so in words.
const parts={
 head:{label:'head',sided:true,views:['front'],shape:{r:'M100,6 A22,26 0 0 0 100,58 Z',l:'M100,6 A22,26 0 0 1 100,58 Z'},both:true},
 shoulder:{label:'shoulder',sided:true,views:['front','back'],shape:['e',72,82,15,10]},
 breast:{label:'breast / chest wall',sided:true,views:['front'],shape:['e',82,112,16,16]},
 underarm:{label:'underarm',sided:true,views:['front'],shape:['e',64,104,6,10]},
 upperArm:{label:'upper arm',sided:true,views:['front','back'],shape:['r',42,92,17,46]},
 forearm:{label:'forearm / elbow',sided:true,views:['front','back'],shape:['r',38,140,15,48]},
 hand:{label:'hand / wrist',sided:true,views:['front','back'],shape:['e',44,204,8,12]},
 abdomenUpper:{label:'upper abdomen',sided:true,views:['front'],shape:['r',74,130,25,28]},
 abdomenLower:{label:'lower abdomen',sided:true,views:['front'],shape:['r',74,160,25,28]},
 hip:{label:'hip',sided:true,views:['front'],shape:['e',72,198,9,10]},
 upperBack:{label:'upper back',sided:true,views:['back'],shape:['r',72,92,26,34]},
 lowerBack:{label:'lower back',sided:true,views:['back'],shape:['r',74,128,25,36]},
 buttock:{label:'buttock',sided:true,views:['back'],shape:['r',74,166,25,30]},
 thigh:{label:'thigh',sided:true,views:['front','back'],shape:['r',70,214,27,76]},
 knee:{label:'knee',sided:true,views:['front','back'],shape:['e',84,300,12,9]},
 lowerLeg:{label:'lower leg',sided:true,views:['front','back'],shape:['r',72,311,23,60]},
 foot:{label:'foot / ankle',sided:true,views:['front','back'],shape:['e',82,386,13,8]},
 neckFront:{label:'neck (front)',sided:false,views:['front'],shape:['r',88,60,24,14]},
 neckBack:{label:'neck (back)',sided:false,views:['back'],shape:['r',88,60,24,14]},
 breastbone:{label:'breastbone (centre of chest)',sided:false,views:['front'],shape:['r',95,94,10,34]},
 headBack:{label:'back of head',sided:false,views:['back'],shape:['e',100,32,22,26]}
};
const idOf=(key,side)=>parts[key].sided?key+'-'+side:key;
const regions={};
for(const [key,p] of Object.entries(parts)){
 if(p.sided)for(const side of ['left','right'])regions[idOf(key,side)]={id:idOf(key,side),part:key,side,label:(side==='left'?'Left ':'Right ')+p.label};
 else regions[key]={id:key,part:key,side:'',label:p.label.charAt(0).toUpperCase()+p.label.slice(1)};
}
function mirror(shape){
 if(shape[0]==='e')return ['e',200-shape[1],shape[2],shape[3],shape[4]];
 return ['r',200-shape[1]-shape[3],shape[2],shape[3],shape[4]];
}
function shapeFor(key,side,view){
 const p=parts[key];
 if(p.shape.r)return {path:side==='right'?p.shape.r:p.shape.l};
 let shape=p.shape;
 if(p.sided){const mirrored=view==='front'?side==='left':side==='right';if(mirrored)shape=mirror(shape);}
 return {shape};
}
function shapeSVG(s,attrs,inner){
 if(s.path)return `<path d="${s.path}" ${attrs}>${inner}</path>`;
 const sh=s.shape;
 return sh[0]==='e'?`<ellipse cx="${sh[1]}" cy="${sh[2]}" rx="${sh[3]}" ry="${sh[4]}" ${attrs}>${inner}</ellipse>`:`<rect x="${sh[1]}" y="${sh[2]}" width="${sh[3]}" height="${sh[4]}" rx="5" ${attrs}>${inner}</rect>`;
}
const esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function figureSVG(view,selected,prefix){
 const set=new Set(selected||[]);
 const items=[];
 for(const [key,p] of Object.entries(parts)){
  if(!p.views.includes(view))continue;
  for(const side of p.sided?['right','left']:['']){
   const id=idOf(key,side),r=regions[id],on=set.has(id);
   items.push(shapeSVG(shapeFor(key,side,view),`class="bm-region${on?' is-selected':''}" data-region="${id}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(r.label)}"`,`<title>${esc(r.label)}</title>`));
  }
 }
 const left=view==='front'?'Your right':'Your left',right=view==='front'?'Your left':'Your right';
 return `<figure class="bm-figure"><svg viewBox="0 0 200 410" role="group" aria-label="${view==='front'?'Front':'Back'} of the body" data-view="${view}"><rect x="66" y="74" width="68" height="126" rx="12" class="bm-torso"/><text x="4" y="14" class="bm-side-label">${left}</text><text x="196" y="14" text-anchor="end" class="bm-side-label">${right}</text>${items.join('')}</svg><figcaption>${view==='front'?'Front':'Back'}</figcaption></figure>`;
}
function groupLabels(sites){
 const set=new Set(sites||[]),out=[];
 for(const key of Object.keys(parts)){
  const p=parts[key];
  if(!p.sided){if(set.has(key))out.push(regions[key].label);continue;}
  const l=set.has(key+'-left'),r=set.has(key+'-right');
  if(l&&r)out.push(p.label.charAt(0).toUpperCase()+p.label.slice(1)+' (both sides)');
  else if(l)out.push('Left '+p.label);else if(r)out.push('Right '+p.label);
 }
 return out;
}
function describe(sites){return groupLabels(sites).join('; ');}
function toggle(sites,id){
 if(!regions[id])return [...(sites||[])];
 const set=new Set(sites||[]);if(set.has(id))set.delete(id);else set.add(id);
 return Object.keys(regions).filter(k=>set.has(k));
}
function clean(sites){const set=new Set(Array.isArray(sites)?sites:[]);return Object.keys(regions).filter(k=>set.has(k));}
// ---- reading the patient's words ------------------------------------------------
const pattern=[
 {key:'headBack',re:/\bback of (?:my |the |her |his )?head\b|后脑/gi},
 {key:'neckBack',re:/\bback of (?:my |the |her |his )?neck\b|后颈/gi},
 {key:'head',re:/\bheads?(?:ache)?s?\b|\bmigraines?\b|\btemples?\b|\bforehead\b|头|脑袋|太阳穴/gi,ids:s=>['head-'+s],both:true},
 {key:'neckFront',re:/\bneck\b|脖子|颈/gi,fixed:['neckFront']},
 {key:'shoulder',re:/\bshoulders?\b|肩/gi,ids:s=>['shoulder-'+s]},
 {key:'underarm',re:/\bunder (?:my |the |her |his )?(?:(?:left|right) )?arms?\b|\bunder ?arms?\b|\barm ?pits?\b|\baxill\w*\b|腋/gi,ids:s=>['underarm-'+s]},
 {key:'breast',re:/\bbreasts?\b|\bchest wall\b|乳房|胸壁/gi,ids:s=>['breast-'+s]},
 {key:'chest',re:/\bchest\b|胸口|胸/gi,ids:s=>['breast-'+s],fixed:['breastbone'],optionalSide:true},
 {key:'upperArm',re:/\bupper arms?\b|上臂/gi,ids:s=>['upperArm-'+s]},
 {key:'forearm',re:/\bforearms?\b|\belbows?\b|前臂|手肘|肘/gi,ids:s=>['forearm-'+s]},
 {key:'arm',re:/\barms?\b|手臂|胳膊/gi,ids:s=>['upperArm-'+s,'forearm-'+s]},
 {key:'hand',re:/\bhands?\b|\bwrists?\b|\bfingers?\b|手腕|手指|手(?!臂)/gi,ids:s=>['hand-'+s]},
 {key:'abdomenLower',re:/\blower (?:abdomen|stomach|belly|tummy)\b|下腹/gi,ids:s=>['abdomenLower-'+s],both:true},
 {key:'abdomenUpper',re:/\bupper (?:abdomen|stomach|belly|tummy)\b|上腹/gi,ids:s=>['abdomenUpper-'+s],both:true},
 {key:'abdomen',re:/\b(?:stomach|abdomen|abdominal|belly|tummy)\b|肚子|腹|胃/gi,ids:s=>['abdomenUpper-'+s,'abdomenLower-'+s],both:true},
 {key:'lowerBack',re:/\blower back\b|腰/gi,ids:s=>['lowerBack-'+s],both:true},
 {key:'upperBack',re:/\bupper back\b|\bshoulder blades?\b/gi,ids:s=>['upperBack-'+s],both:true},
 {key:'back',re:/\bback(?:ache)?\b|背/gi,ids:s=>['upperBack-'+s,'lowerBack-'+s],both:true},
 {key:'hip',re:/\bhips?\b|髋/gi,ids:s=>['hip-'+s]},
 {key:'buttock',re:/\bbuttocks?\b|\bbum\b|臀/gi,ids:s=>['buttock-'+s]},
 {key:'thigh',re:/\bthighs?\b|大腿/gi,ids:s=>['thigh-'+s]},
 {key:'knee',re:/\bknees?\b|膝/gi,ids:s=>['knee-'+s]},
 {key:'lowerLeg',re:/\b(?:shins?|calf|calves|lower legs?)\b|小腿/gi,ids:s=>['lowerLeg-'+s]},
 {key:'leg',re:/\blegs?\b|腿/gi,ids:s=>['thigh-'+s,'lowerLeg-'+s]},
 {key:'foot',re:/\b(?:foot|feet|toes?|ankles?|heels?)\b|脚|足/gi,ids:s=>['foot-'+s]}
];
const labelOfKey={head:'head',shoulder:'shoulder',underarm:'underarm',breast:'breast / chest wall',chest:'chest',upperArm:'upper arm',forearm:'forearm',arm:'arm',hand:'hand',hip:'hip',buttock:'buttock',thigh:'thigh',knee:'knee',lowerLeg:'lower leg',leg:'leg',foot:'foot',abdomen:'abdomen',lowerBack:'lower back',upperBack:'upper back',back:'back'};
const plural=/^(?:arms|shoulders|breasts|hands|fingers|knees|legs|feet|thighs|hips|calves|toes|ankles|heels|underarms|armpits|shins|wrists|buttocks)$/i;
const leftWord=/\bleft\b|左/i,rightWord=/\bright\b|右/i,bothWord=/\bboth\b|\beither\b|两|双|\bsides\b/i;
const notSide=/\b(?:all right|right now|right away|right after|right before|right at|right when|right then|right here|right there|alright)\b/gi;
function sideIn(raw){
 const text=String(raw).replace(notSide,' ');
 const l=leftWord.test(text),r=rightWord.test(text);
 if(bothWord.test(text)||(l&&r))return 'both';
 return l?'left':r?'right':'';
}
function ignorable(spec,raw,index,end){
 const before=raw.slice(Math.max(0,index-14),index),after=raw.slice(end,end+10);
 if(spec.key==='back')return /(?:came|come|comes|coming|going|go|goes|went|get|got|getting|is|was|been|be|are|bring|brought|call|called|hit|held|hold|feel|felt|pain|it)\s+$/i.test(before)||/^\s+(?:to|on|in|at|later|again|now|soon|after|from|up)\b/i.test(after);
 if(spec.key==='hand')return /\bother\s+$/i.test(before)||/^\s+(?:in|over|out)\b/i.test(after);
 return false;
}
function parse(text){
 const raw=String(text||''),found=[];
 for(const spec of pattern)for(const m of raw.matchAll(spec.re))if(!ignorable(spec,raw,m.index,m.index+m[0].length))found.push({spec,index:m.index,end:m.index+m[0].length,text:m[0]});
 found.sort((a,b)=>(b.end-b.index)-(a.end-a.index));
 const chosen=[];for(const f of found)if(!chosen.some(c=>f.index<c.end&&f.end>c.index))chosen.push(f);
 chosen.sort((a,b)=>a.index-b.index);
 const regionsOut=new Set(),unsided=[];let explicit=false;
 chosen.forEach((f,i)=>{
  const prevEnd=i?chosen[i-1].end:0,nextStart=i<chosen.length-1?chosen[i+1].index:raw.length;
  const clauseStart=Math.max(prevEnd,raw.slice(0,f.index).search(/[^,.;，。；!?]*$/)),before=raw.slice(Math.max(clauseStart,f.index-30),f.index);
  const afterRaw=raw.slice(f.end,Math.min(nextStart,f.end+26)),after=afterRaw.split(/[,.;，。；!?]/)[0];
  let side=sideIn(f.text)||sideIn(before);
  if(!side&&/\b(?:on|in|at)\b[^.]{0,12}\b(?:left|right|both)\b|\bboth sides\b|(?:左|右|两)(?:边|侧)/i.test(after))side=sideIn(after);
  if(!side&&plural.test(f.text.trim()))side='both';
  const spec=f.spec;
  if(spec.fixed&&!spec.ids){spec.fixed.forEach(id=>regionsOut.add(id));explicit=true;return;}
  if(spec.key==='headBack'){regionsOut.add('headBack');explicit=true;return;}
  if(spec.key==='neckBack'){regionsOut.add('neckBack');explicit=true;return;}
  if(!side&&spec.both)side='both';else if(side)explicit=true;
  if(!side&&spec.optionalSide){spec.fixed.forEach(id=>regionsOut.add(id));return;}
  if(!side){if(!unsided.some(u=>u.key===spec.key))unsided.push({key:spec.key,label:labelOfKey[spec.key]||spec.key});return;}
  for(const s of side==='both'?['left','right']:[side])spec.ids(s).forEach(id=>regionsOut.add(id));
 });
 return {regions:clean([...regionsOut]),unsided,explicit};
}
function regionsFor(key,side){
 const spec=pattern.find(p=>p.key===key);if(!spec||!spec.ids)return [];
 return clean((side==='both'?['left','right']:[side]).flatMap(s=>spec.ids(s)));
}
const defaults={headache:'headache',backPain:'back pain',abdominalPain:'abdominal pain',chestPain:'chest pain',breastTenderness:'breast'};
function forSymptom(id,text){
 const typed=parse(text);
 if(typed.regions.length||typed.unsided.length)return {regions:typed.regions,unsided:typed.unsided,inferred:!typed.explicit};
 if(defaults[id])return {...parse(defaults[id]),inferred:true};
 return {regions:[],unsided:[],inferred:false};
}
function eligible(id,symptoms){const meta=symptoms&&symptoms[id];return !!(meta&&meta.painSite)||['pain','headache','chestPain','abdominalPain','swelling','numbness','handFoot','backPain','breastTenderness','skin','drySkin'].includes(id);}
function stageHTML(sites){return `<div class="bm-figures">${figureSVG('front',sites)}${figureSVG('back',sites)}</div>`;}
const BRUSHES=[['Small',0.035],['Medium',0.055],['Large',0.085]];
function cleanMarks(list){
 return (Array.isArray(list)?list:[]).filter(m=>m&&[m.x,m.y,m.z,m.r].every(Number.isFinite)&&typeof m.kind==='string'&&m.r>0&&m.r<0.2).slice(0,400).map(m=>({x:m.x,y:m.y,z:m.z,r:m.r,kind:m.kind,region:regions[m.region]?m.region:'',...(Number.isFinite(m.g)?{g:m.g}:{})}));
}
function markLabel(m){return m.region&&regions[m.region]?regions[m.region].label:'Marked spot';}
function describeMarks(marks){return [...new Set(cleanMarks(marks).map(markLabel))].join('; ');}
function statusHTML(entry){
 const sites=clean(entry.sites),marks=cleanMarks(entry.marks),unsided=Array.isArray(entry.siteUnsided)?entry.siteUnsided:[];
 const chips=(entry.siteSource==='marks'?[]:groupLabels(sites)).map(c=>`<span class="bm-chip">${esc(c)}</span>`).concat([...new Set(marks.map(m=>m.region||''))].map(rg=>{const label=rg&&regions[rg]?regions[rg].label:'Marked spot';return `<span class="bm-chip bm-chip-spot">${esc(label)} · marked <button type="button" class="bm-chip-x" data-bm-region-remove="${esc(rg)}" aria-label="Remove the marks on ${esc(label)}">×</button></span>`;}));
 const sidePrompts=unsided.map(u=>`<div class="bm-side-prompt" role="group" aria-label="Which side is your ${esc(u.label)}?"><span>Which side is your ${esc(u.label)}?</span> ${['left','right','both'].map(s=>`<button type="button" class="bm-side-button" data-bm-part="${u.key}" data-bm-side="${s}">${s==='both'?'Both sides':s.charAt(0).toUpperCase()+s.slice(1)}</button>`).join('')}</div>`).join('');
 const note=entry.siteSource==='inferred'&&sites.length?'<p class="tiny bm-inferred">Marked from the symptom name. Tap the body to mark the exact spot.</p>':entry.siteSource==='words'&&sites.length?'<p class="tiny bm-inferred">Marked from what you said. Tap the body to mark the exact spot.</p>':'';
 return `${sidePrompts}<div class="bm-selected" aria-live="polite">${chips.length?chips.join(''):'<span class="tiny">No place marked yet.</span>'}${chips.length?' <button type="button" class="text-button" data-bm-clear="1">Clear</button>':''}</div>${note}`;
}
function widgetHTML(entry,index){
 const sites=clean(entry.sites);
 const filled=sites.length||cleanMarks(entry.marks).length;
 return `<details class="bm-fold" data-bm-fold="${index}"${filled?' open':''}><summary>Show where on the body <span class="tiny">(optional)</span></summary><div class="body-map" data-bodymap="${index}"><p class="rating-label">Where did you feel it? <span class="tiny bm-help-3d" hidden>Drag on the body to shade where it hurts; switch to Eraser to rub out part of it. Drag the empty space beside the body (or use ◀ ▶) to turn it. Undo takes back a stroke.</span><span class="tiny bm-help-flat">Tap the body.</span> <span class="tiny">Left and right are your own.</span></p><div class="bm-tools"><span class="bm-3d-tools" hidden><span class="bm-modes" role="group" aria-label="What dragging does"><button type="button" class="bm-tool" data-bm-tool="mark" aria-pressed="true">Paint</button><button type="button" class="bm-tool" data-bm-tool="erase" aria-pressed="false">Eraser</button><button type="button" class="bm-tool" data-bm-tool="turn" aria-pressed="false">Turn</button></span><button type="button" class="bm-tool" data-bm-undo>Undo</button><button type="button" class="bm-tool" data-bm-turn="-45" aria-label="Turn the body left">◀</button><button type="button" class="bm-tool" data-bm-turn-to="0">Front</button><button type="button" class="bm-tool" data-bm-turn-to="180">Back</button><button type="button" class="bm-tool" data-bm-turn="45" aria-label="Turn the body right">▶</button></span><button type="button" class="bm-tool bm-mode" data-bm-mode hidden>Use flat map</button></div><div class="bm-brush" role="group" aria-label="Spot size" hidden><span class="tiny">Spot size</span> ${BRUSHES.map(([n,r])=>`<button type="button" class="bm-tool bm-brush-button" data-bm-brush="${r}" aria-pressed="false">${n}</button>`).join('')}</div><div class="bm-stage">${stageHTML(sites)}</div><div class="bm-status">${statusHTML(entry)}</div></div></div></details>`;
}
const api={parts,regions,parse,regionsFor,forSymptom,eligible,describe,describeMarks,cleanMarks,BRUSHES,toggle,clean,widgetHTML,stageHTML,statusHTML,figureSVG};
root.BetweenwellBodyMap=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
