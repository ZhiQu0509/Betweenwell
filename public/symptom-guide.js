(function(root){
'use strict';
// "Something worrying you?" — a small, rule-based guide for the Care instructions page.
// It never decides that a symptom is "normal". It (1) acknowledges the feeling, (2) shows what the linked
// patient-information passages and the patient's own instructions say, and (3) names one of five next steps.
// No language model is involved; every sentence of content comes from a library passage or the patient's own document.
const Rag=root.BetweenwellRag||(typeof require==='function'?require('./rag-library.js'):null);

const CRISIS=/kill myself|end my life|suicid|want to die|hurt myself|self.?harm|not want to (?:be here|live)|不想活|想死|自杀|伤害自己|结束生命/i;
const URGENT=/(?:can'?t|cannot|hard to|trouble)\s+breath|short(?:ness)? of breath|chest pain|bleeding (?:that )?(?:won'?t|will not) stop|faint|passed out|confus|seizure|喘不上气|呼吸困难|胸痛|血流不止|晕倒|昏倒|抽搐/i;
const SEVERE_CUE=/severe|hard to swallow|trouble swallowing|painful swallowing|can(?:'?t|not) swallow|\b(?:[3-9]|\d{2,}) times\b|吞咽困难|难以吞咽|worse|worsening|getting worse|can(?:'?t|not) (?:eat|drink|keep|stop|sleep)|unable|won'?t stop|blister|open (?:sore|wound|skin)|weep|pus|bleed|all day|every (?:day|hour)|more than (?:usual|normal)|for (?:days|a day|\d+ (?:days|hours))|since (?:yesterday|last night)|more than (?:a|one) day|24 hours|two days|几天|一天以上|昨天|严重|越来越|加重|不能|吃不下|喝不下|流脓|出血|破皮|一整天/i;
// Passages whose purpose is to say when to contact the team.
const CONTACT_IDS=new Set(['ch-fever','ch-fever-acs','ch-vomit-call','rt-call-skin','rt-severe-skin','ch-bleeding','rt-hn-swallow','rt-chest-breath','rt-arm-infection','rt-pelvis-pain-weight','ch-low-counts']);
const isContactPassage=p=>CONTACT_IDS.has(p.id)||p.topic==='When to contact your team';
// Which "when to contact" passages go with which kind of symptom. Chosen by hand, not by retrieval, so that an
// unrelated contact rule is never shown. 'any' means the passage is shown on every treatment path.
const CONTACT_MAP=[
 [/fever|temperature|chill|shiver|shaky|发烧|体温|寒战|发冷/i,['ch-fever','ch-fever-acs'],'any'],
 [/vomit|throw(?:ing)? up|nausea|nauseous|sick to|keep (?:water|fluids?|food) down|呕吐|恶心|吐/i,['ch-vomit-call'],'chemo'],
 [/bleed|bruis|nosebleed|petechiae|出血|淤青|瘀青/i,['ch-bleeding'],'chemo'],
 [/skin|red\b|redness|blister|burn|peel|rash|weep|皮肤|发红|水泡|破皮/i,['rt-call-skin','rt-severe-skin'],'radio'],
 [/swallow|choke|throat|吞咽|呛/i,['rt-hn-swallow'],'radio'],
 [/arm|swell|lymph|手臂|肿/i,['rt-arm-infection'],'radio'],
 [/breath|cough|喘|咳嗽/i,['rt-chest-breath'],'radio'],
 [/pelvi|bowel|bladder|urin|weight|体重|排尿/i,['rt-pelvis-pain-weight'],'radio'],
 [/infection|low (?:blood )?count|white blood|感染|白细胞/i,['ch-low-counts'],'chemo']
];
function mappedContact(text,pathway){
 const out=[];
 for(const [re,ids,scope] of CONTACT_MAP){
  if(!re.test(text))continue;
  if(scope!=='any'&&pathway&&pathway!=='both'&&scope!==pathway)continue;
  for(const id of ids){const p=Rag.passages.find(x=>x.id===id);if(p&&!out.some(o=>o.id===id))out.push({...p,source:Rag.sources[p.source]});}
 }
 return out;
}

const FEELINGS=[
 ['scared',/scared|afraid|frighten|terrified|fear|害怕|恐惧|吓/i],
 ['worried',/anxious|anxiety|worried|worry|nervous|panic|stress|担心|焦虑|紧张|不安/i],
 ['overwhelmed',/overwhelm|too much|exhaust|can'?t cope|can'?t take|崩溃|撑不住|受不了/i],
 ['alone',/alone|lonely|isolated|nobody|孤单|孤独|没人/i],
 ['sad',/sad|depress|hopeless|crying|cry\b|down\b|难过|沮丧|想哭|绝望/i],
 ['frustrated',/angry|frustrat|unfair|sick of|生气|愤怒|烦/i]
];
const EMPATHY={
 en:{
  scared:'It sounds frightening, and it makes sense to want an answer.',
  worried:'It’s understandable to feel worried when something changes during treatment.',
  overwhelmed:'That sounds like a lot to carry right now. You don’t have to sort it all out at once.',
  alone:'I’m sorry it feels so lonely. Thank you for telling me.',
  sad:'I’m sorry you’re feeling this low. Thank you for saying it out loud.',
  frustrated:'That frustration is real. Treatment is hard, and the in-between time is the hardest to manage.',
  none:'Thank you for checking. Asking is always welcome.'
 },
 zh:{
  scared:'听起来很吓人，想要一个答案是很自然的。',
  worried:'治疗期间身体有变化，会担心是可以理解的。',
  overwhelmed:'现在要扛的事情很多，不需要一次把它们都理清。',
  alone:'很抱歉你觉得这么孤单，谢谢你告诉我。',
  sad:'很抱歉你现在这么难受，谢谢你愿意说出来。',
  frustrated:'这种烦躁是真实的。治疗很辛苦，两次就诊之间的日子尤其难熬。',
  none:'谢谢你来确认，随时都可以问。'
 }
};
const TIERS={
 emergency:{en:'Get urgent help now',zh:'请立即寻求紧急帮助',
  stepEn:'Call your local emergency number (911 in the US) or go to the nearest emergency department. Tell them you are in cancer treatment.',
  stepZh:'请拨打当地急救电话（美国为 911）或前往最近的急诊，并告诉他们你正在接受癌症治疗。'},
 contact:{en:'Contact your care team today',zh:'请今天联系你的护理团队',
  stepEn:'Call your clinic or treatment centre today and describe what you are noticing. Use the out-of-hours number your team gave you if it is evening or a weekend. If it gets worse or you feel unsafe, use emergency services.',
  stepZh:'请今天打电话给你的医院或治疗中心，说明你的情况。如果是晚上或周末，请使用团队给你的非工作时间电话。如果情况加重或感觉不安全，请使用急救服务。'},
 mention:{en:'Often reported. Keep track and tell your team at your next visit',zh:'这类情况常被提到：继续记录，下次就诊时告诉团队',
  stepEn:'The sources do not list this as a reason to call right away. Keep noting it in My day. If it gets worse, lasts longer than expected, or you are unsure, contact your care team sooner.',
  stepZh:'资料中没有把这种情况列为需要马上联系的理由。请继续在“我的一天”里记录。如果加重、持续时间比预期长，或你拿不准，请提前联系护理团队。'},
 unknown:{en:'I don’t have reliable information on this. Please ask your care team',zh:'我没有这方面可靠的资料，请询问你的护理团队',
  stepEn:'The sources I have do not cover what you described. That does not tell you either way. Please ask your care team, and write the question down so you can ask it at your next contact.',
  stepZh:'我手上的资料没有涉及你描述的情况。这不代表没事，也不代表有事。请询问你的护理团队，并把问题写下来，下次联系时问他们。'},
 feeling:{en:'You don’t have to carry this alone',zh:'你不需要一个人扛着',
  stepEn:'If you tell me what you are noticing in your body, I can look at what the sources say. Feelings like this are also worth telling your care team: many cancer centres have counsellors or social workers.',
  stepZh:'如果你告诉我身体上有什么变化，我可以查看资料怎么说。这些感受也值得告诉你的护理团队：很多癌症中心有心理咨询师或社工。'},
 crisis:{en:'Please reach out to a person right now',zh:'请现在就联系一个真人',
  stepEn:'I’m really glad you told me. If you might act on these thoughts, call or text 988 (US Suicide & Crisis Lifeline), or your local emergency number, or go to the nearest emergency department. If you can, tell someone near you that you are not okay.',
  stepZh:'谢谢你告诉我。如果你可能会照这些想法行动，请拨打或发短信到 988（美国自杀与危机生命线），或拨打当地急救电话，或前往最近的急诊。如果可以，请告诉身边的人你现在不好。'}
};

function feelingOf(text){for(const [k,re] of FEELINGS)if(re.test(text))return k;return '';}

// Temperature written as a number with a unit, for example "38.2 C", "101 F", "temperature 38".
function temperatureFlag(text){
 const m=String(text).match(/(\d{2,3}(?:\.\d)?)\s*(?:°|º|degrees?)?\s*([cf])\b/i)||String(text).match(/(?:temp(?:erature)?|fever|体温|发烧)\D{0,12}(\d{2,3}(?:\.\d)?)/i);
 if(!m)return null;
 let v=Number(m[1]),unit=(m[2]||'').toLowerCase();
 if(!unit)unit=v>=45?'f':'c';
 const c=unit==='f'?(v-32)*5/9:v;
 if(c<30||c>45)return null;
 return c>=38?{c:Math.round(c*10)/10,high:true}:{c:Math.round(c*10)/10,high:false};
}

// Sentences of the patient's own document that tell them when to contact the team and match what they described.
const GENERIC=new Set(Rag?Rag.tokens('contact call phone clinic hospital appointment appointments team teams information document instructions instruction care keep follow gave given next your you the this that with record'):[]);
function teamRules(planText,query){
 if(!planText||!Rag)return [];
 const q=new Set(Rag.tokens(query));
 const sentences=String(planText).replace(/\s+/g,' ').split(/(?<=[.!?。])\s+/);
 const out=[];
 for(const s of sentences){
  if(!/\b(?:call|contact|phone|let us know|tell (?:us|your|the)|report|emergency|go to)\b|联系|致电|告诉/i.test(s))continue;
  const hit=Rag.tokens(s).some(t=>q.has(t)&&!GENERIC.has(t));
  if(hit&&s.length<400)out.push(s.trim());
 }
 return out.slice(0,2);
}

function assess(input,opts={}){
 const text=String(input||'').trim();
 const lang=/[一-鿿]/.test(text)?'zh':'en';
 const feeling=feelingOf(text);
 const empathy=EMPATHY[lang][feeling||'none'];
 const base={text,lang,feeling,empathy,passages:[],contactPassages:[],teamRules:[],sources:[],reasons:[]};
 const fin=(tier,extra={})=>({...base,tier,headline:TIERS[tier][lang],step:TIERS[tier][lang==='zh'?'stepZh':'stepEn'],...extra});
 if(!text)return null;
 if(CRISIS.test(text))return fin('crisis',{empathy:''});
 if(URGENT.test(text))return fin('emergency',{reasons:[lang==='zh'?'你描述的症状属于需要紧急处理的类型。':'What you describe is on the list of symptoms that need urgent help.']});

 const pathway=opts.pathway||'',area=opts.area||'',cancer=opts.cancer||'';
 const temp=temperatureFlag(text),rules=teamRules(opts.plan?.text,text);
 let hits=Rag?Rag.retrieve(text,{pathway,area,cancer,k:6,minScore:3.2,extra:opts.extra||null}):[];
 // "red" also matches red blood cells; when the patient says skin, keep skin passages.
 if(/skin|皮肤/i.test(text)&&hits.some(h=>/skin/i.test(h.topic||'')))hits=hits.filter(h=>/skin/i.test(h.topic||'')||isContactPassage(h));
 const top=hits[0],near=hits.filter(h=>top&&h.score>=top.score*.9);
 const info=hits.filter(h=>!isContactPassage(h));
 const passages=temp?.high?[]:(top&&!isContactPassage(top)?near.filter(h=>!isContactPassage(h)).slice(0,2):info.slice(0,1));
 const contact=mappedContact(text,pathway);

 const reasons=[];
 let tier;
 if(temp?.high){tier='contact';reasons.push(lang==='zh'?`你记录的体温约 ${temp.c}°C，达到了资料中需要联系团队的发烧线（38°C / 100.4°F）。`:`The temperature you gave is about ${temp.c}°C, which meets the fever line the sources give for contacting your team (38°C / 100.4°F).`);}
 else if(rules.length){tier='contact';reasons.push(lang==='zh'?'你自己的护理说明里写了这种情况要联系团队。':'Your own instructions say to contact your team in a situation like this.');}
 else if(contact.length&&SEVERE_CUE.test(text)){tier='contact';reasons.push(lang==='zh'?'你描述的情况带有加重、持续较久或影响进食饮水的信号，而资料里有对应的联系建议。':'You described it as getting worse, lasting a while, or interfering with eating or drinking, and the sources give a contact rule for this.');}
 else if(passages.length||contact.length)tier='mention';
 else if(feeling)tier='feeling';
 else tier='unknown';

 const pool=tier==='feeling'||tier==='unknown'?[]:[...passages,...(tier==='contact'||tier==='mention'?contact:[])];
 const sources=[...new Map(pool.map(p=>[p.source.url,p.source])).values()];
 return fin(tier,{passages,contactPassages:contact.slice(0,2),teamRules:rules,sources,reasons,
  tempC:temp?temp.c:null,
  disclaimer:lang==='zh'
   ?'这是来自所列公开资料的一般信息，不是对你个人情况的判断，也不是诊断。你的护理团队给你的说明永远优先。'
   :'This is general information from the linked public pages. It is not a judgement about your own situation and not a diagnosis. Your care team’s instructions always come first.'});
}

const api={assess,mappedContact,teamRules,temperatureFlag,TIERS,isContactPassage};
root.BetweenwellSymptomGuide=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
