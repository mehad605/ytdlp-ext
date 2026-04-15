// popup.js
'use strict';

// ─── Defaults ──────────────────────────────────────────────────────────────────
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

let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

// ─── Shortcut display ─────────────────────────────────────────────────────────
function scLabel(sc) {
  const parts = [];
  if (sc.ctrl)  parts.push('Ctrl');
  if (sc.alt)   parts.push('Alt');
  if (sc.shift) parts.push('Shift');
  parts.push(sc.key.toUpperCase());
  return parts.join('+');
}

function renderShortcuts() {
  document.getElementById('sc-start').textContent = scLabel(settings.shortcuts.start);
  document.getElementById('sc-stop') .textContent = scLabel(settings.shortcuts.stopSave);
  document.getElementById('sc-opts') .textContent = scLabel(settings.shortcuts.stopSaveOptions);
}

// ─── Load settings ────────────────────────────────────────────────────────────
function loadSettings() {
  chrome.storage.sync.get(['ytdlpSettings'], result => {
    if (result.ytdlpSettings) {
      settings = deepMerge(DEFAULT_SETTINGS, result.ytdlpSettings);
    }
    applySettingsToUI();
    renderShortcuts();
  });
}

function applySettingsToUI() {
  document.getElementById('save-location')  .value = settings.saveLocation;
  document.getElementById('video-quality')  .value = settings.videoQuality;
  document.getElementById('audio-quality')  .value = settings.audioQuality;
  document.getElementById('fps')            .value = settings.fps;
  document.getElementById('format')         .value = settings.format;
}

// ─── Save settings ────────────────────────────────────────────────────────────
function saveSettings() {
  settings.saveLocation  = document.getElementById('save-location') .value.trim();
  settings.videoQuality  = document.getElementById('video-quality') .value;
  settings.audioQuality  = document.getElementById('audio-quality') .value;
  settings.fps           = document.getElementById('fps')           .value;
  settings.format        = document.getElementById('format')        .value;

  chrome.storage.sync.set({ ytdlpSettings: settings }, () => {
    // Notify content script
    getActiveTab(tab => {
      if (tab) {
        chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_UPDATED', settings }).catch(() => {});
      }
    });
    flashBtn(document.getElementById('save-btn'), '✓ Saved');
  });
}

// ─── Deep merge ───────────────────────────────────────────────────────────────
function deepMerge(target, source) {
  const out = JSON.parse(JSON.stringify(target));
  for (const k of Object.keys(source)) {
    if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k])) {
      out[k] = deepMerge(target[k] || {}, source[k]);
    } else {
      out[k] = source[k];
    }
  }
  return out;
}

// ─── Get active YouTube tab ───────────────────────────────────────────────────
function getActiveTab(cb) {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tab = tabs[0];
    if (tab && tab.url && tab.url.includes('youtube.com/watch')) {
      cb(tab);
    } else {
      cb(null);
    }
  });
}

// ─── Init: check if on YouTube ────────────────────────────────────────────────
  function init() {
    loadSettings();

    getActiveTab(tab => {
      if (!tab) {
        document.getElementById('not-yt').classList.remove('hidden');
        return;
      }
      document.getElementById('yt-panel').classList.remove('hidden');

      // Load last command and float state
      chrome.storage.local.get(['lastCommand'], r => {
        if (r.lastCommand) showCommand(r.lastCommand);
      });

      chrome.tabs.sendMessage(tab.id, { type: 'GET_STATE' }, resp => {
        if (resp) {
          const btn = document.getElementById('btn-float');
          btn.textContent = resp.floatEnabled ? '📌 Float: ON' : '📌 Float: OFF';
        }
      });
    });
  }

// ─── Show command ─────────────────────────────────────────────────────────────
function showCommand(cmd) {
  const sec = document.getElementById('cmd-section');
  const txt = document.getElementById('cmd-text');
  sec.style.display = 'block';
  txt.textContent = cmd;
}

// ─── Flash button ─────────────────────────────────────────────────────────────
function flashBtn(btn, msg) {
  const orig = btn.textContent;
  btn.textContent = msg;
  btn.disabled = true;
  setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 1500);
}

// ─── Rebind logic ─────────────────────────────────────────────────────────────
let rebindTarget = null;
let pendingKey   = null;

function openRebind(target) {
  rebindTarget = target;
  pendingKey   = null;
  document.getElementById('rebind-display').textContent = 'waiting…';
  document.getElementById('rebind-confirm').disabled = true;
  document.getElementById('rebind-overlay').classList.remove('hidden');
}

function closeRebind() {
  document.getElementById('rebind-overlay').classList.add('hidden');
  rebindTarget = null;
  pendingKey   = null;
}

document.addEventListener('keydown', e => {
  if (document.getElementById('rebind-overlay').classList.contains('hidden')) return;

  // Ignore bare modifiers
  if (['Control','Alt','Shift','Meta'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();

  pendingKey = {
    key:   e.key.toLowerCase(),
    alt:   e.altKey,
    ctrl:  e.ctrlKey,
    shift: e.shiftKey
  };

  const label_parts = [];
  if (e.ctrlKey)  label_parts.push('Ctrl');
  if (e.altKey)   label_parts.push('Alt');
  if (e.shiftKey) label_parts.push('Shift');
  label_parts.push(e.key.toUpperCase());

  document.getElementById('rebind-display').textContent = label_parts.join('+');
  document.getElementById('rebind-confirm').disabled = false;
}, true);

// ─── Wire up buttons ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  init();

  // Action buttons → send to content script
  document.getElementById('btn-start').addEventListener('click', () => {
    getActiveTab(tab => {
      if (tab) chrome.tabs.sendMessage(tab.id, { type: 'ACTION_START' }).catch(() => {});
    });
  });

  document.getElementById('btn-stop').addEventListener('click', () => {
    getActiveTab(tab => {
      if (tab) chrome.tabs.sendMessage(tab.id, { type: 'ACTION_STOP_SAVE' }).catch(() => {});
    });
  });

  document.getElementById('btn-opts').addEventListener('click', () => {
    getActiveTab(tab => {
      if (tab) chrome.tabs.sendMessage(tab.id, { type: 'ACTION_STOP_OPTIONS' }).catch(() => {});
    });
  });

  // Float toggle
  document.getElementById('btn-float').addEventListener('click', () => {
    getActiveTab(tab => {
      if (tab) {
        chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_FLOAT' }, resp => {
          const btn = document.getElementById('btn-float');
          if (resp) {
            btn.textContent = resp.floatEnabled ? '📌 Float: ON' : '📌 Float: OFF';
          }
        });
      }
    });
  });

  // Save settings
  document.getElementById('save-btn').addEventListener('click', saveSettings);

  // Copy command
  document.getElementById('copy-btn').addEventListener('click', () => {
    const cmd = document.getElementById('cmd-text').textContent;
    if (cmd) {
      navigator.clipboard.writeText(cmd).then(() => {
        flashBtn(document.getElementById('copy-btn'), '✓ Copied');
      });
    }
  });

  // Pencil buttons (rebind)
  document.querySelectorAll('.pencil').forEach(btn => {
    btn.addEventListener('click', () => openRebind(btn.dataset.sc));
  });

  document.getElementById('rebind-cancel').addEventListener('click', closeRebind);

  document.getElementById('rebind-confirm').addEventListener('click', () => {
    if (!pendingKey || !rebindTarget) return;
    settings.shortcuts[rebindTarget] = pendingKey;
    chrome.storage.sync.set({ ytdlpSettings: settings }, () => {
      getActiveTab(tab => {
        if (tab) chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_UPDATED', settings }).catch(() => {});
      });
      renderShortcuts();
      closeRebind();
    });
  });

  // Listen for command generated while popup is open
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.lastCommand) {
      showCommand(changes.lastCommand.newValue);
    }
  });
});
