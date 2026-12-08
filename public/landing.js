(function(){
'use strict';
const workspaceViews=new Set(['today','care','guide','records','trends']);
if(workspaceViews.has(location.hash.slice(1))){location.replace('app.html'+location.hash);return;}
const ASK='We will ask';
const answers={
 once:{count:'1 time',helped:ASK},
 twice:{count:'2 times, half an hour apart',helped:'A nap'},
 more:{count:'3 or more times',helped:ASK}
};
const buttons=[...document.querySelectorAll('[data-answer]')];
const count=document.getElementById('rec-count'),helped=document.getElementById('rec-helped'),normal=document.getElementById('normal');
buttons.forEach(b=>b.addEventListener('click',()=>{
 const was=b.getAttribute('aria-pressed')==='true';
 buttons.forEach(x=>x.setAttribute('aria-pressed','false'));
 if(was){normal.hidden=true;count.textContent=ASK;helped.textContent=ASK;return;}
 const a=answers[b.dataset.answer];b.setAttribute('aria-pressed','true');
 normal.hidden=false;count.textContent=a.count;helped.textContent=a.helped;
}));
document.querySelectorAll('[data-demo]').forEach(link=>link.addEventListener('click',()=>{try{sessionStorage.setItem('betweenwell-demo-entry',JSON.stringify({mode:'guest'}));}catch{}}));
})();
