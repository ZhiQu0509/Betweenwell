(function(root){
 'use strict';
 const key='betweenwell-demo-entry';
 const SAMPLE_EMAIL='alex@example.com',SAMPLE_PASSWORD='Betweenwell-demo';
 function check(email,password){if(!String(email||'').trim())return {field:'email',message:'Enter the sample email, or choose Fill in sample details.'};if(!String(password||''))return {field:'password',message:'Enter the sample password, or choose Fill in sample details.'};if(String(email).trim().toLowerCase()!==SAMPLE_EMAIL||password!==SAMPLE_PASSWORD)return {field:'email',message:'Please use the sample account for this demo. Choose Fill in sample details, or continue without signing in.'};return null;}
 function enter(mode,storage){storage.setItem(key,JSON.stringify({mode:mode==='sample'?'sample':'guest'}));}
 const api={key,SAMPLE_EMAIL,SAMPLE_PASSWORD,check,enter};root.BetweenwellDemoEntry=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document==='undefined'||document.documentElement.dataset.workspace!=='true')return;
 let current=null;try{current=JSON.parse(sessionStorage.getItem(key));}catch{}
 if(!location.hash&&!['sample','guest'].includes(current?.mode)){location.replace('./signin.html');return;}
 document.addEventListener('DOMContentLoaded',()=>{const link=document.getElementById('entry-link');if(link&&current){link.textContent='Leave demo';link.href='signin.html?leave=1';}});
})(typeof globalThis!=='undefined'?globalThis:this);
