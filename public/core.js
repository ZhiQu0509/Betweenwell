(function(root){
'use strict';
const DEMO_DATE='2026-11-25';
const SYMPTOMS={vomiting:'Vomiting',nausea:'Nausea',fatigue:'Tiredness',numbness:'Numbness or tingling',skin:'Skin discomfort',pain:'Pain or discomfort',bowel:'Bowel changes',sleep:'Sleep difficulty',mood:'Mood or worry',other:'Another concern'};
const SOURCES={nausea:{title:'NCI · Nausea and vomiting',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/nausea-vomiting'},fatigue:{title:'NCI · Fatigue and cancer treatment',url:'https://www.cancer.gov/about-cancer/treatment/side-effects/fatigue'},radiation:{title:'NCI · Radiation therapy side effects',url:'https://www.cancer.gov/about-cancer/treatment/types/radiation-therapy/side-effects'}};
const PLANS={
chemo:{name:"Alex’s home-care notes",source:'Sample care instructions · Fictional patient',text:`Alex’s home-care notes\nLatest chemotherapy treatment: November 23, 2026.\n\nRecord changes\nMake a short note when you notice a new symptom or a change in how you feel. Include when it happened and how it affected your day. If you vomit, record how many times. If eating or drinking becomes difficult, describe what changed.\n\nMedicines\nFollow the medication instructions supplied by your oncology team. Keep the medicine name and its label available. If you are unsure when or how to take a medicine, write down the question and contact your team for clarification.\n\nDaily activities\nRecord whether tiredness, discomfort, or numbness makes your usual activities harder. Describe an activity that matters to you. You can also note what help you needed.\n\nMeasurements and appointments\nFollow your team’s instructions for any home measurements. Record the value and unit when you take a measurement. Keep your next appointment and clinic contact details together.\n\nGetting help\nFollow the contact instructions your clinic gave you. Keep questions that remain unanswered so you can discuss them with your care team.`},
radio:{name:"Alex’s radiation care notes",source:'Sample care instructions · Fictional patient',text:`Alex’s radiation care notes\nRadiotherapy to the breast area. Example progress: session 7 of 15.\n\nRecord skin changes\nTell your team about changes in the treated area. Describe soreness, irritation, swelling, or other changes in your own words. Note when they began and whether clothing or usual activities make you uncomfortable.\n\nSkin care\nUse the skin-care instructions and products recommended by your radiation team. Keep the original instructions available. If you are unsure which product to use or how to use it, keep that question for your team.\n\nRecord tiredness\nMake a short note if tiredness changes your routine. Include any activities you put off, extra breaks you needed, or help you received. Your experience may change as treatment continues.\n\nTreatment schedule\nKeep your treatment schedule and clinic contact information together. Bring questions and recent changes to your conversations with the team.\n\nGetting help\nFollow your clinic’s instructions about when and how to contact them. If an instruction is unclear, save the question with the relevant part of this document.`}
};
const EXAMPLES={chemo:'I vomited twice last night. I ate less than usual today, and I did not take my nausea medicine because I’m not sure when to take it.',radio:'The skin on my chest feels sore today. My shirt rubs against it. I’m more tired and took extra breaks.'};
const words={zero:0,none:0,once:1,one:1,twice:2,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,十一:11,十二:12,零:0,一:1,两:2,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
function countValue(x){const n=String(x).trim().toLowerCase();if(Object.hasOwn(words,n))return words[n];if(/^十[一二三四五六七八九]$/.test(n))return 10+words[n[1]];if(/^[二三四五六七八九]十[一二三四五六七八九]?$/.test(n))return words[n[0]]*10+(words[n[2]]||0);return Number(n);}
function normal(text){return String(text||'').replace(/[’‘]/g,"'").replace(/，/g,',').toLowerCase();}
function positiveMatch(description,re){return [...description.matchAll(new RegExp(re.source,'g'))].some(m=>{const before=description.slice(Math.max(0,m.index-80),m.index).split(/[.!?;。！？；]|\bbut\b|但是|不过|但/).pop();return !/\b(?:no|not|never|without|deny|denies|haven't|hasn't|didn't|don't|wasn't|isn't|aren't)\b(?:\s+[a-z']+){0,5}\s*$/.test(before)&&!/(?:没有|没再|没|并无|不再|不|无)[^,，。；！？]{0,4}$/.test(before);});}
const symptomPatterns={vomiting:/\b(vomit\w*|threw up|throwing up|throw up)\b|呕吐|(?<!想)(?<!要)吐(?:了|过|得|出|\s*(?:\d+|[零一二两三四五六七八九十]+)\s*次)/,nausea:/\b(nause\w*|queasy|feel(?:ing)? sick|felt sick)\b|恶心|想吐|反胃/,fatigue:/\b(tired\w*|fatigue\w*|exhaust\w*|extra breaks|worn out)\b|疲劳|疲倦|乏力|很累|太累|更累|累了/,numbness:/\b(numb\w*|tingl\w*|pins and needles)\b|麻木|发麻|手麻|脚麻|刺麻/,skin:/\b(skin|rash|redness|itch\w*)\b|\bshirt\b.*\b(rub|sore)|皮肤|皮疹|红疹|瘙痒/,pain:/\b(pain\w*|sore\w*|hurt\w*)\b|疼痛|很疼|疼了|酸痛/,bowel:/\b(diarrh\w*|constipat\w*|bowel)\b|腹泻|拉肚子|便秘/,sleep:/\b(can't sleep|couldn't sleep|trouble sleeping|slept poorly|sleep difficulty)\b|睡不着|失眠|睡不好/,mood:/\b(anxious|worried|sad|overwhelmed|anxiety)\b|焦虑|担心|难过|情绪低落/};
function extract(text,mode){
 const normalized=normal(text);
 const description=normalized.replace(/(?:anti[- ]?)?(?:nausea|pain|sleep)\s+(?:medicine|medication|pill|tablet)s?/g,'medicine').replace(/止吐药|止痛药|安眠药|抗恶心药/g,'药');
 const symptoms=[],negatedSymptoms=[];
 for(const [id,re] of Object.entries(symptomPatterns)){if(id==='pain'&&symptoms.includes('skin'))continue;if(positiveMatch(description,re))symptoms.push(id);else if(re.test(description))negatedSymptoms.push(id);}
 if(!symptoms.length)symptoms.push('other');
 let count='';
 const m=description.match(/(?:vomit\w*|threw up|throwing up|throw up)\s+(\d+|zero|once|twice|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s+times?)?/)||description.match(/(\d+|once|twice|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:episodes? of vomiting|times?\s+(?:of vomiting|last night|today))/)||description.match(/(?:呕吐|吐)(?:了|过)?\s*(\d+|[零一二两三四五六七八九十]+)\s*(?:次|回)/);
 if(m&&symptoms.includes('vomiting'))count=String(countValue(m[1]));
 const today=/\btoday\b|今天/.test(normalized),lastNight=/\blast night\b|昨晚|昨天晚上/.test(normalized),yesterday=/\byesterday\b|昨天/.test(normalized);
 let timing=lastNight?(today?'Last night and today':'Last night'):yesterday?(today?'Yesterday and today':'Yesterday'):today?'Today':/\bthis morning\b|今早|今天早上/.test(normalized)?'This morning':/\bthis afternoon\b|今天下午/.test(normalized)?'This afternoon':'';
 let eating=/\b(could(?:n't| not) eat|unable to eat|nothing to eat)\b|吃不下|无法进食|不能吃东西/.test(normalized)?'Could not eat':/\b(ate less|eating less|barely ate|hardly ate|few bites|skipped lunch|did not eat lunch|not much to eat)\b|吃得少|吃的少|少吃|吃了几口|吃得比平时少/.test(normalized)?'Ate less than usual':/\b(ate as usual|eating normally|ate normally|eating as usual)\b|吃饭正常|正常吃饭|和平时一样吃|吃得正常/.test(normalized)?'Ate as usual':'';
 let drinking=/\b(could(?:n't| not) drink|can't drink|unable to drink)\b|喝不下|无法喝水|不能喝水/.test(normalized)?'Could not drink':/\b(drank less|drinking less|less water|few sips|hardly drank|barely drank)\b|喝得少|喝的少|喝水少|只喝了几口|喝得比平时少/.test(normalized)?'Drank less than usual':/\b(drank as usual|drinking normally|drank normally|drinking as usual)\b|喝水正常|正常喝水|喝得正常|喝水和平时一样/.test(normalized)?'Drank as usual':'';
 let activity=/\b(extra breaks|more breaks|needed to rest more)\b|多休息|休息了几次|休息得更多/.test(normalized)?'Needed more breaks':/\b(put .* off|postponed .*activit|couldn't do my usual|could not do my usual)\b|推迟了|没做平时|没能做平时/.test(normalized)?'Put some activities off':/\b(harder.*but.*managed|without help|managed on my own|managed without help)\b|费劲.*自己|困难.*自己|自己能完成/.test(normalized)?'Harder, but I managed':/\b(needed help|need help|someone helped)\b|需要帮忙|需要别人帮|别人帮我/.test(normalized)?'Needed help':/\b(usual activities.*(?:normal|same)|managed my usual|no change to my activities)\b|日常活动正常|日常生活没有影响|活动和平时一样/.test(normalized)?'No change':'';
 let dailyNote=symptoms.includes('skin')&&/(?:shirt|clothing)[^.!?]{0,30}(?:rubs?|hurt|uncomfortable)|(?:sore|uncomfortable)[^.!?]{0,30}(?:shirt|clothing)|衣服.*(?:摩擦|疼|不舒服)/.test(normalized)?'Clothing felt uncomfortable':symptoms.includes('numbness')&&/(?:getting dressed|dressing|buttoning)[^.!?]{0,25}(?:took longer|was difficult|was hard|is difficult|is hard)|(?:穿衣|扣扣子).*(?:困难|费劲|慢)/.test(normalized)?'Getting dressed was difficult':'';
 let sleepImpact=/\b(sleep was normal|slept as usual|sleep was unchanged|did not affect my sleep|didn't affect my sleep)\b|睡眠没有影响|没影响睡眠|睡得正常|睡觉正常/.test(normalized)?'No change':/\b(woke up more|waking up more|woke more often)\b|醒了好几次|更容易醒|经常醒/.test(normalized)?'Woke up more often':/\b(slept much less|much less sleep)\b|睡得很少|睡得少了很多/.test(normalized)?'Slept much less':/\b(couldn't sleep|could not sleep|can't sleep)\b|睡不着/.test(normalized)?'Could not sleep':'';
 let severity='',severityTarget='';
 const levels=[['Very severe',/\bvery severe\b|非常严重|极其严重/],['Severe',/(?<!very )\bsevere\b|(?<!非常)(?<!极其)严重/],['Moderate',/\bmoderate(?:ly)?\b|中等程度|中度/],['Mild',/\bmild(?:ly)?\b|轻度|轻微/]];
 const stated=levels.filter(([,re])=>positiveMatch(normalized,re));
 if(stated.length===1){severity=stated[0][0];const real=symptoms.filter(s=>s!=='other');severityTarget=real.length===1?real[0]:'overall';}
 let medStatus='',medReason='',question='';
 const missed=/\b(did(?:n't| not) take|have(?:n't| not) taken|missed|skipped)\b[^.!?]{0,65}\b(medicine|medication|pill|tablet)\b|(?:没吃|没服|漏服|忘了吃|忘记吃).{0,12}药/.test(normalized);
 if(missed){medStatus='Not taken';
  if(/not sure|unsure|don't know|didn't know|unclear|confus|不确定|不知道|不清楚/.test(normalized)){medReason='Unsure about the instructions';const medicine=/nausea\s+(?:medicine|medication|pill)|止吐药/.test(normalized)?'my nausea medicine':'this medicine';question=/food|empty stomach|空腹|吃饭/.test(normalized)?'Can I take '+medicine+' without food?':'When should I take '+medicine+'?';}
  else if(/forgot|忘/.test(normalized))medReason='Forgot';else if(/did not have|didn't have|ran out|药没了|没有药/.test(normalized))medReason='Did not have the medicine';
 }else if(/\b(took|taken)\s+(?:my |the )?(?:nausea |anti-nausea )?(?:medicine|medication|pill)|(?:吃了|服了|已经吃|已服).{0,10}药/.test(normalized))medStatus='Taken';
 const hours=normalized.match(/slept\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:hours?|hrs?)/)||normalized.match(/睡(?:了)?\s*(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*(?:个)?小时/);
 const temp=normalized.match(/(?:temperature|temp|体温)\s*(?:was|is|of|:|是|为)?\s*(\d+(?:\.\d+)?)\s*(°?\s*[cf]|摄氏度|华氏度|度)?/);
 const unit=temp?.[2]?(/摄氏|^度$/.test(temp[2])?'C':/华氏/.test(temp[2])?'F':temp[2].replace(/\s/g,'').toUpperCase()):'';
 const waterMatch=String(text||'').match(/(?:drank|drink|drinking|had)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(cups?|glasses?|bottles?|mL|ml|liters?|litres?|L)\s*(?:of\s+)?water\b/i)||String(text||'').match(/(?:喝(?:了)?|饮了)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(杯|瓶|毫升|mL|ml|升|L)\s*水/i)||String(text||'').match(/(?:water|饮水量|饮水|喝水量|喝水)\s*[:：]?\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(cups?|glasses?|bottles?|mL|ml|liters?|litres?|L|杯|瓶|毫升|升)/i);
 const quantityIsAffirmed=m=>m&&!/\b(?:not|no|never|didn't|don't|haven't)\b(?:\s+[a-z']+){0,2}\s*$/.test(normal(text).slice(Math.max(0,m.index-35),m.index))&&!/(?:没有|没|不)[^,，。；！？]{0,3}$/.test(normal(text).slice(Math.max(0,m.index-12),m.index));
 const water=quantityIsAffirmed(waterMatch)?countValue(waterMatch[1])+' '+waterMatch[2]:'';
 const stepMatch=String(text||'').match(/(?:walked\s+)?([\d,]+)\s*(steps?)\b/i)||String(text||'').match(/(?:走(?:了)?)?\s*([\d,]+|[零一二两三四五六七八九十]+)\s*(步)/);
 const steps=quantityIsAffirmed(stepMatch)?(Number.isFinite(countValue(stepMatch[1].replace(/,/g,'')))?countValue(stepMatch[1].replace(/,/g,''))+' '+stepMatch[2]:''):'';
 const mealNotes=String(text||'').split(/\n+|(?<=[.!?])\s+(?=[A-Z])|[。！？;；]/).map(s=>s.trim()).filter(s=>/\b(?:breakfast|lunch|dinner)\b|早餐|午餐|晚餐|早饭|午饭|晚饭/i.test(s)).join(' ');
 return {symptoms,negatedSymptoms,timing,count,severity,severityTarget,eating,drinking,water,steps,mealNotes,activity,dailyNote,sleepImpact,medStatus,medReason,question,sleep:hours?countValue(hours[1])+' hours':'',temperature:temp?temp[1]+(unit?' '+unit:' (unit not specified)'):'',change:'',original:String(text||''),mode,date:DEMO_DATE};
}
function mergeDraft(existing,text,mode){
 const incoming=extract(text,mode||existing?.mode||'chemo');
 if(!existing)return incoming;
 if(incoming.mealNotes&&existing.mealNotes&&incoming.mealNotes!==existing.mealNotes&&!incoming.mealNotes.includes(existing.mealNotes))incoming.mealNotes=existing.mealNotes+' '+incoming.mealNotes;
 if(!/^(?:actually|correction|no[, ]|其实|不对|应该)/i.test(String(text).trim())&&incoming.timing&&existing.timing&&incoming.timing!==existing.timing){const times=existing.timing+' '+incoming.timing;if(/last night/i.test(times)&&/today/i.test(times))incoming.timing='Last night and today';else if(/yesterday/i.test(times)&&/today/i.test(times))incoming.timing='Yesterday and today';}
 const next={...existing,symptoms:[...existing.symptoms],answeredFields:[...(existing.answeredFields||[])]};
 const correction=normal(text).match(/^(?:actually[, ]*|no[, ]+|correction[, :]*|make that |it was |it is |其实(?:是)?|不对[，, ]*|应该是)\s*(\d+|once|twice|one|two|three|four|five|six|[零一二两三四五六七八九十]+)\s*(?:times?|episodes?|次|回)(?=$|[.!。！]|[,，]\s*(?:not\b|不是))/)||normal(text).match(/^(\d+|once|twice|one|two|three|four|five|six|[零一二两三四五六七八九十]+)\s*(?:times?|episodes?|次|回)[,，]?\s*(?:not\b|不是)/);
 if(correction&&existing.symptoms.includes('vomiting'))incoming.count=String(countValue(correction[1]));
 for(const [key,value] of Object.entries(incoming)){if(['symptoms','negatedSymptoms','original','mode','date'].includes(key)||value===''||value==null)continue;next[key]=value;}
 const denied=new Set(incoming.negatedSymptoms||[]);
 next.symptoms=[...new Set([...next.symptoms.filter(s=>s!=='other'&&!denied.has(s)),...incoming.symptoms.filter(s=>s!=='other')])];
 if(!next.symptoms.length)next.symptoms=['other'];
 if(denied.has('vomiting')&&!next.symptoms.includes('vomiting'))next.count='';
 if(denied.has('skin')&&!next.symptoms.includes('skin'))next.sleepImpact='';
 next.negatedSymptoms=[...denied];
 const addition=String(text||'').trim();next.original=addition&&addition!==existing.original?[existing.original,addition].filter(Boolean).join('\n'):existing.original||addition;
 return next;
}
function answerFollowUp(existing,q,text){
 const draft=mergeDraft(existing,text,existing.mode),n=normal(text).trim();
 let value='';const key=typeof q==='string'?q:q.key;
 const unsure=/^(?:i(?:'m| am)? (?:not sure|don't know)|not sure|don't know|unsure|skip(?: for now)?|不知道|不确定|记不清|跳过)[.!。！]?$/i.test(n);
 if(unsure){draft.answeredFields=[...new Set([...(draft.answeredFields||[]),key])];if(key!=='count')draft[key]="I’m not sure";return {draft,understood:true};}
 if(key==='count'){
  const m=n.match(/^(?:(?:actually[, ]*|no[, ]+|correction[, :]*|make that |it was |it is |其实(?:是)?|不对[，, ]*|应该是)\s*)?(\d+|zero|none|once|twice|one|two|three|four|five|six|seven|eight|nine|ten|[零一二两三四五六七八九十]+)(?:\s*(?:times?|episodes?|次|回))?[.!。！]?$/)||n.match(/(?:about|around|大概|约)\s*(\d+|once|twice|one|two|three|four|five|six|[一二两三四五六七八九十]+)(?:\s*(?:times?|次))?/);
  if(m&&Number.isFinite(countValue(m[1])))value=String(countValue(m[1]));else value=draft.count!==existing.count?draft.count:'';
 }else if(key==='timing')value=draft.timing!==existing.timing?draft.timing:/\b(?:this morning|morning)\b|早上|今早/.test(n)?'This morning':/afternoon|下午/.test(n)?'This afternoon':/last night|昨晚/.test(n)?'Last night':/yesterday|昨天/.test(n)?'Yesterday':/today|今天/.test(n)?'Today':'';
 else if(key==='drinking')value=draft.drinking!==existing.drinking?draft.drinking:/\b(?:normal|normally|same|as usual)\b|正常|和平时一样|没变化/.test(n)?'Drank as usual':/\b(?:less|less than usual|a few sips|few sips|a little less)\b|少|几口/.test(n)?'Drank less than usual':/couldn't|could not|can't|cannot|喝不下|不能喝/.test(n)?'Could not drink':'';
 else if(key==='activity')value=draft.activity!==existing.activity?draft.activity:/\bno change\b|\bas usual\b|和平时一样|没影响|没有影响|正常/.test(n)?'No change':/\b(?:more breaks|extra breaks|rest more)\b|休息/.test(n)?'Needed more breaks':/\b(?:put.*off|postponed)\b|推迟|没做/.test(n)?'Put some activities off':/\b(?:managed|on my own|without help)\b|自己/.test(n)?'Harder, but I managed':/\b(?:needed help|need help|helped me)\b|帮忙|帮助/.test(n)?'Needed help':/\b(?:couldn't do it|could not do it|couldn't manage)\b|做不了|不能做/.test(n)?'Could not do it':/not relevant|不适用/.test(n)?'Not relevant to me':'';
 else if(key==='sleepImpact')value=draft.sleepImpact!==existing.sleepImpact?draft.sleepImpact:/\b(?:no|no change|normal|same|as usual)\b|没有|没影响|正常|一样/.test(n)?'No change':/woke|waking|醒/.test(n)?'Woke up more often':/much less|少了很多|很少/.test(n)?'Slept much less':/can't|couldn't|could not|cannot|睡不着/.test(n)?'Could not sleep':'';
 else if(key==='medReason')value=draft.medReason!==existing.medReason?draft.medReason:/forgot|忘/.test(n)?'Forgot':/unsure|not sure|unclear|confus|不知道|不确定|不清楚/.test(n)?'Unsure about the instructions':/ran out|didn't have|did not have|没有药|药没了/.test(n)?'Did not have the medicine':/another|other|其他/.test(n)?'Another reason':'';
 else if(key==='severity'){
  value=draft.severity!==existing.severity?draft.severity:/^(?:none|没有|无)[.!。！]?$/.test(n)?'None':'';
  if(value)draft.severityTarget=(typeof q==='object'&&q.target)||draft.severityTarget||'overall';
 }
 if(!value&&typeof q==='object'&&q.options){value=q.options.find(v=>normal(v)===n)||'';}
 if(value){draft[key]=value;draft.answeredFields=[...new Set([...(draft.answeredFields||[]),key])];}
 return {draft,understood:!!value};
}
function nextQuestion(draft,skippedKeys=[]){return questions(draft).find(q=>q.key!=='severity'&&!skippedKeys.includes(q.key)&&!(draft.answeredFields||[]).includes(q.key))||null;}
function questions(d){
 const q=[];const s=d.symptoms;
 if(!d.timing)q.push({key:'timing',title:'When did this happen?',options:['Today','Last night','Yesterday',"I’m not sure"]});
 if(s.includes('vomiting')&&d.count==='')q.push({key:'count',title:'How many times did you vomit?',help:'Count the episodes during the time you just described.',type:'number'});
 if((s.includes('nausea')||s.includes('vomiting'))&&!d.drinking)q.push({key:'drinking',title:'How was drinking today?',help:'Think about what you were able to drink compared with your usual day.',options:['Drank as usual','Drank less than usual','Could not drink',"I’m not sure"]});
 if(s.includes('skin')&&!d.sleepImpact)q.push({key:'sleepImpact',title:'Did the skin discomfort affect your sleep?',options:['No change','Woke up more often','Slept much less','Could not sleep',"I’m not sure"]});
 if(s.includes('numbness')&&!d.activity)q.push({key:'activity',title:s.includes('fatigue')?'Did these changes make a usual task harder?':'Did this make a usual task harder?',help:'Think about something you normally do, such as getting dressed or holding an object. You do not need to try a task now.',options:['No change','Harder, but I managed','Needed help','Could not do it','Not relevant to me',"I’m not sure"]});
 if(s.includes('fatigue')&&!s.includes('numbness')&&!d.activity)q.push({key:'activity',title:'How did tiredness affect your usual day?',options:['No change','Needed more breaks','Put some activities off','Needed help',"I’m not sure"]});
 if(d.medStatus==='Not taken'&&!d.medReason)q.push({key:'medReason',title:'What made taking the medicine difficult?',options:['Unsure about the instructions','Forgot','Did not have the medicine','Another reason',"I’m not sure"]});
 if(!d.severity)q.push({key:'severity',title:s.includes('skin')?'How uncomfortable did your skin feel at its worst?':s.includes('numbness')?'How bad did the numbness feel at its worst?':s.includes('fatigue')&&!s.includes('vomiting')?'How bad did the tiredness feel at its worst?':'How bad did the discomfort feel at its worst?',help:'This is your own rating. We record the effect on your day separately.',options:['None','Mild','Moderate','Severe','Very severe',"I’m not sure"]});
 return q;
}
function plain(text){return text.replace(/\b(?:monitor|observe)\b/gi,'check').replace(/\bemesis\b/gi,'vomiting').replace(/\b(?:oral intake)\b/gi,'eating and drinking').replace(/\bcutaneous\b/gi,'skin').replace(/\bambulation\b/gi,'walking').replace(/\bphysician\b/gi,'doctor').replace(/\bfatigue\b/gi,'tiredness').replace(/\butilize\b/gi,'use');}
function sentences(text){return text.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map(s=>s.trim()).filter(s=>s.length>0&&!/^\[Page \d+\]$/.test(s));}
function summarizePlan(text){
 const sent=sentences(text).filter(s=>s.split(/\s+/).length>=5||/[.!?:]\s*$/.test(s)||/\d/.test(s)||/^(?:call|take|apply|contact|avoid|do not|use)\b/i.test(s));const used=new Set();
 const pick=(re,max)=>sent.filter((s,i)=>!used.has(i)&&re.test(s)).slice(0,max).map(s=>{used.add(sent.indexOf(s));return plain(s);});
 const groups=[{title:'Medicines and care steps',items:pick(/medicine|medication|skin-care|product|take (?!questions?\b)|apply |use |instruction supplied/i,3)},{title:'What to record',items:pick(/record|note |describe|measurement|monitor|check /i,4)},{title:'Appointments and getting help',items:pick(/call |contact|appointment|schedule|question|team for/i,3)}];
 const other=sent.filter((s,i)=>!used.has(i)&&s.length>40).slice(0,3).map(plain);
 if(other.length)groups.push({title:'Other instructions',items:other});
 return groups.filter(g=>g.items.length);
}
function answerQuestion(query,plan,mode){
 const q=query.toLowerCase().replace(/\bunclear\b/g,'unsure').replace(/\bthrow(?:ing)? up\b/g,'vomit');const all=sentences(plan.text);
 const med=/medicin|medication|pill|tablet|empty stomach|without food/.test(q);
 if(med){
  const passages=all.filter(s=>/medicine|medication|pill|tablet|take |food|meal/.test(s.toLowerCase())).slice(0,4);
  const hasSpecific=passages.some(s=>/(?:take|use)\s+.{0,50}(?:\d|morning|evening|bedtime|before|after|with food|without food)/i.test(s));
  return {kind:'plan',title:'From your care instructions',text:hasSpecific?'These are medicine-related passages from your document. Check whether they refer to the medicine in your question, including its timing and any conditions.':passages.length?'These passages mention medicines, but I could not find a clear schedule for the medicine in your question. You can keep the question for your team.':'I could not find medicine directions in this document. You can keep this question for your team.',passages,source:plan.name,question:query};
 }
 if(/nausea|vomit|throw up/.test(q)&&/same|difference|mean|what is|what are/.test(q))return {kind:'education',title:'Nausea and vomiting',text:'Nausea is the feeling that you might throw up. Vomiting means actually throwing up. Recording them separately helps describe what happened.',...SOURCES.nausea};
 if(/tired|fatigue|rest|sleep/.test(q)&&!/instruction|plan|document/.test(q))return {kind:'education',title:'Understanding tiredness',text:'Cancer-related tiredness can feel different from ordinary tiredness. Rest or sleep may not fully relieve it. A note about what changed in your usual activities can help you explain the experience to your team.',...SOURCES.fatigue};
 if(/radiation|radiotherapy|skin/.test(q)&&mode==='radio'&&!/cream|product|apply|instruction|plan/.test(q))return {kind:'education',title:'Skin changes during breast radiation',text:'Radiation to the breast area can cause skin changes, soreness, swelling and tiredness. Experiences differ between people. Your own care instructions contain the directions from your radiation team.',...SOURCES.radiation};
 const ignore=new Set(['what','when','where','which','would','could','should','about','does','have','with','this','that','from','your','instructions','instruction','care','plan','please','today','need','help','tell','take']);
 const keys=q.match(/[a-z]{4,}/g)?.filter(w=>!ignore.has(w))||[];
 let ranked=all.map(s=>({s,score:keys.reduce((n,k)=>n+(s.toLowerCase().includes(k)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.s);
 if(!keys.length||!ranked.length)return {kind:'plan',title:'A question for your care team',text:'I could not find a clear answer to this question in your care instructions. Keep the question here so you can raise it with your team.',passages:[],source:plan.name,question:query};
 return {kind:'plan',title:'From your care instructions',text:'These passages are relevant to your question. The short version below uses simpler wording; you can also read the original.',passages:ranked,plain:ranked.map(plain),source:plan.name};
}
function summaryText(state,mode){
 const records=[...state.records].sort((a,b)=>b.date.localeCompare(a.date)||b.savedAt-a.savedAt);
 let lines=['BETWEENWELL · VISIT SUMMARY','Sample patient: Alex Morgan',mode==='chemo'?'Chemotherapy · latest treatment November 23, 2026':'Radiotherapy · breast area · example session 7 of 15','Patient-confirmed records · demo data',''];
 for(const r of records){lines.push(r.date+' · '+r.symptoms.map(s=>SYMPTOMS[s]||s).join(', '));
  for(const [label,key] of [['When','timing'],['Vomiting episodes','count'],['My severity rating','severity'],['Eating','eating'],['Drinking','drinking'],['Water','water'],['Steps','steps'],['Meals','mealNotes'],['Usual activities','activity'],['Effect on my day','dailyNote'],['Sleep affected','sleepImpact'],['Medicine','medStatus'],['Reason','medReason'],['Sleep','sleep'],['Temperature','temperature'],['Question','question']])if(r[key]!==''&&r[key]!=null)lines.push(label+': '+r[key]);
  if(r.original)lines.push('My words: '+r.original);lines.push('');
 }
 const qs=[...new Set([...state.questions,...records.map(r=>r.question)].filter(Boolean))];if(qs.length)lines.push('QUESTIONS FOR MY TEAM',...qs.map(q=>'- '+q),'');
 lines.push('This summary has not been sent to or reviewed by a clinic.');return lines.join('\n');
}
function seeded(mode){
 const common={mode,savedAt:1,count:'',severity:'Mild',drinking:'',eating:'',medStatus:'',medReason:'',question:'',sleep:'',temperature:'',change:'',sleepImpact:'',dailyNote:''};
 const records=mode==='chemo'?[
  {...common,id:'c1',date:'2026-11-24',symptoms:['nausea','fatigue'],timing:'Yesterday afternoon',severity:'Moderate',eating:'Ate less than usual',drinking:'Drank as usual',activity:'Needed more breaks',original:'I felt nauseous in the afternoon. I ate less at dinner and needed a few breaks.'},
  {...common,id:'c2',date:'2026-11-23',symptoms:['fatigue'],timing:'After treatment',activity:'Needed more breaks',original:'I was tired after my appointment and rested when I got home.'},
  {...common,id:'c3',date:'2026-11-22',symptoms:['other'],timing:'Today',severity:'None',activity:'No change',original:'I managed my usual activities today. I have my treatment appointment tomorrow.'}
 ]:[
  {...common,id:'r1',date:'2026-11-24',symptoms:['skin','fatigue'],timing:'Today',severity:'Moderate',dailyNote:'Clothing felt uncomfortable',activity:'Needed more breaks',original:'My treated skin felt sore under my shirt. I took more breaks in the afternoon.'},
  {...common,id:'r2',date:'2026-11-23',symptoms:['fatigue'],timing:'Afternoon',activity:'Needed more breaks',original:'I was more tired in the afternoon but managed my usual routine.'},
  {...common,id:'r3',date:'2026-11-21',symptoms:['skin'],timing:'Today',dailyNote:'Clothing felt uncomfortable',original:'I noticed some skin discomfort where my clothing touches the treated area.'}
 ];
 return {records,plan:{...PLANS[mode]},questions:[],tasks:{},version:1};
}
const api={DEMO_DATE,SYMPTOMS,PLANS,EXAMPLES,SOURCES,extract,mergeDraft,answerFollowUp,nextQuestion,questions,plain,sentences,summarizePlan,answerQuestion,summaryText,seeded};
root.BetweenwellCore=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
