(function(){
'use strict';
const workspaceViews=new Set(['today','care','guide','records','trends']);
if(workspaceViews.has(location.hash.slice(1))){location.replace('app.html'+location.hash);return;}
const tabs=[...document.querySelectorAll('[data-example]')];
function choose(tab,focus=false){tabs.forEach(item=>{const active=item===tab;item.setAttribute('aria-selected',String(active));item.tabIndex=active?0:-1;document.getElementById(item.getAttribute('aria-controls')).hidden=!active;});if(focus)tab.focus();}
tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>choose(tab));tab.addEventListener('keydown',e=>{let next;if(e.key==='ArrowDown'||e.key==='ArrowRight')next=(index+1)%tabs.length;if(e.key==='ArrowUp'||e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;if(e.key==='Home')next=0;if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();choose(tabs[next],true);}});});
const reveal=document.getElementById('reveal-reply');
reveal.addEventListener('click',()=>{const expanded=reveal.getAttribute('aria-expanded')!=='true';reveal.setAttribute('aria-expanded',String(expanded));document.getElementById('example-reply').hidden=!expanded;document.getElementById('record-count').textContent=expanded?'2 episodes':'Not yet provided';document.getElementById('record-time').textContent=expanded?'Morning, before breakfast':'Morning';document.getElementById('record-help').textContent=expanded?'Rest; felt a little better afterward':'Not yet provided';reveal.textContent=expanded?'Start this example again':'Show the next reply';});
document.querySelectorAll('[data-demo]').forEach(link=>link.addEventListener('click',()=>{try{sessionStorage.setItem('betweenwell-demo-entry',JSON.stringify({mode:'guest'}));}catch{}}));
})();
