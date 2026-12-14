// تحليل الريلز (Reels Analysis) — service worker.
// 1) keyboard command → toggle the in-page app
// 2) AR_OPEN_LIBRARY → open the library page
// 3) AR_DOWNLOAD → download reels' original files exactly as Instagram serves them (chrome.downloads, no re-encode)
// 4) update notice: unpacked copies never auto-update, so on startup and every 12 h ask GitHub for the latest
//    release tag (one GET, no user data sent). Newer → badge «جديد» + ar_update for the popup banner.
// 5) AR_STT → speech-to-text of one reel (local Whisper in an offscreen document, or the user's own Groq / Gemini key).
//    Contract and error codes: src/stt/README.md

// ---------------- language (ar_settings.lang: 'auto' | 'ar' | 'en'; auto → browser UI language) ----------------
const MSG = {
  ar: {
    badge: 'جديد', dlRoot: 'تحليل الريلز', noReels: 'لا توجد ريلز للتنزيل.', notIg: 'ليس من إنستغرام', noUrl: 'لم أجد رابط الفيديو',
    failed: 'فشل التنزيل ({e})',
    NETWORK_FAILED: 'انقطع الاتصال أثناء التنزيل', NETWORK_TIMEOUT: 'انتهت مهلة الاتصال', NETWORK_SERVER_DOWN: 'الخادم لا يستجيب',
    NETWORK_INVALID_REQUEST: 'رابط الفيديو غير صالح', SERVER_FORBIDDEN: 'رفض إنستغرام الرابط (انتهت صلاحيته غالبًا)',
    SERVER_UNAUTHORIZED: 'رفض إنستغرام الرابط (يحتاج تسجيل دخول)', SERVER_BAD_CONTENT: 'الملف غير موجود على الخادم',
    SERVER_FAILED: 'فشل خادم إنستغرام', FILE_NO_SPACE: 'لا توجد مساحة كافية في القرص', FILE_ACCESS_DENIED: 'لا يمكن الكتابة في مجلد التنزيلات',
    FILE_NAME_TOO_LONG: 'اسم الملف طويل جدًا', USER_CANCELED: 'أُلغي التنزيل', FILE_FAILED: 'تعذّر حفظ الملف',
    // speech-to-text (AR_STT) error codes — same texts as stt.err.* in lib/i18n-stt.js
    'stt.BAD_REQUEST': 'الطلب ناقص: لا يوجد رابط فيديو ولا رمز ريل.',
    'stt.NO_URL': 'لم أجد رابط الفيديو.',
    'stt.URL_EXPIRED': 'انتهت صلاحية رابط الفيديو. افتح الريل مرة أخرى ثم أعد المحاولة.',
    'stt.FETCH_FAILED': 'تعذّر تنزيل الفيديو لتفريغه.',
    'stt.NO_AUDIO': 'لا يوجد صوت في هذا الفيديو، أو تعذّر قراءته.',
    'stt.NO_SPEECH': 'الصوت صامت، لا يوجد كلام لتفريغه.',
    'stt.MODEL_DOWNLOAD_FAILED': 'تعذّر تنزيل نموذج التفريغ. تحقّق من الإنترنت ثم أعد المحاولة.',
    'stt.MODEL_LOAD_FAILED': 'تعذّر تشغيل نموذج التفريغ على هذا الجهاز.',
    'stt.OUT_OF_MEMORY': 'الذاكرة لا تكفي لهذا النموذج. اختر النموذج السريع أو استعمل Groq.',
    'stt.TRANSCRIBE_FAILED': 'فشل التفريغ.',
    'stt.OFFSCREEN_FAILED': 'تعذّر تشغيل محرك التفريغ في الإضافة.',
    'stt.GROQ_NO_KEY': 'أضف مفتاح Groq الخاص بك أولًا من نافذة الإضافة.',
    'stt.GROQ_BAD_KEY': 'رفض Groq المفتاح. تحقّق منه أو أنشئ مفتاحًا جديدًا.',
    'stt.GROQ_RATE_LIMIT': 'وصلت إلى حد Groq المجاني. انتظر قليلًا ثم أعد المحاولة.',
    'stt.GROQ_TOO_LARGE': 'الملف أكبر مما يقبله Groq (25 ميغابايت).',
    'stt.GROQ_NETWORK': 'تعذّر الاتصال بـ Groq.',
    'stt.GROQ_FAILED': 'فشل التفريغ عبر Groq.',
    'stt.GEMINI_NO_KEY': 'أضف مفتاح Gemini الخاص بك أولًا من نافذة الإضافة.',
    'stt.GEMINI_BAD_KEY': 'رفض Gemini المفتاح. تحقّق منه أو أنشئ مفتاحًا جديدًا من Google AI Studio.',
    'stt.GEMINI_RATE_LIMIT': 'وصلت إلى حد Gemini المجاني. انتظر قليلًا ثم أعد المحاولة.',
    'stt.GEMINI_TOO_LARGE': 'الريل أطول مما يقبله Gemini دفعة واحدة.',
    'stt.GEMINI_NETWORK': 'تعذّر الاتصال بـ Gemini.',
    'stt.GEMINI_FAILED': 'فشل التفريغ عبر Gemini.'
  },
  en: {
    badge: 'NEW', dlRoot: 'Reels Analysis', noReels: 'No reels to download.', notIg: 'Not from Instagram', noUrl: 'Couldn’t find the video link',
    failed: 'Download failed ({e})',
    NETWORK_FAILED: 'Connection lost during the download', NETWORK_TIMEOUT: 'Connection timed out', NETWORK_SERVER_DOWN: 'The server isn’t responding',
    NETWORK_INVALID_REQUEST: 'Invalid video link', SERVER_FORBIDDEN: 'Instagram refused the link (it has most likely expired)',
    SERVER_UNAUTHORIZED: 'Instagram refused the link (login needed)', SERVER_BAD_CONTENT: 'The file isn’t on the server',
    SERVER_FAILED: 'Instagram’s server failed', FILE_NO_SPACE: 'Not enough disk space', FILE_ACCESS_DENIED: 'Can’t write to the Downloads folder',
    FILE_NAME_TOO_LONG: 'File name too long', USER_CANCELED: 'Download canceled', FILE_FAILED: 'Couldn’t save the file',
    'stt.BAD_REQUEST': 'Missing video link and reel code.',
    'stt.NO_URL': 'Couldn’t find the video link.',
    'stt.URL_EXPIRED': 'The video link has expired. Open the reel again, then retry.',
    'stt.FETCH_FAILED': 'Couldn’t download the video to transcribe it.',
    'stt.NO_AUDIO': 'This video has no audio, or it couldn’t be read.',
    'stt.NO_SPEECH': 'The audio is silent, there is no speech to transcribe.',
    'stt.MODEL_DOWNLOAD_FAILED': 'Couldn’t download the speech model. Check your connection and retry.',
    'stt.MODEL_LOAD_FAILED': 'The speech model couldn’t run on this device.',
    'stt.OUT_OF_MEMORY': 'Not enough memory for this model. Choose the fast model or use Groq.',
    'stt.TRANSCRIBE_FAILED': 'Transcription failed.',
    'stt.OFFSCREEN_FAILED': 'Couldn’t start the speech engine.',
    'stt.GROQ_NO_KEY': 'Add your own Groq key first in the extension popup.',
    'stt.GROQ_BAD_KEY': 'Groq refused the key. Check it or create a new one.',
    'stt.GROQ_RATE_LIMIT': 'You reached Groq’s free limit. Wait a little, then retry.',
    'stt.GROQ_TOO_LARGE': 'The file is larger than Groq accepts (25 MB).',
    'stt.GROQ_NETWORK': 'Couldn’t reach Groq.',
    'stt.GROQ_FAILED': 'Transcription through Groq failed.',
    'stt.GEMINI_NO_KEY': 'Add your own Gemini key first in the extension popup.',
    'stt.GEMINI_BAD_KEY': 'Gemini refused the key. Check it or create a new one in Google AI Studio.',
    'stt.GEMINI_RATE_LIMIT': 'You reached Gemini’s free limit. Wait a little, then retry.',
    'stt.GEMINI_TOO_LARGE': 'The reel is longer than Gemini accepts in one go.',
    'stt.GEMINI_NETWORK': 'Couldn’t reach Gemini.',
    'stt.GEMINI_FAILED': 'Transcription through Gemini failed.'
  }
};
let langNow = 'ar';
function resolveLang(pref) {
  if (pref === 'ar' || pref === 'en') return pref;
  let ui = '';
  try { ui = chrome.i18n.getUILanguage() || ''; } catch (e) { /* no i18n API */ }
  return /^ar/i.test(ui) ? 'ar' : 'en';
}
async function loadLang() {
  try { const o = await chrome.storage.local.get('ar_settings'); langNow = resolveLang(o && o.ar_settings && o.ar_settings.lang); }
  catch (e) { langNow = resolveLang(); }
  return langNow;
}
function tr(key, vars) {
  let s = MSG[langNow][key]; if (s == null) s = MSG.ar[key]; if (s == null) return null;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)) : s;
}
loadLang();
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local' || !ch.ar_settings) return;
  langNow = resolveLang(ch.ar_settings.newValue && ch.ar_settings.newValue.lang);
  // the «new version» badge follows the language
  chrome.storage.local.get('ar_update').then((o) => { if (o && o.ar_update) chrome.action.setBadgeText({ text: tr('badge') }); }).catch(() => {});
});

// ---------------- update notice ----------------
const UPDATE_API = 'https://api.github.com/repos/aminellkadaoui/amine-reels/releases/latest';
const UPDATE_PAGE = 'https://aminellkadaoui.github.io/amine-reels/';
const UPDATE_ALARM = 'ar_update_check';
function verParts(v) { return String(v || '').replace(/^v/i, '').split(/[.\-+]/).slice(0, 3).map((x) => parseInt(x, 10) || 0); }
function isNewer(remote, local) {
  const a = verParts(remote), b = verParts(local);
  for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); }
  return false;
}
// localOverride: only for testing the banner without touching the manifest
// Installed from the Chrome Web Store (Chrome adds update_url to the manifest): Chrome updates it on its own, so no
// GitHub check and no «new version» badge, which would send store users to download a zip by hand.
const FROM_STORE = !!chrome.runtime.getManifest().update_url;
async function checkUpdate(localOverride) {
  const local = localOverride || chrome.runtime.getManifest().version;
  if (FROM_STORE && !localOverride) {
    try { await chrome.storage.local.remove('ar_update'); await chrome.action.setBadgeText({ text: '' }); } catch (e) { }
    return { ok: true, newer: false, store: true, version: local };
  }
  let rel;
  try {
    const res = await fetch(UPDATE_API, { headers: { Accept: 'application/vnd.github+json' }, credentials: 'omit', cache: 'no-store' });
    if (!res.ok) return { ok: false, status: res.status };
    rel = await res.json();
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  const tag = rel && rel.tag_name;
  if (!tag) return { ok: false };
  if (isNewer(tag, local)) {
    const version = String(tag).replace(/^v/i, '');
    const notes = String(rel.body || '').replace(/\r/g, '').trim().slice(0, 400);
    await chrome.storage.local.set({ ar_update: { version, url: UPDATE_PAGE, notes, checkedAt: Date.now() } });
    try { await chrome.action.setBadgeBackgroundColor({ color: '#0F6BFF' }); } catch (e) { }
    try { if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#FFFFFF' }); } catch (e) { }
    await loadLang();
    await chrome.action.setBadgeText({ text: tr('badge') });
    return { ok: true, newer: true, version };
  }
  await chrome.storage.local.remove('ar_update');
  await chrome.action.setBadgeText({ text: '' });
  return { ok: true, newer: false, version: String(tag).replace(/^v/i, '') };
}
function scheduleUpdateCheck() {
  if (FROM_STORE) { checkUpdate().catch(() => {}); return; }   // only clears any old badge
  try { chrome.alarms.create(UPDATE_ALARM, { delayInMinutes: 1, periodInMinutes: 12 * 60 }); } catch (e) { }
  checkUpdate().catch(() => {});
}
chrome.runtime.onStartup.addListener(scheduleUpdateCheck);
chrome.runtime.onInstalled.addListener(scheduleUpdateCheck);
chrome.alarms.onAlarm.addListener((a) => { if (a && a.name === UPDATE_ALARM) checkUpdate().catch(() => {}); });
self.checkUpdate = checkUpdate;

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'toggle-app') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  try { await chrome.tabs.sendMessage(tab.id, { type: 'AR_TOGGLE_APP' }); } catch (e) { /* page without the app */ }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === 'AR_CHECK_UPDATE') {
    checkUpdate().then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
  if (msg.type === 'AR_OPEN_LIBRARY') {
    const f = typeof msg.folder === 'string' && /^[\w-]{1,40}$/.test(msg.folder) ? '#f=' + msg.folder : '';
    chrome.tabs.create({ url: chrome.runtime.getURL('src/ui/library.html') + f });
    sendResponse({ ok: true });
    return;
  }
  if (msg.type === 'AR_DOWNLOAD') {
    const reels = Array.isArray(msg.reels) ? msg.reels.filter(Boolean) : [];
    if (!reels.length) { sendResponse({ ok: false, error: tr('noReels') }); return; }
    const jobId = 'dl_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const job = { jobId, reels, folderName: msg.folderName || '', tabId: sender && sender.tab ? sender.tab.id : null,
      done: 0, total: reels.length, failed: [], finished: false, current: null };
    jobs.set(jobId, job);
    queue = queue.then(() => runJob(job)).catch(() => {});
    sendResponse({ ok: true, jobId });
    return;
  }
  if (msg.type === 'AR_DL_STATUS') {
    const j = jobs.get(msg.jobId);
    sendResponse(j ? { ok: true, ...progressOf(j) } : { ok: false });
    return;
  }
  if (msg.type === 'AR_STT') {
    sttStart(msg, sender).then(sendResponse, (e) => sendResponse(sttFail('TRANSCRIBE_FAILED', e)));
    return true;
  }
  if (msg.type === 'AR_STT_PROGRESS') { sttRelay(msg, sender); return; }
  if (msg.type === 'AR_STT_INFO') {
    sttInfo().then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
  if (msg.type === 'AR_STT_CLEAR') {
    sttClear(msg.model).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
});

// ---------------- downloads ----------------
const jobs = new Map();
let queue = Promise.resolve();            // jobs run one after another, never in parallel
const GAP_MS = 400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function progressOf(j) {
  return { jobId: j.jobId, done: j.done, total: j.total, failed: j.failed.slice(), finished: j.finished, current: j.current };
}
function report(j) {
  const m = { type: 'AR_DL_PROGRESS', ...progressOf(j) };
  chrome.runtime.sendMessage(m).catch(() => {});                              // extension pages (library, popup)
  if (j.tabId != null) chrome.tabs.sendMessage(j.tabId, m).catch(() => {});  // the in-page app that asked
}

// Safe file/folder names on macOS and Windows.
function clean(s, max) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>:"/\\|?*~]+/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/^[.\s]+|[.\s]+$/g, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)) s = '_' + s;
  return s.slice(0, max || 80).trim();
}
// Keep the extension of the served file (normally .mp4).
function extOf(url) {
  try {
    const m = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i);
    if (m && /^(mp4|m4v|mov|webm|mkv)$/i.test(m[1])) return '.' + m[1].toLowerCase();
  } catch (e) { /* bad url */ }
  return '.mp4';
}

// Keep the worker alive while a job runs (an extension API call resets the idle timer).
function keepAlive() {
  const t = setInterval(() => { chrome.runtime.getPlatformInfo().catch(() => {}); }, 20000);
  return () => clearInterval(t);
}

// ---- an Instagram tab whose content script answers AR_DATA
async function waitComplete(tabId, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const t = await chrome.tabs.get(tabId); if (t.status === 'complete') return true; } catch (e) { return false; }
    await sleep(300);
  }
  return false;
}
async function ask(tabId, fn, args) {
  try { return await chrome.tabs.sendMessage(tabId, { type: 'AR_DATA', fn, args }); }
  catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
async function igTab(ctx) {
  if (ctx.tabId != null) {
    try { await chrome.tabs.get(ctx.tabId); return ctx.tabId; } catch (e) { ctx.tabId = null; }
  }
  const tabs = await chrome.tabs.query({ url: 'https://www.instagram.com/*' });
  tabs.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0));
  for (const t of tabs) {
    if (t.status !== 'complete' || t.discarded) continue;
    const r = await ask(t.id, 'pageInfo', []);
    if (r && r.ok) { ctx.tabId = t.id; return t.id; }
  }
  if (ctx.openTried) return null;
  ctx.openTried = true;
  try {
    const t = await chrome.tabs.create({ url: 'https://www.instagram.com/', active: false });
    ctx.opened = t.id;
    await waitComplete(t.id, 30000);
    await sleep(2000);
    for (let i = 0; i < 5; i++) {                       // the content script may need a moment
      const r = await ask(t.id, 'pageInfo', []);
      if (r && r.ok) { ctx.tabId = t.id; return t.id; }
      await sleep(1000);
    }
  } catch (e) { /* could not open a tab */ }
  return null;
}
async function freshUrl(ctx, reel) {
  const tabId = await igTab(ctx);
  if (tabId == null) return { url: null };
  const r = reel.story ? await ask(tabId, 'getStory', [reel.code]) : await ask(tabId, 'getReel', [reel.code || reel.url]);
  if (r && r.ok && r.result && r.result.videoUrl) return { url: r.result.videoUrl, meta: r.result };
  return { url: null, meta: r && r.ok ? r.result : null };
}

// ---- one chrome.downloads item; resolves when it completes or fails
function downloadOnce(url, filename) {
  return new Promise((resolve) => {
    let id = null, settled = false;
    const finish = (res) => { if (settled) return; settled = true; chrome.downloads.onChanged.removeListener(onCh); resolve(res); };
    const onCh = (d) => {
      if (id == null || d.id !== id) return;
      if (d.state && d.state.current === 'complete') finish({ ok: true, id });
      else if (d.state && d.state.current === 'interrupted') finish({ ok: false, error: (d.error && d.error.current) || 'INTERRUPTED' });
    };
    chrome.downloads.onChanged.addListener(onCh);
    chrome.downloads.download({ url, filename, conflictAction: 'uniquify', saveAs: false }, (newId) => {
      if (chrome.runtime.lastError || newId == null) {
        finish({ ok: false, error: (chrome.runtime.lastError && chrome.runtime.lastError.message) || 'FAILED' });
        return;
      }
      id = newId;
      chrome.downloads.search({ id }, (arr) => {        // it may have finished before the listener saw it
        const d = arr && arr[0]; if (!d) return;
        if (d.state === 'complete') finish({ ok: true, id });
        else if (d.state === 'interrupted') finish({ ok: false, error: d.error || 'INTERRUPTED' });
      });
    });
  });
}

// chrome.downloads error codes → a reason in the user's language
const errText = (e) => (/^[A-Z_]+$/.test(String(e)) && tr(e)) || tr('failed', { e });

async function runJob(job) {
  const stop = keepAlive();
  await loadLang();
  const ctx = { tabId: job.tabId, opened: null, openTried: false };   // the Instagram tab that asked answers first
  const folder = clean(job.folderName, 60);
  const dir = tr('dlRoot') + '/' + (folder ? folder + '/' : '');
  report(job);
  try {
    for (let i = 0; i < job.reels.length; i++) {
      const reel = job.reels[i];
      const code = reel.code || reel.id || ('reel-' + (i + 1));
      job.current = code;
      let reason = null;
      if (reel.platform && reel.platform !== 'instagram') {
        reason = tr('notIg');
      } else {
        const fresh = await freshUrl(ctx, reel);
        const tries = [];
        if (fresh.url) tries.push(fresh.url);
        if (reel.videoUrl && reel.videoUrl !== fresh.url) tries.push(reel.videoUrl);   // fallback: the stored link
        const user = clean((fresh.meta && fresh.meta.username) || reel.username || 'instagram', 50) || 'instagram';
        if (!tries.length) reason = tr('noUrl');
        let lastErr = null;
        for (const url of tries) {
          const res = await downloadOnce(url, dir + clean(user + ' - ' + code, 120) + extOf(url));
          if (res.ok) { lastErr = null; break; }
          lastErr = res.error;
        }
        if (tries.length && lastErr) reason = errText(lastErr);
      }
      if (reason) job.failed.push({ code, username: reel.username || '', reason });
      job.done = i + 1;
      report(job);
      if (i < job.reels.length - 1) await sleep(GAP_MS);
    }
  } finally {
    job.current = null;
    job.finished = true;
    if (ctx.opened != null) { try { await chrome.tabs.remove(ctx.opened); } catch (e) { /* already closed */ } }
    report(job);
    stop();
    setTimeout(() => jobs.delete(job.jobId), 10 * 60 * 1000);
  }
}

// ---------------- speech-to-text (AR_STT) ----------------
// The work runs in an offscreen document (src/stt/offscreen.html): a service worker has no AudioContext and no WebGPU
// in every Chrome version. Jobs run one after another. Settings: chrome.storage.local ar_stt
// { engine:'local'|'groq'|'gemini', model, language:''|'ar'|…, groqKey, geminiKey }. Keys are read here and handed to the
// offscreen document inside the job message only; never logged, never sent anywhere except api.groq.com / generativelanguage.googleapis.com.
const STT_DOC = 'src/stt/offscreen.html';
const STT_IDLE_ALARM = 'ar_stt_idle';
const STT_IDLE_MIN = 10;                              // close the offscreen document (and free the model's memory) after 10 idle minutes
const STT_DEFAULTS = { engine: 'local', model: 'turbo', language: '', groqKey: '', geminiKey: '' };
const STT_REPOS = { small: 'onnx-community/whisper-small', turbo: 'onnx-community/whisper-large-v3-turbo' };
const sttJobs = new Map();                            // jobId → { tabId, code }
let sttQueue = Promise.resolve();
let sttRunning = 0;
let docCreating = null;

async function sttSettings() {
  try { const o = await chrome.storage.local.get('ar_stt'); return Object.assign({}, STT_DEFAULTS, (o && o.ar_stt) || {}); }
  catch (e) { return Object.assign({}, STT_DEFAULTS); }
}
function sttFail(code, e, extra) {
  const out = { ok: false, error: code, message: tr('stt.' + code) || tr('stt.TRANSCRIBE_FAILED') };
  if (e) out.detail = String((e && e.message) || e).slice(0, 300);
  return Object.assign(out, extra || {});
}
async function hasDoc() {
  if (chrome.runtime.getContexts) {
    const c = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL(STT_DOC)] });
    return c.length > 0;
  }
  return false;
}
async function ensureDoc() {
  if (await hasDoc()) return;
  if (!docCreating) {
    docCreating = chrome.offscreen.createDocument({
      url: STT_DOC, reasons: ['WORKERS'],
      justification: 'Runs the Whisper speech-to-text model (WebAssembly / WebGPU) on reel audio the user asked to transcribe.'
    }).catch((e) => { if (!/single offscreen|already/i.test(String(e && e.message))) throw e; })
      .finally(() => { docCreating = null; });
  }
  await docCreating;
  for (let i = 0; i < 40; i++) {                       // wait until the module has registered its listener
    try { const r = await chrome.runtime.sendMessage({ target: 'ar-stt-offscreen', type: 'STT_PING' }); if (r && r.ok) return; } catch (e) { /* not ready */ }
    await sleep(100);
  }
  throw new Error('offscreen document did not answer');
}
async function closeDocIfIdle() {
  if (sttRunning) return;
  try { if (await hasDoc()) await chrome.offscreen.closeDocument(); } catch (e) { /* already closed */ }
}
chrome.alarms.onAlarm.addListener((a) => { if (a && a.name === STT_IDLE_ALARM) closeDocIfIdle(); });

function sttRelay(msg, sender) {
  if (!sender || !sender.url || sender.url.indexOf(STT_DOC) < 0) return;   // only progress that comes from our offscreen document
  const j = sttJobs.get(msg.jobId);
  if (j && j.tabId != null) chrome.tabs.sendMessage(j.tabId, msg).catch(() => {});
}

// msg: { type:'AR_STT', url?, code?, story?, engine?, model?, language? } — missing fields come from ar_stt settings
async function sttStart(msg, sender) {
  await loadLang();
  const s = await sttSettings();
  const want = msg.engine || s.engine;
  const engine = want === 'groq' || want === 'gemini' ? want : 'local';
  const model = engine === 'gemini'
    ? ((msg.model || s.model) === 'lite' ? 'lite' : 'flash')
    : engine === 'groq'
    ? ((msg.model || s.model) === 'large' ? 'large' : 'turbo')
    : ((msg.model || s.model) === 'turbo' ? 'turbo' : 'small');
  const language = typeof msg.language === 'string' ? msg.language : (s.language || '');
  const code = typeof msg.code === 'string' ? msg.code : '';
  if (!msg.url && !code) return sttFail('BAD_REQUEST');
  if (engine === 'groq' && !String(s.groqKey || '').trim()) return sttFail('GROQ_NO_KEY');
  if (engine === 'gemini' && !String(s.geminiKey || '').trim()) return sttFail('GEMINI_NO_KEY');
  const jobId = 'stt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const tabId = sender && sender.tab ? sender.tab.id : null;
  sttJobs.set(jobId, { tabId, code });
  const run = sttQueue.then(() => sttRun({ jobId, code, story: !!msg.story, url: msg.url || '', engine, model, language, tabId, groqKey: s.groqKey, geminiKey: s.geminiKey }));
  sttQueue = run.catch(() => {});
  try { return await run; }
  finally { setTimeout(() => sttJobs.delete(jobId), 60 * 1000); }
}

// The video as base64, for when the offscreen document's own fetch fails: first from this worker, then from the
// Instagram tab (a first-party request there, so shields that block the extension's request let it through).
async function videoB64(ctx, url) {
  try {
    const res = await fetch(url, { credentials: 'omit', cache: 'no-store' });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return { b64: btoa(s), mime: res.headers.get('content-type') || 'video/mp4' };
    }
  } catch (e) { /* blocked here too */ }
  try {
    const tabId = await igTab(ctx);
    if (tabId == null) return null;
    const r = await chrome.tabs.sendMessage(tabId, { type: 'AR_FETCH_B64', url });
    if (r && r.ok && r.b64) return { b64: r.b64, mime: r.mime };
  } catch (e) { }
  return null;
}

async function sttRun(job) {
  const stop = keepAlive();
  sttRunning++;
  try { chrome.alarms.clear(STT_IDLE_ALARM); } catch (e) { }
  const ctx = { tabId: job.tabId, opened: null, openTried: false };
  try {
    let url = job.url;
    if (!url) {                                        // only a code → ask the Instagram tab for the original mp4
      const fresh = await freshUrl(ctx, { code: job.code, story: job.story });
      url = fresh.url;
      if (!url) return sttFail('NO_URL');
    }
    try { await ensureDoc(); } catch (e) { return sttFail('OFFSCREEN_FAILED', e); }
    const send = (u) => chrome.runtime.sendMessage({
      target: 'ar-stt-offscreen', type: 'STT_RUN',
      job: { jobId: job.jobId, code: job.code, url: u, engine: job.engine, model: job.model, language: job.language, groqKey: job.engine === 'groq' ? job.groqKey : '', geminiKey: job.engine === 'gemini' ? job.geminiKey : '' }
    });
    let r = await send(url);
    if (r && !r.ok && (r.error === 'URL_EXPIRED' || r.error === 'FETCH_FAILED') && job.code) {   // stale or expired link → one retry with a fresh link from the page
      const fresh = await freshUrl(ctx, { code: job.code, story: job.story });
      if (fresh.url && fresh.url !== url) r = await send(fresh.url);
    }
    if (r && !r.ok && r.error === 'FETCH_FAILED') {      // the extension's own request was blocked → get the file another way
      const got = await videoB64(ctx, url);
      if (got) r = await chrome.runtime.sendMessage({
        target: 'ar-stt-offscreen', type: 'STT_RUN',
        job: { jobId: job.jobId, code: job.code, url, data: got.b64, mime: got.mime, engine: job.engine, model: job.model, language: job.language,
          groqKey: job.engine === 'groq' ? job.groqKey : '', geminiKey: job.engine === 'gemini' ? job.geminiKey : '' }
      });
    }
    if (!r) return sttFail('OFFSCREEN_FAILED');
    if (!r.ok) return sttFail(r.error || 'TRANSCRIBE_FAILED', r.detail, r.retryAfter != null ? { retryAfter: r.retryAfter } : null);
    return { ok: true, engine: r.engine, model: r.model, lang: r.lang || '', text: r.text || '', segments: r.segments || [],
      device: r.device, duration: r.duration, ms: r.ms, code: job.code };
  } catch (e) {
    return sttFail('TRANSCRIBE_FAILED', e);
  } finally {
    sttRunning--;
    if (ctx.opened != null) { try { await chrome.tabs.remove(ctx.opened); } catch (e) { } }
    try { chrome.alarms.create(STT_IDLE_ALARM, { delayInMinutes: STT_IDLE_MIN }); } catch (e) { }
    stop();
  }
}

// Which models are already downloaded (Cache API is shared by every page of the extension, the worker included).
async function sttCachedFiles() {
  const out = { small: 0, turbo: 0 };
  try {
    const c = await caches.open('transformers-cache');
    for (const req of await c.keys()) {
      for (const k in STT_REPOS) if (req.url.indexOf(STT_REPOS[k] + '/') >= 0 && /\.onnx/.test(req.url)) out[k]++;
    }
  } catch (e) { }
  return out;
}
async function sttInfo() {
  const s = await sttSettings();
  const files = await sttCachedFiles();
  return { ok: true, engine: s.engine, model: s.model, language: s.language, hasKey: !!String((s.engine === 'gemini' ? s.geminiKey : s.groqKey) || '').trim(),
    cached: { small: files.small >= 2, turbo: files.turbo >= 2 } };
}
async function sttClear(model) {                       // delete downloaded weights (one model, or all when model is empty)
  let n = 0;
  try {
    const c = await caches.open('transformers-cache');
    for (const req of await c.keys()) {
      const hit = model ? (STT_REPOS[model] && req.url.indexOf(STT_REPOS[model] + '/') >= 0) : /huggingface\.co|hf\.co/.test(req.url);
      if (hit && await c.delete(req)) n++;
    }
  } catch (e) { return { ok: false }; }
  try { if (await hasDoc()) await chrome.runtime.sendMessage({ target: 'ar-stt-offscreen', type: 'STT_UNLOAD' }); } catch (e) { }
  return { ok: true, deleted: n };
}
