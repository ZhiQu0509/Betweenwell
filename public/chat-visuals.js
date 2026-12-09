(function(){
'use strict';
// Turns "about 4 to 6 in 10 people" in a chat reply into a row of ten people, so it can be read at a glance.
var PERSON='<svg viewBox="0 0 24 40" aria-hidden="true"><circle cx="12" cy="7" r="6"/><path d="M3 38V21c0-5 4-8 9-8s9 3 9 8v17h-6V26h-1v12H10V26H9v12z"/></svg>';
var RE=/\b(about|up to)?\s*(\d+)(?:\s*(?:to|or)\s*(\d+))?\s+in\s+10\b(?!\s+to\s+\d+\s+in)/ig;
function build(m,sentence){
  var qual=(m[1]||'').toLowerCase(),lo=+m[2],hi=m[3]?+m[3]:lo;
  if(lo>10||hi>10||hi<lo)return null;
  var also=/also have ([^.]+)\./i.exec(sentence),label=also?also[1].replace(/^(a |an )/,''):'';
  var txt=(qual==='up to'?'Up to ':'About ')+(hi>lo?lo+' to '+hi:lo)+' of 10 people'+(label?' · '+label:'');
  var h='<div class="pic-row" role="img" aria-label="'+txt+'"><div class="pic-people">';
  for(var i=1;i<=10;i++)h+='<span class="pic-p '+(i<=lo?'is-full':i<=hi?'is-range':'')+'">'+PERSON+'</span>';
  return '<figure class="pictogram">'+h+'</div><figcaption>'+txt+'</figcaption></figure>';
}
function fromText(t){
  var sentences=String(t||'').match(/[^.]+\.?/g)||[];
  for(var i=0;i<sentences.length;i++){RE.lastIndex=0;var m=RE.exec(sentences[i]);if(m){var f=build(m,sentences[i]);if(f)return f.replace('<figure class="pictogram">','<figure class="pictogram pictogram-mini">').replace(/ · [^<]*<\/figcaption>/,'</figcaption>').replace(/ of 10 people<\/figcaption>/,' in 10 patients on your treatment</figcaption>').replace(/(<div class="pic-row" role="img" aria-label=")([^"]*)/,'$1$2');}}
  return null;
}
window.BetweenwellPictogram={fromText:fromText};
function enhance(p){
  if(p.dataset.pictos)return;p.dataset.pictos='1';
  var text=p.textContent,sentences=text.match(/[^.]+\.?/g)||[],out='';
  sentences.forEach(function(s){RE.lastIndex=0;var m=RE.exec(s);if(m){var f=build(m,s);if(f)out+=f;}});
  if(out){var w=document.createElement('div');w.className='pictogram-set';w.innerHTML=out;p.insertAdjacentElement('afterend',w);}
}
function scan(){document.querySelectorAll('.chat-turn.assistant .chat-bubble p:not(.chat-follow-up)').forEach(enhance);}
new MutationObserver(function(){scan();}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('DOMContentLoaded',scan);scan();
})();
