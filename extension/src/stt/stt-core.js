// Speech-to-text — shared pieces with no model inside (ES module).
// Used by src/stt/offscreen.js (the extension) and by the test harness.
//   SttError(code, message)          errors carry a stable code (see ERROR CODES in src/stt/README.md)
//   normLang(x)                      'arabic' | 'Arabic' | 'ar' | '' → 'ar' | ''   (ISO-639-1, '' = auto)
//   decodeTo16k(arrayBuffer)         any audio/video file the browser can decode → { audio: Float32Array mono 16 kHz, duration }
//   encodeWav16(audio, rate)         Float32Array → Blob audio/wav (16-bit PCM, mono)
//   groqTranscribe({ key, file, filename, model, language, fetchImpl }) → { lang, text, segments }
//   geminiTranscribe({ key, file, mime, model, language, fetchImpl }) → { lang, text, segments }   (reel sent inline)
//   chunksToSegments(chunks, duration) transformers.js chunks → [{ start, end, text }]

export class SttError extends Error {
  constructor(code, message, extra) {
    super(message || code);
    this.code = code;
    if (extra) Object.assign(this, extra);
  }
}

// ---------------- languages ----------------
// Whisper language names ↔ ISO-639-1. Only the common ones are listed by name; any other 2–3 letter code passes through.
export const LANGS = {
  ar: 'arabic', en: 'english', fr: 'french', es: 'spanish', de: 'german', it: 'italian', pt: 'portuguese', nl: 'dutch',
  tr: 'turkish', fa: 'persian', ur: 'urdu', hi: 'hindi', bn: 'bengali', id: 'indonesian', ms: 'malay', ru: 'russian',
  uk: 'ukrainian', pl: 'polish', zh: 'chinese', ja: 'japanese', ko: 'korean', he: 'hebrew', sw: 'swahili', so: 'somali',
  ha: 'hausa', am: 'amharic'
};
const NAME_TO_CODE = Object.keys(LANGS).reduce((m, c) => { m[LANGS[c]] = c; return m; }, {});
export function normLang(x) {
  const s = String(x == null ? '' : x).trim().toLowerCase();
  if (!s || s === 'auto') return '';
  if (NAME_TO_CODE[s]) return NAME_TO_CODE[s];
  if (/^[a-z]{2,3}$/.test(s)) return s;
  const m = s.match(/^<\|([a-z]{2,3})\|>$/);        // a Whisper language token
  return m ? m[1] : '';
}

// ---------------- audio ----------------
export const SAMPLE_RATE = 16000;

// Decode → resample to 16 kHz → downmix to mono. decodeAudioData already resamples to the context's rate;
// the OfflineAudioContext render is the fallback for browsers that do not.
export async function decodeTo16k(arrayBuffer) {
  const Ctx = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!Ctx) throw new SttError('NO_AUDIO', 'OfflineAudioContext is not available');
  let buf;
  try {
    buf = await new Ctx(1, SAMPLE_RATE, SAMPLE_RATE).decodeAudioData(arrayBuffer);
  } catch (e) {
    throw new SttError('NO_AUDIO', 'Could not decode the audio track (' + ((e && e.message) || e) + ')');
  }
  if (!buf || !buf.length) throw new SttError('NO_AUDIO', 'The file has no audio');
  if (buf.sampleRate !== SAMPLE_RATE) {
    const len = Math.ceil(buf.duration * SAMPLE_RATE);
    const off = new Ctx(1, len, SAMPLE_RATE);               // 1 output channel → the graph downmixes for us
    const src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start();
    buf = await off.startRendering();
  }
  let audio;
  if (buf.numberOfChannels === 1) audio = buf.getChannelData(0).slice();
  else {
    const n = buf.numberOfChannels, len = buf.length;
    audio = new Float32Array(len);
    for (let c = 0; c < n; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) audio[i] += d[i]; }
    for (let i = 0; i < len; i++) audio[i] /= n;
  }
  let peak = 0;
  for (let i = 0; i < audio.length; i += 8) { const v = Math.abs(audio[i]); if (v > peak) peak = v; }
  return { audio, duration: audio.length / SAMPLE_RATE, peak };
}

export function encodeWav16(audio, rate) {
  rate = rate || SAMPLE_RATE;
  const n = audio.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0, o = 44; i < n; i++, o += 2) { const s = Math.max(-1, Math.min(1, audio[i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([buf], { type: 'audio/wav' });
}

// ---------------- segments ----------------
const r2 = (x) => Math.round(x * 100) / 100;
export function chunksToSegments(chunks, duration) {
  const out = [];
  (chunks || []).forEach((c, i) => {
    const ts = c.timestamp || [];
    const text = String(c.text || '').trim();
    if (!text) return;
    let start = Number(ts[0]), end = Number(ts[1]);
    if (!isFinite(start)) start = out.length ? out[out.length - 1].end : 0;
    if (!isFinite(end) || end < start) {                   // Whisper sometimes drops the last end time
      const next = chunks[i + 1] && chunks[i + 1].timestamp && Number(chunks[i + 1].timestamp[0]);
      end = isFinite(next) ? next : (isFinite(duration) ? duration : start);
    }
    if (isFinite(duration) && duration > 0) { end = Math.min(end, duration); start = Math.min(start, end); }
    out.push({ start: r2(start), end: r2(end), text });
  });
  return out;
}
export function joinText(segments) {
  return segments.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();
}

// ---------------- Groq (OpenAI-compatible) ----------------
export const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_MODELS = { turbo: 'whisper-large-v3-turbo', large: 'whisper-large-v3', 'whisper-large-v3-turbo': 'whisper-large-v3-turbo', 'whisper-large-v3': 'whisper-large-v3' };
export const GROQ_MAX_BYTES = 25 * 1024 * 1024;           // free tier upload limit

export function groqForm({ file, filename, model, language }) {
  const fd = new FormData();
  fd.append('file', file, filename || 'audio.mp4');
  fd.append('model', GROQ_MODELS[model] || 'whisper-large-v3-turbo');
  fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'segment');
  fd.append('temperature', '0');
  const lang = normLang(language);
  if (lang) fd.append('language', lang);
  return fd;
}

export async function groqTranscribe({ key, file, filename, model, language, fetchImpl, signal }) {
  if (!key || !String(key).trim()) throw new SttError('GROQ_NO_KEY', 'No Groq key saved');
  const f = fetchImpl || globalThis.fetch.bind(globalThis);
  let res;
  try {
    res = await f(GROQ_URL, {
      method: 'POST', body: groqForm({ file, filename, model, language }), signal,
      headers: { Authorization: 'Bearer ' + String(key).trim() }, credentials: 'omit', cache: 'no-store'
    });
  } catch (e) {
    throw new SttError('GROQ_NETWORK', 'Could not reach Groq (' + ((e && e.message) || e) + ')');
  }
  let body = null;
  try { body = await res.json(); } catch (e) { body = null; }
  const apiMsg = body && body.error && (body.error.message || body.error.code) || '';
  if (res.status === 401 || res.status === 403) throw new SttError('GROQ_BAD_KEY', 'Groq refused the key' + (apiMsg ? ': ' + apiMsg : ''), { status: res.status });
  if (res.status === 429) {
    const ra = res.headers && res.headers.get && res.headers.get('retry-after');
    throw new SttError('GROQ_RATE_LIMIT', 'Groq rate limit reached' + (apiMsg ? ': ' + apiMsg : ''), { status: 429, retryAfter: ra ? Number(ra) || ra : null });
  }
  if (res.status === 413) throw new SttError('GROQ_TOO_LARGE', 'The file is too large for Groq', { status: 413 });
  if (!res.ok) throw new SttError('GROQ_FAILED', 'Groq error ' + res.status + (apiMsg ? ': ' + apiMsg : ''), { status: res.status });
  if (!body || typeof body.text !== 'string') throw new SttError('GROQ_FAILED', 'Unexpected answer from Groq');
  return parseGroq(body);
}

export function parseGroq(body) {
  const segs = Array.isArray(body.segments) ? body.segments : [];
  const segments = segs.map((s) => ({ start: r2(Number(s.start) || 0), end: r2(Number(s.end) || 0), text: String(s.text || '').trim() }))
    .filter((s) => s.text);
  return {
    lang: normLang(body.language),
    text: String(body.text || '').trim() || joinText(segments),
    segments,
    duration: Number(body.duration) || null
  };
}

// ---------------- Gemini (Google AI Studio key) ----------------
// One generateContent call with the reel itself inline (no separate upload, nothing saved on Google's file store).
// The answer is JSON (responseSchema): { language, segments:[{ start, end, text }] }. Timestamps from Gemini are approximate.
export const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
export const GEMINI_MODELS = { lite: 'gemini-flash-lite-latest', flash: 'gemini-flash-latest' };
export const GEMINI_MAX_INLINE = 14 * 1024 * 1024;   // the request limit is 20 MB and base64 adds a third

export function geminiBody({ data, mime, language }) {
  const lang = normLang(language);
  const prompt = 'Transcribe every spoken word in this video exactly as said, in the language it is spoken' +
    (lang ? ' (' + (LANGS[lang] || lang) + ')' : '') + '. Do not translate, summarise, correct or add anything. ' +
    'Split it into short segments of one sentence or phrase with start and end times in seconds. ' +
    'If nobody speaks, return an empty segments list. language = the ISO-639-1 code of the spoken language.';
  return {
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime || 'video/mp4', data } }, { text: prompt }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          language: { type: 'STRING' },
          segments: { type: 'ARRAY', items: { type: 'OBJECT', properties: { start: { type: 'NUMBER' }, end: { type: 'NUMBER' }, text: { type: 'STRING' } }, required: ['start', 'end', 'text'] } }
        },
        required: ['language', 'segments']
      }
    }
  };
}

export async function blobToBase64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function geminiTranscribe({ key, file, mime, model, language, fetchImpl, signal }) {
  if (!key || !String(key).trim()) throw new SttError('GEMINI_NO_KEY', 'No Gemini key saved');
  const f = fetchImpl || globalThis.fetch.bind(globalThis);
  const id = GEMINI_MODELS[model] || GEMINI_MODELS.flash;
  const body = geminiBody({ data: await blobToBase64(file), mime: mime || file.type, language });
  let res;
  try {
    res = await f(GEMINI_BASE + id + ':generateContent', {
      method: 'POST', body: JSON.stringify(body), signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': String(key).trim() }, credentials: 'omit', cache: 'no-store'
    });
  } catch (e) {
    throw new SttError('GEMINI_NETWORK', 'Could not reach Gemini (' + ((e && e.message) || e) + ')');
  }
  let out = null;
  try { out = await res.json(); } catch (e) { out = null; }
  const apiMsg = out && out.error && (out.error.message || out.error.status) || '';
  if (res.status === 400 && /api key/i.test(apiMsg)) throw new SttError('GEMINI_BAD_KEY', 'Gemini refused the key: ' + apiMsg, { status: 400 });
  if (res.status === 401 || res.status === 403) throw new SttError('GEMINI_BAD_KEY', 'Gemini refused the key' + (apiMsg ? ': ' + apiMsg : ''), { status: res.status });
  if (res.status === 429) {
    const ra = res.headers && res.headers.get && res.headers.get('retry-after');
    throw new SttError('GEMINI_RATE_LIMIT', 'Gemini rate limit reached' + (apiMsg ? ': ' + apiMsg : ''), { status: 429, retryAfter: ra ? Number(ra) || ra : null });
  }
  if (res.status === 413) throw new SttError('GEMINI_TOO_LARGE', 'The file is too large for Gemini', { status: 413 });
  if (!res.ok) throw new SttError('GEMINI_FAILED', 'Gemini error ' + res.status + (apiMsg ? ': ' + apiMsg : ''), { status: res.status });
  return parseGemini(out);
}

export function parseGemini(out) {
  const cand = out && out.candidates && out.candidates[0];
  const txt = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts.map((p) => p.text || '').join('') : '';
  if (!txt) throw new SttError('GEMINI_FAILED', 'Empty answer from Gemini' + (cand && cand.finishReason ? ' (' + cand.finishReason + ')' : ''));
  let j;
  try { j = JSON.parse(txt); } catch (e) { j = { language: '', segments: [{ start: 0, end: 0, text: txt }] }; }
  const segs = Array.isArray(j.segments) ? j.segments : [];
  const segments = segs.map((s) => ({ start: r2(Number(s.start) || 0), end: r2(Number(s.end) || 0), text: String(s.text || '').trim() }))
    .filter((s) => s.text);
  if (!segments.length) throw new SttError('NO_SPEECH', 'Gemini found no speech');
  return { lang: normLang(j.language), text: joinText(segments), segments, duration: segments[segments.length - 1].end || null };
}
