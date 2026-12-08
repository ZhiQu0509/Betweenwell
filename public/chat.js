(function () {
  'use strict';
  const C = window.BetweenwellCore;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let dispose = () => {};
  const example = mode => mode === 'chemo'
    ? 'I vomited twice last night. Today I ate less than usual, but drank normally. I slept six hours. I felt moderately unwell. I did not take my nausea medicine because I was unsure when to take it.'
    : 'The skin on my chest feels sore today. My shirt rubs against it. I am more tired and took extra breaks. I woke up more often because of the skin discomfort.';
  const intro = 'Tell me how you have been feeling. I’ll put what you say into a record and ask about anything that needs a little more detail. You can speak or type.';

  function mount(options) {
    dispose();
    const {container, mode, plan, recordData, onSave, onEdit, onKeepQuestion} = options;
    const key = 'betweenwell-conversation-v2-' + mode;
    let chat;
    try { chat = JSON.parse(localStorage.getItem(key)); } catch {}
    if (!chat || !Array.isArray(chat.messages)) chat = {messages:[{role:'assistant',text:intro}],draft:null,pending:null,skipped:[],intent:'record',lastCareQuestion:''};
    if(options.initialIntent==='care'&&chat.intent!=='care'){chat.intent='care';chat.pending=null;chat.messages.push({role:'assistant',text:'Ask about your care instructions, or a term that is unclear. You can speak or type.'});}
    let active = true, recording = false, busy = false, requesting = false, controller, language = 'en', lastStatus = '';
    const persist = () => {try {localStorage.setItem(key,JSON.stringify(chat));}catch{}};
    const add = (role,text,extra={}) => {chat.messages.push({role,text,...extra});persist();};
    container.innerHTML = `<div class="chat-heading"><div><p class="eyebrow">Care between visits</p><h1>Let’s talk.</h1><p class="lead">Say it once. Check the record we fill in for you.</p></div><button type="button" class="text-button" id="new-conversation">Start a new record</button></div><div class="chat-layout"><section class="conversation" aria-label="Conversation"><div class="chat-topics" aria-label="Conversation topic"><button id="topic-record" type="button">Record how I feel</button><button id="topic-care" type="button">Ask about my care</button></div><div id="chat-messages" class="chat-messages" role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions"></div><div id="chat-quick-replies" class="chat-quick-replies"></div><form id="chat-form" class="chat-compose"><label for="chat-input">Your message</label><textarea id="chat-input" rows="2" placeholder="Tell me what happened, or ask a question…"></textarea><div class="chat-compose-actions"><button type="button" class="voice-button" id="chat-speak"><span aria-hidden="true">◉</span><span id="chat-speak-label">Speak</span></button><button type="submit" class="primary" id="chat-send">Send <span aria-hidden="true">↑</span></button></div><p class="field-note" id="chat-voice-status" role="status"></p><div class="voice-options"><label for="voice-language">Speaking language<select id="voice-language"><option value="en">English</option><option value="zh">中文 Mandarin</option></select></label><label class="audio-file-button" for="chat-audio-file">Use an audio file<input type="file" id="chat-audio-file" accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg,.aiff"></label></div><p class="tiny voice-explainer">When you finish speaking, check and edit the transcript, then choose Use this text to fill your record. First use of voice downloads a speech model; the recording is transcribed on this device.</p><p id="chat-error" class="error" role="alert"></p></form></section><aside class="chat-record" aria-labelledby="chat-record-title"><div id="chat-record-content"></div><p class="tiny">A draft is saved to your records only when you choose <strong>Save record</strong>.</p></aside></div><p class="chat-bottom-note">You can also <a href="#care">read or add your care instructions</a>, or <a href="#records">see saved records</a>.</p>`;
    const field=container.querySelector('#chat-input'), messages=container.querySelector('#chat-messages'), error=container.querySelector('#chat-error');
    const status=container.querySelector('#chat-voice-status'), speak=container.querySelector('#chat-speak'), send=container.querySelector('#chat-send');
    const transcriptActions=document.createElement('div');
    transcriptActions.id='transcript-actions';transcriptActions.className='transcript-actions hidden';
    transcriptActions.innerHTML='<button type="button" class="secondary" id="review-transcript">Review transcript</button>';
    status.after(transcriptActions);
    const transcriptDialog=document.createElement('dialog');
    transcriptDialog.id='transcript-review';transcriptDialog.setAttribute('aria-labelledby','transcript-title');
    transcriptDialog.innerHTML='<div class="dialog-head"><h2 id="transcript-title">Check what I heard.</h2><button type="button" class="icon-button" id="close-transcript" aria-label="Close transcript review">×</button></div><p>You can fix any words before they go into the conversation or your record.</p><form id="transcript-form"><label for="voice-transcript">Your words</label><textarea id="voice-transcript" rows="5" aria-describedby="transcript-help" spellcheck="true"></textarea><p id="transcript-help" class="small">Change any words that were misheard. You won’t need to enter these details again.</p><p id="transcript-error" class="error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" id="cancel-transcript">Cancel</button><button type="submit" class="primary" id="use-transcript">Use this text</button></div></form>';
    container.append(transcriptDialog);
    const transcriptField=transcriptDialog.querySelector('#voice-transcript');
    const transcriptError=transcriptDialog.querySelector('#transcript-error');
    const useTranscript=transcriptDialog.querySelector('#use-transcript');
    const reviewTranscript=transcriptActions.querySelector('#review-transcript');
    function refreshTranscriptAction(){transcriptActions.classList.toggle('hidden',!chat.pendingTranscript);}
    function openTranscript(){
      if(!active||!chat.pendingTranscript)return;
      transcriptField.value=chat.pendingTranscript.text;transcriptError.textContent='';useTranscript.disabled=false;
      transcriptDialog.returnValue='';if(!transcriptDialog.open)transcriptDialog.showModal();transcriptField.focus();
    }
    function reviewRecognizedWords(text){
      if(!active||!String(text||'').trim())return;
      chat.pendingTranscript={text:String(text).trim()};persist();refreshTranscriptAction();
      status.textContent='Your transcript is ready. Check the words before using them.';openTranscript();
    }
    transcriptField.addEventListener('input',()=>{if(chat.pendingTranscript){chat.pendingTranscript.text=transcriptField.value;persist();}transcriptError.textContent='';});
    reviewTranscript.addEventListener('click',openTranscript);
    for(const button of ['close-transcript','cancel-transcript'])transcriptDialog.querySelector('#'+button).addEventListener('click',()=>transcriptDialog.close('later'));
    transcriptDialog.addEventListener('close',()=>{
      if(!active||!chat.pendingTranscript)return;
      chat.pendingTranscript.text=transcriptField.value;persist();refreshTranscriptAction();
      status.textContent='Your transcript is kept here. Choose Review transcript when you’re ready.';reviewTranscript.focus();
    });
    transcriptDialog.querySelector('#transcript-form').addEventListener('submit',event=>{
      event.preventDefault();if(!chat.pendingTranscript||useTranscript.disabled)return;
      const text=transcriptField.value.trim();
      if(!text){transcriptError.textContent='Please add a few words, or choose Cancel to keep this for later.';transcriptField.focus();return;}
      useTranscript.disabled=true;delete chat.pendingTranscript;persist();refreshTranscriptAction();
      transcriptDialog.close('used');status.textContent='Your checked words have been added to the conversation.';
      receive(text,{preserveComposer:true});field.focus();
    });

    function sourceHTML(source) {
      if (!source) return '';
      return `<div class="chat-source">${source.plain?.length?`<ul>${source.plain.map(x=>`<li>${escape(x)}</li>`).join('')}</ul>`:''}${source.passages?.length?`<details><summary>Read the source passage</summary><blockquote>${source.passages.map(escape).join('\n\n')}</blockquote></details>`:''}<p class="tiny">Source: ${source.url?`<a href="${escape(source.url)}" target="_blank" rel="noopener">${escape(source.title)} ↗</a>`:`<a href="#care">${escape(source.source)}</a>`}</p>${source.question?`<button type="button" class="text-button keep-chat-question" data-question="${escape(source.question)}">Keep this question for my team</button>`:''}</div>`;
    }
    function renderMessages() {
      messages.innerHTML=chat.messages.map(m=>`<div class="chat-message ${m.role==='user'?'from-patient':'from-companion'}"><p class="message-who">${m.role==='user'?'You':'Betweenwell'}</p><div class="message-text">${escape(m.text).replace(/\n/g,'<br>')}</div>${sourceHTML(m.source)}</div>`).join('');
      messages.querySelectorAll('.keep-chat-question').forEach(button=>button.addEventListener('click',()=>{onKeepQuestion(button.dataset.question);button.textContent='Question kept';button.disabled=true;}));
      messages.scrollTop=messages.scrollHeight;
      container.querySelector('#topic-record').setAttribute('aria-pressed',String(chat.intent==='record'));
      container.querySelector('#topic-care').setAttribute('aria-pressed',String(chat.intent==='care'));
      const replies=container.querySelector('#chat-quick-replies');
      replies.innerHTML=chat.pending?`<p class="tiny">You can speak, type, or choose an answer.</p><div>${(chat.pending.options||[]).map(x=>`<button type="button" data-reply="${escape(x)}">${escape(x)}</button>`).join('')}<button type="button" id="chat-skip">Skip this question</button></div>`:!chat.draft?`<button type="button" id="chat-try-example">Try a complete example</button>`:'';
      replies.querySelectorAll('[data-reply]').forEach(button=>button.addEventListener('click',()=>receive(button.dataset.reply)));
      replies.querySelector('#chat-skip')?.addEventListener('click',()=>{if(chat.pending){chat.skipped.push(chat.pending.key);chat.pending=null;followUp();update();}});
      replies.querySelector('#chat-try-example')?.addEventListener('click',()=>{chat.intent='record';receive(example(mode));});
    }
    function renderRecord() {
      const region=container.querySelector('#chat-record-content');
      const data=chat.draft||chat.lastSaved;
      if(!data){region.innerHTML='<p class="eyebrow">Filled in for you</p><h2 id="chat-record-title">Your record will appear here.</h2><p class="small">Symptoms, everyday effects, medicines and measurements are added as you describe them. You won’t need to enter them again.</p>';return;}
      region.innerHTML=`<p class="eyebrow">${chat.draft?'Filled in from our conversation':'Confirmed by you'}</p><h2 id="chat-record-title">${chat.draft?'Check your record.':'Your record is saved.'}</h2><div class="chat-record-data">${recordData(data)}</div>${chat.draft?`<div class="record-card-actions"><button class="primary" type="button" id="chat-save-record">Save record <span aria-hidden="true">✓</span></button><button class="secondary" type="button" id="chat-correct-record">Change something</button><button class="text-button" type="button" id="chat-edit-details">Edit details myself</button></div><p class="tiny">Only details you have given us appear here. You can save without answering every question.</p>`:'<a class="secondary" href="#records">View my records →</a>'}`;
      region.querySelector('#chat-save-record')?.addEventListener('click',()=>{
        if(!chat.draft)return;
        const saved=onSave(chat.draft);chat.lastSaved=saved;chat.draft=null;chat.pending=null;chat.skipped=[];
        add('assistant','Your record is saved. You can find it in My records. Is there something in your care instructions you would like explained?');update();
      });
      region.querySelector('#chat-correct-record')?.addEventListener('click',()=>{chat.pending=null;add('assistant','Tell me what to change. For example, “It was three times, not two.” I’ll update the record for you.');update();field.focus();});
      region.querySelector('#chat-edit-details')?.addEventListener('click',()=>onEdit(chat.draft));
    }
    function update(){persist();renderMessages();renderRecord();}
    function followUp(){
      chat.pending=C.nextQuestion(chat.draft,chat.skipped||[]);
      if(chat.pending)add('assistant',chat.pending.title+(chat.pending.help?' '+chat.pending.help:''));
      else add('assistant','I’ve filled in your record. Please check it below. Tell me if anything needs changing, or choose Save record.');
    }
    function careAnswer(text){
      const vague=/^(?:and |what about |what does that|why is that|how about|那|这个|这是什么意思)/i.test(text);
      const query=vague&&chat.lastCareQuestion?chat.lastCareQuestion+' '+text:text;
      const result=C.answerQuestion(query,plan,mode);chat.lastCareQuestion=query;add('assistant',result.text,{source:result});
    }
    function receive(text,{preserveComposer=false}={}){
      text=String(text||'').trim();if(!text||!active)return;
      error.textContent='';if(!preserveComposer)field.value='';add('user',text);
      const isCareQuestion=/^(?:what|why|can|when|how|should|could|is|are|do|does)\b|^(?:为什么|什么|能不能|怎么|是否)/i.test(text);
      if(chat.intent==='care'||isCareQuestion){careAnswer(text);update();return;}
      if(/^(?:save(?: my| this| the)? record|保存(?:记录)?)[.!。！]?$/i.test(text)&&chat.draft){add('assistant','Your record is ready. Choose Save record when you have checked it.');update();return;}
      if(chat.pending){
        const result=C.answerFollowUp(chat.draft,chat.pending,text);
        if(result.understood){chat.draft=result.draft;chat.pending=null;followUp();}
        else {chat.draft=C.mergeDraft(chat.draft,text,mode);add('assistant','I’ve kept your words. '+chat.pending.title+' You can also skip this question.');}
      } else {chat.draft=C.mergeDraft(chat.draft,text,mode);chat.lastSaved=null;followUp();}
      update();
    }
    function updateVoice(info){
      if(!active)return;
      const state=info.state||'';recording=['recording','listening'].includes(state);requesting=state==='requesting';busy=['loading','transcribing','processing','preparing'].includes(state);
      const label=container.querySelector('#chat-speak-label');label.textContent=recording?'Finish speaking':requesting?'Cancel microphone request':busy?'Working…':'Speak';
      speak.classList.toggle('listening',recording);speak.disabled=busy;send.disabled=recording||busy;
      lastStatus=info.message||'';status.textContent=lastStatus;
      let retry=container.querySelector('#voice-retry-actions');
      if(retry)retry.remove();
      if(state==='error'&&info.canRetry){retry=document.createElement('div');retry.id='voice-retry-actions';retry.className='voice-retry-actions';retry.innerHTML='<button type="button" class="text-button" id="retry-audio">Retry this recording</button><button type="button" class="text-button" id="keep-audio">Keep a copy of the recording</button>';status.after(retry);retry.querySelector('#retry-audio').addEventListener('click',()=>controller.retryLastRecording());retry.querySelector('#keep-audio').addEventListener('click',()=>{const audio=controller.getLastAudio();if(!audio)return;const url=URL.createObjectURL(audio);const link=document.createElement('a');link.href=url;link.download='Betweenwell-recording.'+(audio.type.includes('mp4')?'m4a':audio.type.includes('wav')?'wav':'webm');link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});}
    }
    if(window.BetweenwellVoice){controller=window.BetweenwellVoice.create({getLanguage:()=>language,onText:reviewRecognizedWords,onStatus:updateVoice,preferNative:false});}
    else status.textContent='Voice tools could not load. Reload this page to try again.';
    container.querySelector('#voice-language').addEventListener('change',event=>{language=event.target.value;});
    speak.addEventListener('click',()=>{if(!controller)return;if(requesting)controller.cancel();else if(recording)controller.stop();else controller.start();});
    container.querySelector('#chat-audio-file').addEventListener('change',event=>{const file=event.target.files?.[0];if(file&&controller)controller.transcribeFile(file);event.target.value='';});
    container.querySelector('#chat-form').addEventListener('submit',event=>{event.preventDefault();if(!field.value.trim()){error.textContent='Type a message or use Speak.';return;}receive(field.value);field.focus();});
    field.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();if(!send.disabled)container.querySelector('#chat-form').requestSubmit();}});
    container.querySelector('#topic-care').addEventListener('click',()=>{chat.intent='care';chat.pending=null;add('assistant','Ask about your care instructions, or a term that is unclear. You can speak or type your question.');update();field.focus();});
    container.querySelector('#topic-record').addEventListener('click',()=>{chat.intent='record';add('assistant',chat.draft?'Tell me what has changed, and I’ll update the draft.':intro);update();field.focus();});
    container.querySelector('#new-conversation').addEventListener('click',()=>{controller?.cancel();chat={messages:[{role:'assistant',text:intro}],draft:null,pending:null,skipped:[],intent:'record',lastCareQuestion:''};refreshTranscriptAction();update();field.focus();});
    update();refreshTranscriptAction();
    if(chat.pendingTranscript)status.textContent='You have a transcript to check. Choose Review transcript to continue.';
    dispose=()=>{if(!active)return;active=false;if(transcriptDialog.open)transcriptDialog.close('leave');controller?.cancel();persist();};
  }
  function reset(mode){dispose();try{localStorage.removeItem('betweenwell-conversation-v2-'+mode);}catch{}}
  function confirmed(mode,record){try{const key='betweenwell-conversation-v2-'+mode;const chat=JSON.parse(localStorage.getItem(key));if(chat&&(record._fromChat||chat.lastSaved?.id===record.id||chat.draft?.id===record.id)){chat.lastSaved=record;chat.draft=null;chat.pending=null;chat.skipped=[];chat.messages.push({role:'assistant',text:'Your edited record is saved. You can find it in My records.'});localStorage.setItem(key,JSON.stringify(chat));}}catch{}}
  window.BetweenwellChat={mount,unmount:()=>dispose(),reset,confirmed};
})();
