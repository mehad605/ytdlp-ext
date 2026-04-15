// content.js
(() => {
  'use strict';

  // ─── State ───────────────────────────────────────────────────────────────────
  const state = {
    startTime: null,
    floatEnabled: false
  };

  const DEFAULT_SETTINGS = {
    saveLocation: '~/Downloads/Videos',
    videoQuality: '720',
    audioQuality: 'best',
    fps: 'best',
    format: 'mp4',
    floatEnabled: false,
    shortcuts: {
      start:           { key: 'b', alt: true,  ctrl: false, shift: false },
      stopSave:        { key: 'm', alt: true,  ctrl: false, shift: false },
      stopSaveOptions: { key: 'm', alt: true,  ctrl: true,  shift: false }
    }
  };

  let settings = deepClone(DEFAULT_SETTINGS);

  // ─── Helpers ─────────────────────────────────────────────────────────────────
  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function deepMerge(target, source) {
    const out = deepClone(target);
    for (const k of Object.keys(source)) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k])) {
        out[k] = deepMerge(target[k] || {}, source[k]);
      } else {
        out[k] = source[k];
      }
    }
    return out;
  }

  function getVideo() {
    return document.querySelector('video.html5-main-video') || document.querySelector('video');
  }

  function fmt(sec) {
    if (sec === null || sec === undefined) return '--:--';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
    return `${m}:${pad(s)}`;
  }

  function fmtCmd(sec) {
    if (sec === null) return '00:00:00';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  // ─── Command builder ─────────────────────────────────────────────────────────
  function buildCommand(startSec, stopSec, opts) {
    const o = opts || settings;
    const url = window.location.href.replace(/&t=\d+/, '');
    const start = fmtCmd(startSec);
    const stop  = fmtCmd(stopSec);
    const { videoQuality: vq, audioQuality: aq, fps, format: fmt2, saveLocation } = o;

    let fmtStr;
    const audioOnly = ['mp3', 'aac', 'opus', 'ogg'].includes(fmt2);

    if (audioOnly) {
      const aqPart = aq === 'best' ? 'bestaudio' : `bestaudio[abr<=${aq}]`;
      fmtStr = `-f ${aqPart} -x --audio-format ${fmt2}`;
    } else {
      let vPart = vq === 'best' ? 'bestvideo' : `bestvideo[height<=${vq}]`;
      if (fps !== 'best') vPart += `[fps<=${fps}]`;
      const aPart = aq === 'best' ? 'bestaudio' : `bestaudio[abr<=${aq}]`;
      fmtStr = `-f "${vPart}+${aPart}/best[height<=${vq === 'best' ? '1080' : vq}]" --merge-output-format ${fmt2}`;
    }

    const output  = `-o "${saveLocation}/%(uploader)s/%(title)s/%(title)s_%(section_start)s-%(section_end)s.%(ext)s"`;
    const section = `--download-sections "*${start}-${stop}"`;

    return `yt-dlp ${section} ${fmtStr} ${output} "${url}"`;
  }

  // ─── Actions ─────────────────────────────────────────────────────────────────
  function actionStart() {
    const v = getVideo();
    if (!v) return;
    state.startTime = v.currentTime;
    updateFloat();
    chrome.runtime.sendMessage({ type: 'START_SET', time: state.startTime }).catch(() => {});
    toast(`▶ Start: ${fmt(state.startTime)}`);
  }

  function actionStopSave(opts = null) {
    const v = getVideo();
    if (!v) return;

    if (state.startTime === null) { toast('⚠ Set start time first!', 'error'); return; }

    const stopTime = v.currentTime;
    if (stopTime <= state.startTime) { toast('⚠ Stop must be after start!', 'error'); return; }

    v.pause();

    const cmd = buildCommand(state.startTime, stopTime, opts || settings);

    // Copy to clipboard
    copyText(cmd).then(() => toast('✓ Command copied!', 'success'))
                 .catch(() => toast('⚠ Copy failed — see popup', 'warn'));

    chrome.runtime.sendMessage({
      type: 'COMMAND_GENERATED',
      command: cmd,
      startTime: state.startTime,
      stopTime
    }).catch(() => {});

    state.startTime = null;
    updateFloat();
  }

  function actionStopSaveOptions() {
    const v = getVideo();
    if (!v) return;
    if (state.startTime === null) { toast('⚠ Set start time first!', 'error'); return; }
    const stopTime = v.currentTime;
    if (stopTime <= state.startTime) { toast('⚠ Stop must be after start!', 'error'); return; }
    v.pause();
    showOptionsDialog(state.startTime, stopTime);
  }

  async function copyText(text) {
    if (navigator.clipboard) {
      return navigator.clipboard.writeText(text);
    }
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  // ─── Keyboard shortcuts ───────────────────────────────────────────────────────
  function matches(e, sc) {
    return e.key.toLowerCase() === sc.key.toLowerCase() &&
      !!e.altKey  === !!sc.alt  &&
      !!e.ctrlKey === !!sc.ctrl &&
      !!e.shiftKey === !!sc.shift;
  }

  document.addEventListener('keydown', (e) => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;

    const sc = settings.shortcuts;
    // Check most-specific (ctrl+alt) first to avoid ambiguity
    if (matches(e, sc.stopSaveOptions)) {
      e.preventDefault(); e.stopPropagation();
      actionStopSaveOptions();
    } else if (matches(e, sc.stopSave)) {
      e.preventDefault(); e.stopPropagation();
      actionStopSave();
    } else if (matches(e, sc.start)) {
      e.preventDefault(); e.stopPropagation();
      actionStart();
    }
  }, true);

  // ─── Toast ───────────────────────────────────────────────────────────────────
  function toast(msg, type = 'info') {
    let el = document.getElementById('ytdlp-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ytdlp-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'ytdlp-toast ytdlp-toast-' + type;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'ytdlp-toast'; }, 3200);
  }

  // ─── Float widget ─────────────────────────────────────────────────────────────
  function createFloat() {
    if (document.getElementById('ytdlp-float')) return;

    const el = document.createElement('div');
    el.id = 'ytdlp-float';
    el.innerHTML = `
      <div class="ytf-header" id="ytf-drag">
        <span class="ytf-title">⬇ yt-dlp</span>
        <button class="ytf-close" id="ytf-close">✕</button>
      </div>
      <div class="ytf-status">
        Start: <span id="ytf-start">--:--</span>
      </div>
      <div class="ytf-btns">
        <button class="ytf-btn ytf-start" id="ytf-btn-start">▶ Start</button>
        <button class="ytf-btn ytf-stop"  id="ytf-btn-stop">⬛ Stop &amp; Save</button>
        <button class="ytf-btn ytf-opts"  id="ytf-btn-opts">⚙ Stop & Save with Options</button>
      </div>
    `;
    document.body.appendChild(el);

    makeDraggable(el, el.querySelector('#ytf-drag'));

    el.style.display = settings.floatEnabled ? 'block' : 'none';

    el.querySelector('#ytf-close').addEventListener('click', () => {
      el.style.display = 'none';
      settings.floatEnabled = false;
      chrome.storage.sync.set({ ytdlpSettings: settings });
    });
    el.querySelector('#ytf-btn-start').addEventListener('click', actionStart);
    el.querySelector('#ytf-btn-stop') .addEventListener('click', () => actionStopSave());
    el.querySelector('#ytf-btn-opts') .addEventListener('click', actionStopSaveOptions);
  }

  function updateFloat() {
    const el = document.getElementById('ytf-start');
    if (el) el.textContent = state.startTime !== null ? fmt(state.startTime) : '--:--';
  }

  function makeDraggable(el, handle) {
    let dragging = false, sx, sy, ox, oy;
    handle.addEventListener('mousedown', e => {
      if (e.target.id === 'ytf-close') return;
      dragging = true;
      sx = e.clientX; sy = e.clientY;
      ox = el.offsetLeft; oy = el.offsetTop;
      e.preventDefault();
    });
    document.addEventListener('mousemove', e => {
      if (!dragging) return;
      el.style.left   = `${ox + e.clientX - sx}px`;
      el.style.top    = `${oy + e.clientY - sy}px`;
      el.style.right  = 'auto';
      el.style.bottom = 'auto';
    });
    document.addEventListener('mouseup', () => { dragging = false; });
  }

  // ─── Options dialog ───────────────────────────────────────────────────────────
  function showOptionsDialog(startSec, stopSec) {
    const existing = document.getElementById('ytdlp-dialog');
    if (existing) existing.remove();

    const s = settings;

    function optHtml(vals, curr, labelFn) {
      return vals.map(v => `<option value="${v}" ${curr === v ? 'selected' : ''}>${labelFn(v)}</option>`).join('');
    }

    const el = document.createElement('div');
    el.id = 'ytdlp-dialog';
    el.innerHTML = `
      <div class="ytd-overlay"></div>
      <div class="ytd-box">
        <div class="ytd-head">
          <span>Save Options</span>
          <button class="ytd-close" id="ytd-close">✕</button>
        </div>
        <div class="ytd-body">
          <div class="ytd-row">
            <label>Range</label>
            <span class="ytd-range">${fmt(startSec)} → ${fmt(stopSec)}</span>
          </div>
          <div class="ytd-row">
            <label>Video Quality</label>
            <select id="ytd-vq">
              ${optHtml(['best','2160','1440','1080','720','480','360'], s.videoQuality,
                v => v === 'best' ? 'Best' : v + 'p')}
            </select>
          </div>
          <div class="ytd-row">
            <label>Audio Quality</label>
            <select id="ytd-aq">
              ${optHtml(['best','320','256','192','128','96'], s.audioQuality,
                v => v === 'best' ? 'Best' : v + 'k')}
            </select>
          </div>
          <div class="ytd-row">
            <label>FPS</label>
            <select id="ytd-fps">
              ${optHtml(['best','60','30','24'], s.fps,
                v => v === 'best' ? 'Best' : v + ' fps')}
            </select>
          </div>
          <div class="ytd-row">
            <label>Format</label>
            <select id="ytd-fmt">
              ${optHtml(['mp4','mkv','webm','mp3','aac'], s.format,
                v => v.toUpperCase())}
            </select>
          </div>
          <div class="ytd-row">
            <label>Save To</label>
            <input id="ytd-loc" type="text" value="${s.saveLocation}" />
          </div>
        </div>
        <div class="ytd-foot">
          <button class="ytd-btn ytd-cancel" id="ytd-cancel">Cancel</button>
          <button class="ytd-btn ytd-confirm" id="ytd-confirm">⬇ Generate &amp; Copy</button>
        </div>
      </div>
    `;
    document.body.appendChild(el);

    const close = () => el.remove();
    el.querySelector('#ytd-close') .addEventListener('click', close);
    el.querySelector('#ytd-cancel').addEventListener('click', close);
    el.querySelector('.ytd-overlay').addEventListener('click', close);

    el.querySelector('#ytd-confirm').addEventListener('click', () => {
      const opts = {
        ...settings,
        videoQuality: el.querySelector('#ytd-vq').value,
        audioQuality: el.querySelector('#ytd-aq').value,
        fps:          el.querySelector('#ytd-fps').value,
        format:       el.querySelector('#ytd-fmt').value,
        saveLocation: el.querySelector('#ytd-loc').value
      };
      const cmd = buildCommand(startSec, stopSec, opts);
      copyText(cmd).then(() => toast('✓ Command copied!', 'success'))
                   .catch(() => toast('⚠ Copy failed — see popup', 'warn'));
      chrome.runtime.sendMessage({
        type: 'COMMAND_GENERATED',
        command: cmd, startTime: startSec, stopTime: stopSec
      }).catch(() => {});
      state.startTime = null;
      updateFloat();
      close();
    });
  }

  // ─── Message listener ─────────────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'GET_STATE') {
      const v = getVideo();
      sendResponse({
        startTime:   state.startTime,
        currentTime: v ? v.currentTime : null,
        floatEnabled: settings.floatEnabled
      });
      return false;
    }
    if (msg.type === 'SETTINGS_UPDATED') {
      settings = deepMerge(settings, msg.settings);
    }
    if (msg.type === 'TOGGLE_FLOAT') {
      const f = document.getElementById('ytdlp-float');
      if (f) {
        settings.floatEnabled = !settings.floatEnabled;
        f.style.display = settings.floatEnabled ? 'block' : 'none';
        chrome.storage.sync.set({ ytdlpSettings: settings });
      }
      sendResponse({ floatEnabled: settings.floatEnabled });
    }
    if (msg.type === 'ACTION_START')        { actionStart(); }
    if (msg.type === 'ACTION_STOP_SAVE')    { actionStopSave(); }
    if (msg.type === 'ACTION_STOP_OPTIONS') { actionStopSaveOptions(); }
    return false;
  });

  // ─── Init ─────────────────────────────────────────────────────────────────────
  chrome.storage.sync.get(['ytdlpSettings'], result => {
    if (result.ytdlpSettings) {
      settings = deepMerge(settings, result.ytdlpSettings);
    }
    createFloat();
  });

})();
