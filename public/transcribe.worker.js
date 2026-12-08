// Transformers.js and ONNX Runtime are bundled locally. Model weights are
// downloaded from Hugging Face once and cached by the browser where available.
import { pipeline, env } from './vendor/voice/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('./vendor/voice/ort-wasm-simd-threaded.jsep.mjs', import.meta.url).href,
  wasm: new URL('./vendor/voice/ort-wasm-simd-threaded.jsep.wasm', import.meta.url).href,
};

let transcriberPromise;
let busy = false;
const send = data => self.postMessage(data);

async function getTranscriber() {
  if (!transcriberPromise) {
    send({ type: 'model', state: 'loading', message: 'Preparing speech recognition. The first use downloads a speech model; later uses are faster.' });
    transcriberPromise = pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: progress => {
        if (progress.status === 'progress') {
          send({ type: 'model', state: 'loading', message: 'Downloading speech recognition. Your recording stays in this browser.', progress: Number.isFinite(progress.progress) ? Math.round(progress.progress) : null });
        } else if (progress.status === 'ready') {
          send({ type: 'model', state: 'ready', message: 'Speech recognition is ready.' });
        }
      },
    }).catch(error => {
      transcriberPromise = null;
      throw error;
    });
  }
  return transcriberPromise;
}

self.onmessage = async event => {
  const data = event.data || {};
  if (data.type === 'prepare') {
    try {
      await getTranscriber();
      send({ type: 'prepared', id: data.id });
    } catch {
      send({ type: 'error', id: data.id, code: 'model_load', message: 'The speech model could not be loaded. Check your internet connection and try again.' });
    }
    return;
  }
  if (data.type !== 'transcribe') return;
  if (busy) {
    send({ type: 'error', id: data.id, code: 'busy', message: 'Please wait for the current recording to finish.' });
    return;
  }
  busy = true;
  try {
    const audio = data.audio;
    if (!(audio instanceof Float32Array) || audio.length < 4000 || audio.length > 16000 * 120) {
      throw new Error('invalid_audio');
    }
    const transcriber = await getTranscriber();
    send({ type: 'processing', id: data.id, message: 'Turning your recording into words. This may take a moment.' });
    const result = await transcriber(audio, {
      language: data.language === 'chinese' ? 'chinese' : 'english',
      task: 'transcribe',
      chunk_length_s: 20,
      stride_length_s: 3,
      return_timestamps: false,
      do_sample: false,
      num_beams: 1,
      max_new_tokens: 192,
    });
    const text = String(result?.text || '').trim();
    if (!text || /^\s*\[(?:blank_audio|silence|no_speech)\]\s*$/i.test(text)) {
      send({ type: 'error', id: data.id, code: 'no_speech', message: 'No clear words were found. You can retry this recording or record again.' });
    } else {
      send({ type: 'result', id: data.id, text });
    }
  } catch (error) {
    send({ type: 'error', id: data.id, code: error?.message === 'invalid_audio' ? 'invalid_audio' : 'transcription_failed', message: 'The recording could not be transcribed. Your recording is still available to retry.' });
  } finally {
    busy = false;
  }
};
