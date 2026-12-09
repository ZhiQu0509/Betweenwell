(function(){
'use strict';
// My day: keep the daily check-in short. The two key questions (how often, how bad) stay visible; the rest is optional.
var open=new Set();
var STRIP='Fever of 100.4°F (38°C) or more, chest pain, or trouble breathing: call your care team or emergency services now.';
function enhance(){
  var main=document.querySelector('main');if(!main||!main.querySelector('.symptom-card')&&!main.querySelector('.treatment-banner'))return;
  var tb=main.querySelector('.treatment-banner');
  if(tb&&!main.querySelector('.safety-strip')){var p=document.createElement('p');p.className='safety-strip';p.textContent=STRIP;tb.insertAdjacentElement('afterend',p);}
  main.querySelectorAll('.symptom-card').forEach(function(card){
    var id=card.getAttribute('data-symptom-card')||'';
    if(open.has(id))card.classList.add('sx-open');
    if(card.querySelector('.more-toggle'))return;
    var b=document.createElement('button');b.type='button';b.className='text-button more-toggle';
    var set=function(){b.textContent=card.classList.contains('sx-open')?'Hide extra details':'Add more details (optional)';b.setAttribute('aria-expanded',card.classList.contains('sx-open'));};
    b.addEventListener('click',function(){card.classList.toggle('sx-open');if(card.classList.contains('sx-open'))open.add(id);else open.delete(id);set();});
    set();card.appendChild(b);
  });
}
new MutationObserver(enhance).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('DOMContentLoaded',enhance);enhance();
})();
