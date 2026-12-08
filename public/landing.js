(function(){
'use strict';
const workspaceViews=new Set(['today','care','guide','records','trends']);
if(workspaceViews.has(location.hash.slice(1))){location.replace('app.html'+location.hash);return;}
const answers={
 once:{reply:'“Once, in the morning.”',count:'1 episode',impact:'Still to ask',helped:'Still to ask'},
 twice:{reply:'“Twice, about half an hour apart.”',count:'2 episodes, 30 minutes apart',impact:'Still to ask',helped:'A nap'},
 more:{reply:'“Three or more times.”',count:'3 or more episodes',impact:'Still to ask',helped:'Still to ask'}
};
const buttons=[...document.querySelectorAll('[data-answer]')];
const reply=document.getElementById('reply'),text=document.getElementById('reply-text'),count=document.getElementById('rec-count'),impact=document.getElementById('rec-impact'),helped=document.getElementById('rec-helped'),normal=document.getElementById('normal');
buttons.forEach(b=>b.addEventListener('click',()=>{
 const was=b.getAttribute('aria-pressed')==='true';
 buttons.forEach(x=>x.setAttribute('aria-pressed','false'));
 if(was){reply.hidden=true;normal.hidden=true;helped.textContent='Still to ask';count.textContent='Still to ask';impact.textContent='Still to ask';return;}
 const a=answers[b.dataset.answer];b.setAttribute('aria-pressed','true');
 text.textContent=a.reply;reply.hidden=false;normal.hidden=false;count.textContent=a.count;impact.textContent=a.impact;helped.textContent=a.helped;
}));
document.querySelectorAll('[data-demo]').forEach(link=>link.addEventListener('click',()=>{try{sessionStorage.setItem('betweenwell-demo-entry',JSON.stringify({mode:'guest'}));}catch{}}));
})();
