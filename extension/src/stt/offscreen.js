// Speech-to-text — offscreen document (ES module). background.js opens it and sends
//   { target:'ar-stt-offscreen', type:'STT_RUN', job:{ jobId, code, url, engine, model, language, groqKey, geminiKey } }
// and gets back { ok:true, engine, model, lang, text, segments, device?, duration, ms } or { ok:false, error, message }.
// Progress goes out as chrome.runtime.sendMessage({ type:'AR_STT_PROGRESS', jobId, code, stage, pct }).
// The Groq key only lives in this message and the Authorization header; it is never logged or stored here.
import { SttError, decodeTo16k, encodeWav16, groqTranscribe, GROQ_MAX_BYTES, geminiTranscribe, GEMINI_MAX_INLINE, normLang } from './stt-core.js';

let local = null;                                  // engine-local.js is loaded only when the local engine is used
const loadLocal = () => (local = local || import('./engine-local.js'));

function progress(job, stage, pct, extra) {
  const m = { type: 'AR_STT_PROGRESS', jobId: job.jobId, code: job.code || '', stage, pct: Math.max(0, Math.min(100, Math.round(pct))) };
  if (extra && extra.total) { m.loaded = extra.loaded; m.total = extra.total; }
  chrome.runtime.sendMessage(m).catch(() => {});
}

async function fetchVideo(job) {
  let res;
  try { res = await fetch(job.url, { credentials: 'omit', cache: 'no-store' }); }
  catch (e) { throw new SttError('FETCH_FAILED', String((e && e.message) || e)); }
  if (res.status === 403 || res.status === 410) throw new SttError('URL_EXPIRED', 'HTTP ' + res.status, { status: res.status });
  if (!res.ok) throw new SttError('FETCH_FAILED', 'HTTP ' + res.status, { status: res.status });
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) { const b = await res.blob(); progress(job, 'fetch', 100); return b; }
  const reader = res.body.getReader(), parts = [];
  let got = 0, last = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    const pct = Math.floor(100 * got / total);
    if (pct !== last) { last = pct; progress(job, 'fetch', pct); }
  }
  return new Blob(parts, { type: res.headers.get('content-type') || 'video/mp4' });
}

async function run(job) {
  const t0 = performance.now();
  if (!job || !job.url) throw new SttError('NO_URL', 'No video link');
  const engine = job.engine === 'groq' || job.engine === 'gemini' ? job.engine : 'local';
  const language = normLang(job.language);
  progress(job, 'fetch', 0);
  let blob;
  if (job.data) {                                    // the file already came with the job (base64, fetched by the worker or the Instagram tab)
    const bin = atob(job.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    blob = new Blob([u8], { type: job.mime || 'video/mp4' });
    progress(job, 'fetch', 100);
  } else blob = await fetchVideo(job);

  if (engine === 'gemini') {
    let file = blob, mime = blob.type || 'video/mp4', duration = null;
    if (blob.size > GEMINI_MAX_INLINE) {             // too big to send inline → send only the speech band as 16 kHz WAV
      progress(job, 'decode', 0);
      const dec = await decodeTo16k(await blob.arrayBuffer());
      duration = dec.duration;
      file = encodeWav16(dec.audio); mime = 'audio/wav';
      progress(job, 'decode', 100);
      if (file.size > GEMINI_MAX_INLINE) throw new SttError('GEMINI_TOO_LARGE', 'Audio is longer than Gemini accepts inline');
    }
    progress(job, 'transcribe', 0);
    const model = job.model === 'lite' ? 'lite' : 'flash';
    const r = await geminiTranscribe({ key: job.geminiKey, file, mime, model, language });
    progress(job, 'transcribe', 100);
    return { ok: true, engine: 'gemini', model, lang: r.lang || language, text: r.text, segments: r.segments,
      duration: duration || r.duration, ms: { total: Math.round(performance.now() - t0) } };
  }

  if (engine === 'groq') {
    let file = blob, filename = (job.code || 'reel') + '.mp4', duration = null;
    if (blob.size > GROQ_MAX_BYTES) {                // too big to upload as-is → send only the speech band as 16 kHz WAV
      progress(job, 'decode', 0);
      const dec = await decodeTo16k(await blob.arrayBuffer());
      duration = dec.duration;
      file = encodeWav16(dec.audio); filename = (job.code || 'reel') + '.wav';
      progress(job, 'decode', 100);
      if (file.size > GROQ_MAX_BYTES) throw new SttError('GROQ_TOO_LARGE', 'Audio is longer than Groq accepts (25 MB)');
    }
    progress(job, 'transcribe', 0);
    const model = job.model === 'large' ? 'large' : 'turbo';
    const r = await groqTranscribe({ key: job.groqKey, file, filename, model, language });
    progress(job, 'transcribe', 100);
    return { ok: true, engine: 'groq', model, lang: r.lang || language, text: r.text, segments: r.segments,
      duration: r.duration || duration, ms: { total: Math.round(performance.now() - t0) } };
  }

  progress(job, 'decode', 0);
  const dec = await decodeTo16k(await blob.arrayBuffer());
  progress(job, 'decode', 100);
  if (dec.peak < 0.002) throw new SttError('NO_SPEECH', 'The audio is silent');
  const mod = await loadLocal();
  const r = await mod.transcribeLocal({
    audio: dec.audio, duration: dec.duration, model: job.model, language,
    onProgress: (stage, pct, extra) => progress(job, stage, pct, extra)
  });
  return { ok: true, engine: 'local', model: r.model, device: r.device, lang: r.lang, text: r.text, segments: r.segments,
    duration: Math.round(dec.duration * 100) / 100, ms: Object.assign({ total: Math.round(performance.now() - t0) }, r.ms) };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'ar-stt-offscreen') return;
  if (msg.type === 'STT_PING') { sendResponse({ ok: true }); return; }
  if (msg.type === 'STT_UNLOAD') {
    (local ? local.then((m) => m.unload()) : Promise.resolve()).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type !== 'STT_RUN') return;
  run(msg.job).then(sendResponse, (e) => {
    const code = (e && e.code) || 'TRANSCRIBE_FAILED';
    const out = { ok: false, error: code, detail: String((e && e.message) || e).slice(0, 300) };
    if (e && e.status) out.status = e.status;
    if (e && e.retryAfter != null) out.retryAfter = e.retryAfter;
    sendResponse(out);
  });
  return true;
});
