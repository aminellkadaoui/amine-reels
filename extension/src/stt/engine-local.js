// Speech-to-text — LOCAL engine: Whisper through Transformers.js (ES module, runs in the offscreen document).
// WebGPU when the machine has it, WASM (single thread, CPU) otherwise. Model weights come from huggingface.co on first
// use and stay in the Cache API ("transformers-cache"); the library and the ONNX Runtime wasm ship in lib/transformers/.
//   transcribeLocal({ audio, duration, model:'small'|'turbo', language:''|'ar'|…, onProgress(stage, pct) })
//     → { engine:'local', model, device, lang, text, segments:[{start,end,text}], ms:{load,detect,transcribe} }
import { pipeline, env, Tensor, WhisperTextStreamer } from '../../lib/transformers/transformers.min.js';
import { SttError, normLang, chunksToSegments, joinText, SAMPLE_RATE } from './stt-core.js';

// ---- library setup: never load code from a CDN
const LIB = (globalThis.chrome && chrome.runtime && chrome.runtime.getURL)
  ? chrome.runtime.getURL('lib/transformers/')
  : new URL('../../lib/transformers/', import.meta.url).href;
env.allowLocalModels = false;
env.allowRemoteModels = true;
env.useBrowserCache = true;
env.useWasmCache = false;   // ORT imports the factory from our own file (a blob: import would break the extension CSP)
env.backends.onnx.wasm.wasmPaths = {
  mjs: LIB + 'ort-wasm-simd-threaded.asyncify.mjs',
  wasm: LIB + 'ort-wasm-simd-threaded.asyncify.wasm'
};
// Offscreen documents are not cross-origin isolated (no SharedArrayBuffer) → ORT runs one CPU thread.
if (!globalThis.crossOriginIsolated) env.backends.onnx.wasm.numThreads = 1;

// ---- the two models. Revisions are pinned so a repo change can never swap the weights under us.
// dtype per device: WebGPU wants fp16/q4 (MatMulNBits); q8 has no WebGPU kernels. WASM runs q8 / q4 on the CPU.
export const MODELS = {
  small: {
    repo: 'onnx-community/whisper-small', revision: '36050c46d777d46dc4b5f43f6d90574fc38f8732',
    dtype: {
      webgpu_f16: { encoder_model: 'fp16', decoder_model_merged: 'q4' },     // ≈ 410 MB
      webgpu: { encoder_model: 'fp32', decoder_model_merged: 'q4' },         // ≈ 590 MB
      wasm: { encoder_model: 'q8', decoder_model_merged: 'q8' }              // ≈ 250 MB
    }
  },
  turbo: {
    repo: 'onnx-community/whisper-large-v3-turbo', revision: '360ebcde2559d60bb474678be3c1de9ef347d01a',
    dtype: {
      webgpu_f16: { encoder_model: 'q4f16', decoder_model_merged: 'q4f16' }, // ≈ 565 MB
      webgpu: { encoder_model: 'q4', decoder_model_merged: 'q4' },           // ≈ 760 MB
      wasm: { encoder_model: 'q4', decoder_model_merged: 'q4' }              // ≈ 760 MB
    }
  }
};

let gpuInfo = null;
export async function deviceInfo(force) {
  if (force) gpuInfo = { device: 'wasm', f16: false, forced: true };
  if (gpuInfo) return gpuInfo;
  gpuInfo = { device: 'wasm', f16: false };
  try {
    if (globalThis.navigator && navigator.gpu) {
      const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (a) gpuInfo = { device: 'webgpu', f16: a.features.has('shader-f16') };
    }
  } catch (e) { /* no WebGPU */ }
  return gpuInfo;
}

let current = null;   // { key, pipe, device, model } — one model in memory at a time

async function loadPipe(model, onProgress, preferWasm) {
  const m = MODELS[model] || MODELS.small;
  const info = preferWasm ? { device: 'wasm', f16: false } : await deviceInfo();
  const variant = info.device === 'webgpu' ? (info.f16 ? 'webgpu_f16' : 'webgpu') : 'wasm';
  const key = m.repo + '|' + variant;
  if (current && current.key === key) return current;
  if (current) { try { await current.pipe.dispose(); } catch (e) { /* ignore */ } current = null; }
  // the tokenizer, processor and model load in parallel, each with its own total → sum the files ourselves.
  // Never report a lower number than before (a new large file can start late and lower the ratio).
  let last = -1;
  const files = {};
  const progress_callback = (p) => {
    if (!p || p.status !== 'progress' || !onProgress || !p.file) return;
    files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 };
    let loaded = 0, total = 0;
    for (const k in files) { loaded += files[k].loaded; total += files[k].total; }
    const pct = total ? Math.floor(100 * loaded / total) : 0;
    if (pct > last && Object.keys(files).some((f) => /\.onnx/.test(f))) { last = pct; onProgress('download', Math.min(99, pct), { loaded, total }); }
  };
  try {
    const pipe = await pipeline('automatic-speech-recognition', m.repo, {
      revision: m.revision, device: info.device, dtype: m.dtype[variant], progress_callback
    });
    current = { key, pipe, device: info.device, variant, model };
    if (onProgress) onProgress('download', 100);
    return current;
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (info.device === 'webgpu' && !preferWasm) {       // a broken GPU driver must not block the user: retry on the CPU
      console.warn('[stt] WebGPU failed, falling back to WASM:', msg);
      return loadPipe(model, onProgress, true);
    }
    if (/fetch|network|Failed to fetch|404|ERR_/i.test(msg)) throw new SttError('MODEL_DOWNLOAD_FAILED', msg);
    if (/memory|allocation|OOM|Aborted/i.test(msg)) throw new SttError('OUT_OF_MEMORY', msg);
    throw new SttError('MODEL_LOAD_FAILED', msg);
  }
}

// Whisper predicts the language as the first token after <|startoftranscript|>. One encoder + one decoder step
// on the first 30 s, then argmax over the language tokens only.
export async function detectLanguage(pipe, audio) {
  const gc = pipe.model.generation_config || {};
  const langToId = gc.lang_to_id;
  if (!langToId) return '';
  const { input_features } = await pipe.processor(audio.subarray(0, 30 * SAMPLE_RATE));
  const sot = BigInt(gc.decoder_start_token_id);
  const out = await pipe.model({ input_features, decoder_input_ids: new Tensor('int64', new BigInt64Array([sot]), [1, 1]) });
  const logits = out.logits;                                   // [1, 1, vocab]
  const vocab = logits.dims[logits.dims.length - 1];
  const data = logits.data, base = data.length - vocab;
  let best = null, bestV = -Infinity;
  for (const tok in langToId) {
    const v = Number(data[base + langToId[tok]]);
    if (v > bestV) { bestV = v; best = tok; }
  }
  return normLang(best);                                     // '<|ar|>' → 'ar'
}

let busy = Promise.resolve();
export function transcribeLocal(opts) {                       // one job at a time (the GPU is shared)
  const run = busy.then(() => doTranscribe(opts));
  busy = run.catch(() => {});
  return run;
}

async function doTranscribe({ audio, duration, model, language, onProgress }) {
  model = MODELS[model] ? model : 'small';
  const t0 = performance.now();
  const cur = await loadPipe(model, onProgress);
  const pipe = cur.pipe;
  const t1 = performance.now();
  let lang = normLang(language);
  if (!lang) {
    try { lang = await detectLanguage(pipe, audio); } catch (e) { console.warn('[stt] language detection failed:', e); }
  }
  const t2 = performance.now();
  // progress: the pipeline cuts long audio in 30 s windows that move by 20 s (stride 5 s each side)
  const total = duration || audio.length / SAMPLE_RATE;
  const windows = total <= 30 ? 1 : Math.ceil((total - 30) / 20) + 1;
  let done = 0, last = -1;
  const tell = (inWin) => {
    const pct = Math.min(99, Math.floor(100 * (done + Math.min(1, inWin / 30)) / windows));
    if (pct !== last && onProgress) { last = pct; onProgress('transcribe', pct); }
  };
  tell(0);
  const streamer = new WhisperTextStreamer(pipe.tokenizer, {
    skip_prompt: true,
    on_chunk_start: (t) => tell(t), on_chunk_end: (t) => tell(t),
    on_finalize: () => { done++; tell(0); }
  });
  let out;
  try {
    out = await pipe(audio, {
      language: lang || 'en', task: 'transcribe',
      return_timestamps: true, chunk_length_s: 30, stride_length_s: 5,
      streamer
    });
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/memory|allocation|OOM|Aborted/i.test(msg)) throw new SttError('OUT_OF_MEMORY', msg);
    throw new SttError('TRANSCRIBE_FAILED', msg);
  }
  const t3 = performance.now();
  if (onProgress) onProgress('transcribe', 100);
  const segments = chunksToSegments(out.chunks, total);
  return {
    engine: 'local', model, device: cur.device, variant: cur.variant, lang,
    text: segments.length ? joinText(segments) : String(out.text || '').trim(),
    segments,
    ms: { load: Math.round(t1 - t0), detect: Math.round(t2 - t1), transcribe: Math.round(t3 - t2) }
  };
}

export async function unload() {
  if (current) { try { await current.pipe.dispose(); } catch (e) { /* ignore */ } current = null; }
}
