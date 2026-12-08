(function (root) {
  'use strict';
  const scriptURL = typeof document !== 'undefined' && document.currentScript?.src;
  const MAX_SECONDS = 120;
  const RATE = 16000;

  function languageName(value) {
    return /^(?:zh|chinese|mandarin)/i.test(String(value || '')) ? 'chinese' : 'english';
  }
  function averageChannels(channels) {
    if (!channels.length) return new Float32Array();
    const output = new Float32Array(channels[0].length);
    for (const channel of channels) for (let i = 0; i < output.length; i++) output[i] += (channel[i] || 0) / channels.length;
    return output;
  }
  function resample(samples, sourceRate, targetRate = RATE) {
    if (sourceRate === targetRate) return new Float32Array(samples);
    if (!(sourceRate > 0) || !(targetRate > 0)) throw new Error('Invalid sample rate');
    const length = Math.round(samples.length * targetRate / sourceRate);
    const output = new Float32Array(length);
    const ratio = sourceRate / targetRate;
    for (let i = 0; i < length; i++) {
      const position = i * ratio, left = Math.floor(position), right = Math.min(left + 1, samples.length - 1);
      output[i] = (samples[left] || 0) * (1 - position + left) + (samples[right] || 0) * (position - left);
    }
    return output;
  }
  function rms(samples) {
    if (!samples.length) return 0;
    let sum = 0;
    for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / samples.length);
  }
  function support() {
    return {
      secure: root.isSecureContext !== false,
      microphone: !!(root.navigator?.mediaDevices?.getUserMedia && root.MediaRecorder),
      native: !!(root.SpeechRecognition || root.webkitSpeechRecognition),
      localTranscription: !!(root.Worker && root.WebAssembly && (root.AudioContext || root.webkitAudioContext)),
    };
  }
  function microphoneError(error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Microphone access was not allowed. Enable it for this page, or open this link in Safari or Chrome. You can also choose an audio recording.';
    if (error?.name === 'NotFoundError') return 'No microphone was found. Connect a microphone or choose an audio recording.';
    if (error?.name === 'NotReadableError') return 'The microphone is unavailable or being used by another app. Close the other recording and try again.';
    return 'This browser could not start the microphone. Open the link in Safari or Chrome, or choose an audio recording.';
  }
  function create(options = {}) {
    const onText = typeof options.onText === 'function' ? options.onText : () => {};
    const onStatus = typeof options.onStatus === 'function' ? options.onStatus : () => {};
    const getLanguage = options.getLanguage || (() => root.navigator?.language || 'en-US');
    let state = 'idle', recording = false, recorder = null, stream = null, native = null, worker = null;
    let chunks = [], lastAudio = null, activeJob = null, permissionRequest = null, sequence = 0, epoch = 0, stopTimer = null, nativeTimer = null;
    let cancelled = false, nativeText = '', delivered = false;
    const status = (next, message, extra = {}) => { state = next; onStatus({ state: next, message, recording, ...extra }); };
    const stopTracks = () => { if (stream) stream.getTracks().forEach(track => track.stop()); stream = null; };
    const clearTimers = () => { clearTimeout(stopTimer); clearTimeout(nativeTimer); stopTimer = null; nativeTimer = null; };
    const recordingError = (code, message) => { recording = false; clearTimers(); stopTracks(); status('error', message, { code, canRetry: !!lastAudio, needsExternalBrowser: ['microphone', 'microphone_timeout', 'unsupported'].includes(code) }); };
    const language = () => languageName(getLanguage());

    function ensureWorker() {
      if (worker) return worker;
      if (!support().localTranscription) throw new Error('Local transcription is unavailable in this browser. Open the link in Safari or Chrome.');
      const base = scriptURL || (typeof location !== 'undefined' ? location.href.split('#')[0] : '');
      worker = new Worker(new URL('transcribe.worker.js', base), { type: 'module', name: 'betweenwell-speech' });
      const created = worker;
      worker.onmessage = event => {
        if (worker !== created) return;
        const data = event.data || {};
        if (data.type === 'model') {
          if (recording) status('recording', 'Recording. Tap Stop when you are finished. Speech recognition is being prepared.', { method: 'local', modelState: data.state });
          else if (activeJob) status('loading', data.message, { progress: data.progress, method: 'local', canRetry: !!lastAudio });
          return;
        }
        if (!activeJob || data.id !== activeJob.id) return;
        if (data.type === 'processing') { status('transcribing', data.message, { method: 'local', canRetry: !!lastAudio }); return; }
        const job = activeJob;
        if (data.type === 'result') {
          clearTimeout(job.timeout); activeJob = null;
          status('ready', 'Your recording is transcribed. Please check the words before using them.', { method: 'local' });
          onText(data.text); job.resolve(data.text);
        } else if (data.type === 'error') {
          clearTimeout(job.timeout); activeJob = null;
          status('error', data.message, { code: data.code, method: 'local', canRetry: !!lastAudio });
          job.resolve(null);
        }
      };
      worker.onerror = () => {
        if (worker !== created) return;
        if (activeJob) { clearTimeout(activeJob.timeout); activeJob.resolve(null); activeJob = null; }
        worker?.terminate(); worker = null;
        status('error', 'Speech recognition could not load in this browser. Your recording is kept here to retry. You can also open the link in Safari or Chrome.', { code: 'worker_load', canRetry: !!lastAudio, needsExternalBrowser: true });
      };
      return worker;
    }

    async function decodeAudio(blob) {
      if (blob.size > 20 * 1024 * 1024) throw new Error('Please choose an audio file smaller than 20 MB.');
      const Context = root.AudioContext || root.webkitAudioContext;
      if (!Context) throw new Error('This browser cannot read audio files. Open the link in Safari or Chrome.');
      const context = new Context();
      try {
        const audio = await context.decodeAudioData(await blob.arrayBuffer());
        if (audio.duration > MAX_SECONDS) throw new Error('Please use a recording of two minutes or less.');
        if (audio.duration < 0.25) throw new Error('The recording is too short. Please record a few words.');
        const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
        const samples = resample(averageChannels(channels), audio.sampleRate);
        if (rms(samples) < 0.0015) throw new Error('The recording is very quiet. Move closer to the microphone and try again.');
        return samples;
      } finally { await context.close().catch(() => {}); }
    }

    async function transcribeFile(file) {
      if (!file) return null;
      if (recording || activeJob) { status(state, 'Please finish the current recording first.', { canRetry: !!lastAudio }); return null; }
      cancelled = false;
      lastAudio = file;
      const token = epoch;
      status('transcribing', 'Reading your recording. Your audio stays in this browser.', { method: 'local', canRetry: true });
      try {
        const audio = await decodeAudio(file);
        if (token !== epoch || cancelled) return null;
        const localWorker = ensureWorker();
        return await new Promise(resolve => {
          const id = ++sequence;
          const timeout = setTimeout(() => {
            if (!activeJob || activeJob.id !== id) return;
            activeJob = null; worker?.terminate(); worker = null;
            status('error', 'Speech recognition is taking longer than expected. Your recording is kept here to retry.', { code: 'timeout', canRetry: true });
            resolve(null);
          }, 5 * 60 * 1000);
          activeJob = { id, resolve, timeout };
          status('loading', 'Preparing speech recognition. First use downloads a model; this can take a minute. Your audio stays in this browser.', { method: 'local', canRetry: true });
          localWorker.postMessage({ type: 'transcribe', id, audio, language: language() }, [audio.buffer]);
        });
      } catch (error) {
        if (token === epoch && !cancelled) status('error', error?.message || 'This audio file could not be read. Try a WAV, MP3 or M4A file.', { code: 'audio_decode', canRetry: true });
        return null;
      }
    }

    function requestCapture(token) {
      return new Promise((resolve, reject) => {
        let settled = false, timer;
        const request = { cancel: () => finish(null) };
        const finish = (capture, error) => {
          if (settled) return;
          settled = true; clearTimeout(timer);
          if (permissionRequest === request) permissionRequest = null;
          if (error) reject(error); else resolve(capture);
        };
        permissionRequest = request;
        timer = setTimeout(() => {
          if (!settled && token === epoch && !cancelled) {
            ++epoch;
            recordingError('microphone_timeout', 'The microphone permission request did not complete. This in-app browser may be blocking it. Open this link in Safari or Chrome, or choose an audio recording.');
          }
          finish(null);
        }, 15000);
        try {
          root.navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }).then(capture => {
            if (settled || token !== epoch || cancelled) {
              capture.getTracks().forEach(track => track.stop());
              finish(null);
              return;
            }
            finish(capture);
          }, error => finish(null, error));
        } catch (error) { finish(null, error); }
      });
    }

    async function startLocal() {
      const capability = support();
      if (!capability.secure || !capability.microphone) {
        recordingError('unsupported', 'Microphone recording is unavailable in this browser. Open this link in Safari or Chrome, or choose an audio recording.');
        return false;
      }
      if (!capability.localTranscription) {
        recordingError('unsupported', 'This browser cannot prepare local speech recognition. Open this link in Safari or Chrome.');
        return false;
      }
      cancelled = false;
      const token = ++epoch;
      status('requesting', 'Allow microphone access when your browser asks.', { method: 'local' });
      try {
        const capture = await requestCapture(token);
        if (!capture) return false;
        if (token !== epoch || cancelled) { capture.getTracks().forEach(track => track.stop()); return false; }
        stream = capture; chunks = [];
        const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(type => root.MediaRecorder.isTypeSupported?.(type));
        recorder = mimeType ? new root.MediaRecorder(stream, { mimeType }) : new root.MediaRecorder(stream);
        const current = recorder, recordingChunks = [];
        current.ondataavailable = event => { if (event.data?.size) recordingChunks.push(event.data); };
        current.onerror = event => { if (token === epoch && !cancelled) recordingError('recording', microphoneError(event.error)); };
        current.onstop = async () => {
          const audio = new Blob(recordingChunks, { type: current.mimeType || mimeType || 'audio/webm' });
          capture.getTracks().forEach(track => track.stop());
          if (stream === capture) stream = null;
          if (recorder === current) recorder = null;
          if (cancelled || token !== epoch) return;
          recording = false; clearTimers();
          if (!audio.size) { recordingError('empty', 'No audio was recorded. Check the microphone and try again.'); return; }
          lastAudio = audio;
          await transcribeFile(audio);
        };
        current.start(); recording = true;
        status('recording', 'Recording. Speak naturally, then tap Stop. You can check the transcript before it fills your record.', { method: 'local' });
        stopTimer = setTimeout(() => stop(), MAX_SECONDS * 1000);
        return true;
      } catch (error) {
        if (token === epoch && !cancelled) recordingError('microphone', microphoneError(error));
        return false;
      }
    }

    function finishNative() {
      clearTimers(); recording = false; native = null;
      if (cancelled || delivered) return;
      const text = nativeText.trim();
      if (text) {
        delivered = true; status('ready', 'Your recording is transcribed. Please check the words before using them.', { method: 'native' }); onText(text);
      } else {
        status('error', 'The browser speech service did not return any words. Try local recording, or open this link in Safari or Chrome.', { code: 'native_no_result', method: 'native', needsExternalBrowser: true });
      }
    }
    function startNative() {
      const Recognition = root.SpeechRecognition || root.webkitSpeechRecognition;
      if (!Recognition) return startLocal();
      cancelled = false; nativeText = ''; delivered = false;
      const recognizer = new Recognition(); native = recognizer;
      recognizer.lang = language() === 'chinese' ? 'zh-CN' : 'en-US';
      recognizer.interimResults = true; recognizer.continuous = true;
      let errorSeen = false;
      recognizer.onstart = () => { if (native !== recognizer) return; clearTimeout(nativeTimer); status('recording', 'Listening using your browser’s speech service. Tap Stop when you are finished.', { method: 'native' }); };
      recognizer.onresult = event => {
        if (native !== recognizer) return;
        nativeText = Array.from(event.results, result => result[0]?.transcript || '').join(' ');
        status('recording', nativeText || 'Listening…', { method: 'native', transcript: nativeText });
      };
      recognizer.onerror = event => {
        if (native !== recognizer) return;
        errorSeen = true; clearTimers(); recording = false; native = null;
        try { recognizer.abort(); } catch {}
        status('error', event.error === 'not-allowed' ? microphoneError({ name: 'NotAllowedError' }) : 'The browser speech service is unavailable. Try local recording, or open this link in Safari or Chrome.', { code: 'native_' + event.error, method: 'native', needsExternalBrowser: true });
      };
      recognizer.onend = () => { if (!errorSeen && native === recognizer) finishNative(); };
      try {
        recording = true;
        status('requesting', 'Starting your browser’s speech service…', { method: 'native' });
        recognizer.start();
        nativeTimer = setTimeout(() => { if (native === recognizer) { try { recognizer.abort(); } catch {} finishNative(); } }, 6500);
        stopTimer = setTimeout(() => stop(), MAX_SECONDS * 1000);
        return true;
      } catch (error) {
        native = null; recordingError('native_start', microphoneError(error)); return false;
      }
    }
    function start(settings = {}) {
      if (recording) return stop();
      if (activeJob || state === 'transcribing' || state === 'loading' || state === 'requesting') return false;
      return settings.method === 'native' || (options.preferNative && settings.method !== 'local') ? startNative() : startLocal();
    }
    function stop() {
      clearTimeout(stopTimer); stopTimer = null;
      recording = false;
      if (permissionRequest) { cancel(); return true; }
      if (recorder && recorder.state !== 'inactive') {
        status('transcribing', 'Recording finished. Turning your recording into words…', { method: 'local', canRetry: !!lastAudio });
        recorder.stop(); stopTracks();
        return true;
      }
      if (native) {
        const recognizer = native;
        status('transcribing', 'Recording finished. Checking the words from your browser…', { method: 'native' });
        try { recognizer.stop(); } catch {}
        if (nativeText.trim()) finishNative();
        else nativeTimer = setTimeout(() => { if (native === recognizer) { try { recognizer.abort(); } catch {} finishNative(); } }, 2000);
        return true;
      }
      return false;
    }
    function cancel() {
      cancelled = true; ++epoch; clearTimers(); recording = false;
      permissionRequest?.cancel();
      const current = recorder; recorder = null;
      if (current && current.state !== 'inactive') { try { current.stop(); } catch {} }
      if (native) { const currentNative = native; native = null; try { currentNative.abort(); } catch {} }
      stopTracks(); chunks = [];
      if (activeJob) { clearTimeout(activeJob.timeout); activeJob.resolve(null); activeJob = null; }
      worker?.terminate(); worker = null;
      status('idle', 'Recording stopped.');
    }
    return {
      start, stop, cancel, transcribeFile,
      retryLastRecording: () => lastAudio ? transcribeFile(lastAudio) : Promise.resolve(null),
      getLastAudio: () => lastAudio,
      support,
      get state() { return state; },
      get isRecording() { return recording; },
      get isBusy() { return !!activeJob || ['transcribing', 'loading', 'requesting'].includes(state); },
    };
  }
  const api = { create, support, languageName, resample, averageChannels, rms };
  root.BetweenwellVoice = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
