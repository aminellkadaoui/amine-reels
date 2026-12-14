/* Speech-to-text settings block (classic script). Needs lib/i18n.js + lib/i18n-stt.js loaded first.
 * ARSttSettings.mount(el) fills el with: engine (on device / Gemini / Groq), model (fast / accurate), spoken language,
 * Groq key (only when Groq is chosen) and the local model's download state. Everything is saved at once in
 * chrome.storage.local `ar_stt` = { engine, model, language, groqKey, geminiKey }. Styles: .stt* rules in src/ui/popup.css
 * (reuses .seg from the popup). The key is never logged and never shown unless the person presses «إظهار». */
(function () {
  'use strict';
  var I = window.ARI18N;
  var DEF = { engine: 'local', model: 'turbo', language: '', groqKey: '', geminiKey: '' };
  var LANGS = ['ar', 'en', 'fr', 'es', 'de', 'tr', 'fa', 'ur', 'hi', 'id', 'pt', 'ru'];
  var KEYS_URL = 'https://console.groq.com/keys', GKEYS_URL = 'https://aistudio.google.com/apikey';
  var GEMINI_ORIGIN = { origins: ['https://generativelanguage.googleapis.com/*'] };

  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function seg(name, items) {   // items: [[value, i18nKey], …]
    return h('div', { class: 'seg', role: 'radiogroup', 'data-stt': name }, items.map(function (it) {
      return h('button', { type: 'button', role: 'radio', 'data-v': it[0], 'data-i18n': it[1] });
    }));
  }
  function row(labelKey, ctl) {
    return h('div', { class: 'sttrow' }, [h('span', { class: 'lt', 'data-i18n': labelKey }), ctl]);
  }

  function mount(root) {
    var s = Object.assign({}, DEF), info = null, msgKey = null;
    var langSel = h('select', { class: 'sttsel', 'data-stt': 'language' }, [h('option', { value: '', 'data-i18n': 'stt.auto' })]
      .concat(LANGS.map(function (c) { return h('option', { value: c, 'data-i18n': 'stt.l.' + c }); })));
    var keyIn = h('input', { class: 'sttkey', type: 'password', dir: 'ltr', autocomplete: 'off', spellcheck: 'false', 'data-i18n-ph': 'stt.keyPh' });
    var showBtn = h('button', { type: 'button', class: 'sttlink' });
    var keyState = h('span', { class: 'sttmuted' });
    var getKey = h('a', { href: KEYS_URL, target: '_blank', rel: 'noopener noreferrer', class: 'sttlink', 'data-i18n': 'stt.keyGet' });
    var modelState = h('span', { class: 'sttmuted' });
    var clearBtn = h('button', { type: 'button', class: 'sttlink', 'data-i18n': 'stt.clear' });
    var note = h('p', { class: 'sttnote' });
    var keyLabel = h('label', { class: 'lt' }), keyNote = h('p', { class: 'sttnote' });
    var permBtn = h('button', { type: 'button', class: 'sttlink', 'data-i18n': 'stt.gPerm' });
    var groqBox = h('div', { class: 'sttgroq' }, [
      keyLabel,
      h('div', { class: 'sttkeyrow' }, [keyIn, showBtn]),
      h('div', { class: 'sttline' }, [keyState, getKey]),
      permBtn,
      keyNote
    ]);
    var localBox = h('div', { class: 'sttline' }, [modelState, clearBtn]);
    root.appendChild(row('stt.engine', seg('engine', [['local', 'stt.local'], ['gemini', 'stt.gemini'], ['groq', 'stt.groq']])));
    root.appendChild(row('stt.model', seg('model', [['fast', 'stt.fast'], ['accurate', 'stt.accurate']])));
    root.appendChild(row('stt.lang', langSel));
    root.appendChild(note);
    root.appendChild(localBox);
    root.appendChild(groqBox);

    // engine-specific model ids behind the two buttons
    function modelBtn() {
      if (s.engine === 'gemini') return s.model === 'lite' ? 'fast' : 'accurate';
      return s.engine === 'groq' ? (s.model === 'large' ? 'accurate' : 'fast') : (s.model === 'turbo' ? 'accurate' : 'fast');
    }
    function modelId(btn) {
      if (s.engine === 'gemini') return btn === 'fast' ? 'lite' : 'flash';
      return s.engine === 'groq' ? (btn === 'accurate' ? 'large' : 'turbo') : (btn === 'accurate' ? 'turbo' : 'small');
    }
    function keyName() { return s.engine === 'gemini' ? 'geminiKey' : 'groqKey'; }
    var hasPerm = true;
    function checkPerm() {
      try { chrome.permissions.contains(GEMINI_ORIGIN, function (ok) { void chrome.runtime.lastError; hasPerm = !!ok; draw(); }); } catch (e) { hasPerm = true; }
    }
    function askPerm() {   // must run inside the click (user gesture)
      try { chrome.permissions.request(GEMINI_ORIGIN, function (ok) { void chrome.runtime.lastError; hasPerm = !!ok; draw(); }); } catch (e) {}
    }

    function draw() {
      I.apply(root);
      Array.prototype.forEach.call(root.querySelectorAll('.seg[data-stt] button'), function (b) {
        var g = b.parentNode.getAttribute('data-stt'), v = b.getAttribute('data-v');
        var on = g === 'engine' ? v === s.engine : v === modelBtn();
        b.className = on ? 'on' : ''; b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      langSel.value = LANGS.indexOf(s.language) >= 0 ? s.language : '';
      var groq = s.engine === 'groq', gem = s.engine === 'gemini', cloud = groq || gem;
      groqBox.hidden = !cloud; localBox.hidden = cloud;
      note.textContent = I.t(gem ? 'stt.geminiNote' : groq ? 'stt.groqNote' : 'stt.localNote');
      keyLabel.textContent = I.t(gem ? 'stt.gKey' : 'stt.key');
      keyNote.textContent = I.t(gem ? 'stt.gKeyNote' : 'stt.keyNote');
      getKey.textContent = I.t(gem ? 'stt.gKeyGet' : 'stt.keyGet');
      getKey.href = gem ? GKEYS_URL : KEYS_URL;
      keyIn.placeholder = gem ? 'AIza…' : I.t('stt.keyPh');
      if (document.activeElement !== keyIn && keyIn.value !== (s[keyName()] || '')) keyIn.value = s[keyName()] || '';
      permBtn.hidden = !gem || hasPerm;
      showBtn.textContent = I.t(keyIn.type === 'password' ? 'stt.keyShow' : 'stt.keyHide');
      keyState.textContent = I.t(s[keyName()] ? 'stt.keySaved' : 'stt.keyNone');
      var m = s.model === 'turbo' ? 'turbo' : 'small';
      if (msgKey) modelState.textContent = I.t(msgKey);
      else if (info && info.cached && info.cached[m]) modelState.textContent = I.t('stt.cached');
      else modelState.textContent = I.t('stt.notCached', { s: I.t('stt.size.' + m) });
      clearBtn.hidden = !(info && info.cached && info.cached[m]);
    }
    function save() { var o = {}; o.ar_stt = s; try { chrome.storage.local.set(o); } catch (e) {} }
    function refreshInfo() {
      try { chrome.runtime.sendMessage({ type: 'AR_STT_INFO' }, function (r) { void chrome.runtime.lastError; if (r && r.ok) { info = r; draw(); } }); } catch (e) {}
    }

    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.seg[data-stt] button');
      if (!b) return;
      var g = b.parentNode.getAttribute('data-stt'), v = b.getAttribute('data-v');
      if (g === 'engine') { var btn = modelBtn(); s.engine = v; s.model = modelId(btn); keyIn.value = s[keyName()] || ''; if (v === 'gemini') askPerm(); }
      else s.model = modelId(v);
      msgKey = null; save(); draw();
    });
    langSel.addEventListener('change', function () { s.language = langSel.value; save(); });
    var t = null;
    function saveKey() { s[keyName()] = keyIn.value.trim(); save(); draw(); }
    keyIn.addEventListener('input', function () { clearTimeout(t); t = setTimeout(saveKey, 400); });
    keyIn.addEventListener('change', saveKey);
    showBtn.addEventListener('click', function () { keyIn.type = keyIn.type === 'password' ? 'text' : 'password'; draw(); });
    getKey.addEventListener('click', function (e) {
      if (chrome.tabs && chrome.tabs.create) { e.preventDefault(); chrome.tabs.create({ url: s.engine === 'gemini' ? GKEYS_URL : KEYS_URL }); }
    });
    permBtn.addEventListener('click', askPerm);
    clearBtn.addEventListener('click', function () {
      var m = s.model === 'turbo' ? 'turbo' : 'small';
      try {
        chrome.runtime.sendMessage({ type: 'AR_STT_CLEAR', model: m }, function (r) {
          void chrome.runtime.lastError;
          if (r && r.ok) { msgKey = 'stt.cleared'; if (info && info.cached) info.cached[m] = false; draw(); }
        });
      } catch (e) {}
    });

    try {
      chrome.storage.local.get('ar_stt', function (o) {
        s = Object.assign({}, DEF, (o && o.ar_stt) || {});
        keyIn.value = s[keyName()] || '';
        draw(); refreshInfo(); checkPerm();
      });
    } catch (e) { draw(); }
    I.onChange(draw);
    if (I.ready) I.ready.then(draw);
  }

  window.ARSttSettings = { mount: mount };
})();
