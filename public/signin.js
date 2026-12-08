(function(){
 'use strict';
 const Entry=window.BetweenwellDemoEntry,form=document.getElementById('signin-form'),email=document.getElementById('email'),password=document.getElementById('password'),error=document.getElementById('form-error'),status=document.getElementById('form-status');
 if(new URLSearchParams(location.search).has('leave'))try{sessionStorage.removeItem(Entry.key);}catch{}
 function clear(){error.textContent='';email.removeAttribute('aria-invalid');password.removeAttribute('aria-invalid');status.textContent='';}
 email.addEventListener('input',clear);password.addEventListener('input',clear);
 document.getElementById('fill-sample').addEventListener('click',()=>{clear();email.value=Entry.SAMPLE_EMAIL;password.value=Entry.SAMPLE_PASSWORD;status.textContent='Sample details filled in. Choose Sign in to continue.';form.querySelector('[type="submit"]').focus();});
 document.getElementById('toggle-password').addEventListener('click',e=>{const show=password.type==='password';password.type=show?'text':'password';e.currentTarget.textContent=show?'Hide':'Show';e.currentTarget.setAttribute('aria-label',show?'Hide password':'Show password');e.currentTarget.setAttribute('aria-pressed',String(show));});
 function go(mode){try{Entry.enter(mode,sessionStorage);}catch{}password.value='';location.assign('app.html#today');}
 form.addEventListener('submit',e=>{e.preventDefault();clear();const problem=Entry.check(email.value,password.value);if(problem){error.textContent=problem.message;document.getElementById(problem.field).setAttribute('aria-invalid','true');document.getElementById(problem.field).focus();return;}go('sample');});
 document.getElementById('continue-demo').addEventListener('click',e=>{e.preventDefault();go('guest');});
 document.getElementById('start-fresh').addEventListener('click',()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('betweenwell-')).forEach(k=>localStorage.removeItem(k));}catch{}go('guest');});
 const help=document.getElementById('help-dialog');document.getElementById('open-help').addEventListener('click',()=>help.showModal());for(const id of ['close-help','help-done'])document.getElementById(id).addEventListener('click',()=>help.close());
})();
