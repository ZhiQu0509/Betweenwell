(function(root){
'use strict';
const K=root.BreastKnowledge||(typeof require==='function'?require('./breast-knowledge.js'):null);
const norm=x=>String(x||'').replace(/[’‘]/g,"'").toLowerCase();
function withoutMedicineNames(text){let output=String(text);const names=K.matchMedicines(text);for(const m of names.sort((a,b)=>b.index-a.index))output=output.slice(0,m.index)+' '.repeat(m.end-m.index)+output.slice(m.end);if(names.length)output=output.replace(/\bfor (?:my |a |the )?(?:headaches?|nausea|pain|sleep|anxiety|constipation|diarrhea)[.!]?\s*$/i,'');return output.replace(/(?:anti[- ]?)?(?:nausea|pain|sleep|headache|anxiety|diarrhea|constipation|cough) (?:medicine|medication|pills?)/gi,'medicine').replace(/止吐药|止痛药|安眠药/g,'药');}
function informationOnly(text){return /^(?:what )?if\b|\b(?:leaflet|instructions?|handout|label)\b.{0,35}\b(?:says?|mentions?|lists?)\b|\b(?:may|might|could) (?:cause|get|have|feel|develop|experience)\b|\bis (?:used|prescribed) for\b/i.test(text);}
function clauses(sentence,{timeOfDay,affirmed,normalize,fallbackTime=''}){
 const parts=sentence.split(/\s+(?:and(?!\s+(?:needles|foot)\b)|but|then)\s+|[，,]|然后|但是|后来/).filter(Boolean),out=[];
 let at=0,time=fallbackTime,negativeCarry=false,infoCarry=false;
 for(const text of parts){const start=sentence.indexOf(text,at),between=sentence.slice(at,start);at=start+text.length;
  if(/\bbut\b|但是|不过/.test(between)||/^\s*(?:i\b|my\b|we\b|我|然后|后来)/i.test(text))negativeCarry=false;
  if(/\bbut\b|但是|不过/.test(between)||/^\s*(?:i (?:have|had|feel|felt|noticed)|我(?:有|感觉|觉得))/i.test(text))infoCarry=false;
  const described=normalize(withoutMedicineNames(text)),info=informationOnly(text)||infoCarry;infoCarry=info;
  const candidates=Object.entries(K.symptomPatterns).filter(([,re])=>re.test(described));
  let ids=info?[]:candidates.filter(([,re])=>affirmed(described,re)).map(([id])=>id);
  if(negativeCarry)ids=[];
  if(candidates.length&&!ids.length&&/\b(?:no|not|without|never|haven't|didn't|don't|denies)\b|没有|没|不/.test(described))negativeCarry=true;
  if(ids.some(id=>K.symptoms[id].painSite||['mouth','skin','handFoot','injectionSite','swallowing','urinationPain'].includes(id)))ids=ids.filter(id=>id!=='pain');
  if(ids.includes('breastTenderness')||ids.includes('injectionSite')||ids.includes('bloating'))ids=ids.filter(id=>id!=='swelling');
  time=timeOfDay(text)||time;
  out.push({text,start,end:at,time,ids,candidates:candidates.map(([id])=>id),informationOnly:info});
 }
 return out;
}
function statusOf(text){const original=norm(text);if(/\bforgot(?:ten)?\s+(?:whether|if)\b|\b(?:cannot|can't|do not|don't) remember (?:whether|if)\b|忘(?:记)?(?:了)?是否/i.test(original))return 'Not sure';const t=original.replace(/\b(?:did not|didn't|have not|haven't|had not|hadn't|never)\s+(?:ever\s+)?(?:forget|forgotten)\b|没有忘|没忘/gi,'remembered');return /did not take|didn't take|haven't taken|have not taken|missed|skipped|forgot|not taken|没吃|漏服|忘记|没有服/i.test(t)?'Not taken':/will take|going to take|plan to take|tomorrow|明天|打算|准备服/i.test(t)?'Planned':/\b(?:took|taken|received|taking|used)\b|\b(?:was given|had (?:an? )?(?:infusion of )?)\b|吃了|服了|注射了|用了/i.test(t)?'Taken':/\b(?:take|medicine|medication|pill|tablet|prescribed)\b|服药|药/i.test(t)?'Question about instructions':'';}
function doseAt(sentence,mention,next){
 const tail=sentence.slice(mention.end,Math.min(next?.index??sentence.length,mention.end+45));
 const before=sentence.slice(Math.max(0,mention.index-30),mention.index);
 const dose='(\\d+(?:\\.\\d+)?\\s*(?:mg|mcg|µg|μg|g|ml|mL|tablets?|capsules?|pills?|毫克|片|粒))';
 return (tail.match(new RegExp('^\\s*(?:at |of |: )?'+dose+'(?=\\s|[.,;。；，]|$)','i'))||before.match(new RegExp(dose+'\\s*(?:of )?$','i'))||[])[1]||'';
}
function medicines(sentence,scopes,timeOfDay){
 const mentions=K.matchMedicines(sentence),entries=[];let priorStatus='';
 for(let i=0;i<mentions.length;i++){
  const m=mentions[i],scope=scopes.find(s=>m.index>=s.start&&m.index<s.end)||{text:sentence,time:timeOfDay(sentence)};
  const explicit=statusOf(scope.text),status=explicit||(!/^\s*(?:i\b|my\b|we\b|我)/i.test(scope.text)?priorStatus:'');
  if(!status)continue;priorStatus=status;
  entries.push({medicineId:m.medicine.id,name:m.medicine.name,reportedName:m.reportedName,status,time:scope.time||'Time not recorded',dose:doseAt(sentence,m,mentions[i+1]),note:sentence.trim(),verifiedName:true});
 }
 if(!mentions.length&&/\b(?:took|taken|take|taking|received|missed|skipped)\b|吃了|服了|服药|漏服|没吃/i.test(sentence)){
  if(/\b(?:nausea|anti-nausea) medicine\b|止吐药/i.test(sentence))entries.push({name:'Prescribed nausea medicine',status:statusOf(sentence)||'Question about instructions',time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim()});
  else if(/\b(?:medicine|medication|pills?|tablets?)\b|药/i.test(sentence)){
   const name=sentence.match(/(?:medicine|medication|pill|tablet)\s+(?:called|named)\s+([a-z][a-z0-9-]*(?:\s+[a-z][a-z0-9-]*){0,3})/i)?.[1]?.split(/\b(?:this|in|at|with|for|after|before|today|yesterday|tonight)\b/i)[0].trim();
   entries.push({name:name||'Medicine — name not given',status:statusOf(sentence)||'Question about instructions',time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim(),...(name?{needsNameCheck:true,verifiedName:false}:{})});
  }else{
   const tail=(sentence.match(/\b(?:took|taken|take|taking|received|missed|skipped)\s+(?:my |the |a |an )?(.+)/i)?.[1]||'').replace(/^\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|tablets?|pills?)\s*(?:of )?/i,'');
   const name=tail.split(/\b(?:this|in|at|with|for|after|before|and|but|because|today|yesterday|tonight|morning|evening)\b|[,.;]|\d/i)[0].trim();
   if(/^[a-z][a-z0-9-]*(?: [a-z][a-z0-9-]*){0,3}$/i.test(name)&&!/^(?:it|them|that|those|this|these|anything|nothing|something|one|two)(?:\s|$)/i.test(name)&&!/\b(?:nap|rest|break|walk|shower|bath|food|meal|toast|soup|rice|water|tea|coffee|breakfast|lunch|dinner)\b/i.test(name))entries.push({name,status:statusOf(sentence)||'Question about instructions',time:timeOfDay(sentence)||'Time not recorded',note:sentence.trim(),needsNameCheck:true,verifiedName:false});
  }
 }
 // A second, unfamiliar name must not disappear because the first drug matched.
 if(mentions.length)for(const scope of scopes){
  if(mentions.some(m=>m.index<scope.end&&m.end>scope.start)||scope.ids.length||scope.informationOnly)continue;
  const explicit=scope.text.match(/\b(?:took|taken|take|taking|received|missed|skipped)\s+(?:my |the |a |an )?(.+)/i);
  const previous=entries.filter(e=>e.verifiedName).at(-1);
  if(!explicit&&!previous)continue;
  const tail=(explicit?.[1]||scope.text.trim()).replace(/^\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|tablets?|pills?)\s*(?:of )?/i,'');
  const name=tail.split(/\b(?:this|in|at|with|for|after|before|today|yesterday|tonight|morning|evening)\b|[,.;]|\d/i)[0].trim();
  if(/^[a-z][a-z0-9-]*$/i.test(name)&&!/^(?:it|them|that|those|this|these|anything|nothing|something|one|two)$/i.test(name)&&!/^(?:nap|rest|break|walk|shower|bath|food|meal|toast|soup|rice|water|tea|coffee|breakfast|lunch|dinner|felt|feel|ate|drank|slept|napped|later|once|twice)$/i.test(name))entries.push({name,status:statusOf(scope.text)||previous?.status||'Question about instructions',time:scope.time||'Time not recorded',dose:scope.text.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|tablets?|pills?)\b/i)?.[0]||'',note:sentence.trim(),needsNameCheck:true,verifiedName:false});
 }
 for(const entry of entries)if(!entry.verifiedName&&!entry.dose)entry.dose=entry.note.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|tablets?|pills?)\b/i)?.[0]||'';
 return entries;
}
function unresolved(scope){
 const t=norm(scope.text).replace(/^\s*(?:(?:in the |this )?(?:morning|afternoon|evening)|today|yesterday)\s*,?\s*/,'');
 if(scope.ids.length||scope.candidates.length||scope.informationOnly||K.matchMedicines(scope.text).length)return false;
 if(!/^(?:i (?:feel|felt|have|had|am having|noticed|developed)|i'm (?:feeling|having)|my\b|我(?:觉得|感觉|有|今天|昨天))/i.test(t))return false;
 return !/\b(?:better|fine|okay|ok|good|normal|question|concern|ate|eat|eaten|drank|drink|sleep|slept|nap|rest|medicine|medication|pill|tablet|breakfast|lunch|dinner|meal|food|toast|soup|rice|oatmeal|water|tea|dose|appointment)\b|好点|好多|好很多|吃了|喝了|睡了|药|没事/.test(t);
}
const api={clauses,medicines,unresolved,withoutMedicineNames,informationOnly};root.BetweenwellRecordLanguage=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
