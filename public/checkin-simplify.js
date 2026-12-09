(function(){
'use strict';
// My day: keep the daily check-in short. The two key questions (how often, how bad) stay visible; the rest is optional.
var open=new Set();
function enhance(){
  var main=document.querySelector('main');if(!main||!main.querySelector('.symptom-card')&&!main.querySelector('.treatment-banner'))return;
  var tb=main.querySelector('.treatment-banner');
  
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
