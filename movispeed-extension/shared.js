/**
 * Shared constants, default configuration, shortcut helpers, and media utilities
 * for MoviSpeed Player across background, content scripts, dashboard, popup, and options.
 */
(function initMoviSpeedShared(root) {
  'use strict';

  const STORAGE_KEY = 'movispeed_settings';
  const RESUME_STORAGE_KEY = 'movispeed_resume_positions';
  const MAX_RESUME_ENTRIES = 200;

  const VIDEO_EXTENSIONS = ['mp4', 'mkv', 'webm', 'avi', 'mov', 'm4v', 'ts', 'm2ts', 'mts'];
  const AUDIO_EXTENSIONS = ['mp3', 'flac', 'wav'];
  const MEDIA_EXTENSIONS = [...VIDEO_EXTENSIONS, ...AUDIO_EXTENSIONS];

  const ACTION_CATALOG = [
    {
      id: 'speedUp',
      name: 'Increase Speed',
      category: 'Speed',
      hasValue: true,
      valueLabel: 'Step (x)',
      defaultValue: 0.25,
      min: 0.05,
      max: 4.0,
      step: 0.05,
      unit: 'x'
    },
    {
      id: 'speedDown',
      name: 'Decrease Speed',
      category: 'Speed',
      hasValue: true,
      valueLabel: 'Step (x)',
      defaultValue: 0.25,
      min: 0.05,
      max: 4.0,
      step: 0.05,
      unit: 'x'
    },
    {
      id: 'resetSpeed',
      name: 'Reset / Toggle 1.0x',
      category: 'Speed',
      hasValue: false
    },
    {
      id: 'setSpeed',
      name: 'Set Exact Speed',
      category: 'Speed',
      hasValue: true,
      valueLabel: 'Speed (x)',
      defaultValue: 2.0,
      min: 0.1,
      max: 16.0,
      step: 0.1,
      unit: 'x'
    },
    {
      id: 'toggleSpeed',
      name: 'Toggle Target Speed',
      category: 'Speed',
      hasValue: true,
      valueLabel: 'Target (x)',
      defaultValue: 2.0,
      min: 0.1,
      max: 16.0,
      step: 0.1,
      unit: 'x'
    },
    {
      id: 'cycleSpeed',
      name: 'Cycle Presets (1x–2x)',
      category: 'Speed',
      hasValue: false
    },
    {
      id: 'togglePlay',
      name: 'Play / Pause',
      category: 'Playback',
      hasValue: false
    },
    {
      id: 'seekForward',
      name: 'Seek Forward',
      category: 'Navigation',
      hasValue: true,
      valueLabel: 'Seconds',
      defaultValue: 10,
      min: 1,
      max: 300,
      step: 1,
      unit: 's'
    },
    {
      id: 'seekBackward',
      name: 'Seek Backward',
      category: 'Navigation',
      hasValue: true,
      valueLabel: 'Seconds',
      defaultValue: 10,
      min: 1,
      max: 300,
      step: 1,
      unit: 's'
    },
    {
      id: 'frameForward',
      name: 'Frame Step Forward',
      category: 'Navigation',
      hasValue: true,
      valueLabel: 'Frames',
      defaultValue: 1,
      min: 1,
      max: 30,
      step: 1,
      unit: 'f'
    },
    {
      id: 'frameBackward',
      name: 'Frame Step Backward',
      category: 'Navigation',
      hasValue: true,
      valueLabel: 'Frames',
      defaultValue: 1,
      min: 1,
      max: 30,
      step: 1,
      unit: 'f'
    },
    {
      id: 'volumeUp',
      name: 'Volume Up',
      category: 'Audio',
      hasValue: true,
      valueLabel: 'Step (%)',
      defaultValue: 10,
      min: 1,
      max: 50,
      step: 1,
      unit: '%'
    },
    {
      id: 'volumeDown',
      name: 'Volume Down',
      category: 'Audio',
      hasValue: true,
      valueLabel: 'Step (%)',
      defaultValue: 10,
      min: 1,
      max: 50,
      step: 1,
      unit: '%'
    },
    {
      id: 'toggleMute',
      name: 'Mute / Unmute',
      category: 'Audio',
      hasValue: false
    },
    {
      id: 'togglePip',
      name: 'Toggle Picture-in-Picture',
      category: 'Window',
      hasValue: false
    },
    {
      id: 'toggleFullscreen',
      name: 'Toggle Fullscreen',
      category: 'Window',
      hasValue: false
    },
    {
      id: 'togglePitch',
      name: 'Toggle Preserve Pitch',
      category: 'Audio',
      hasValue: false
    }
  ];

  const ACTION_MAP = Object.fromEntries(ACTION_CATALOG.map((a) => [a.id, a]));

  function createDefaultShortcuts() {
    return [
      {
        id: 'sc_speed_down',
        enabled: true,
        key: { code: 'KeyS', key: 's', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'speedDown',
        value: 0.25
      },
      {
        id: 'sc_speed_up',
        enabled: true,
        key: { code: 'KeyD', key: 'd', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'speedUp',
        value: 0.25
      },
      {
        id: 'sc_speed_reset',
        enabled: true,
        key: { code: 'KeyR', key: 'r', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'resetSpeed',
        value: null
      },
      {
        id: 'sc_speed_toggle_2x',
        enabled: true,
        key: { code: 'KeyG', key: 'g', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'toggleSpeed',
        value: 2.0
      },
      {
        id: 'sc_seek_back',
        enabled: true,
        key: { code: 'KeyZ', key: 'z', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'seekBackward',
        value: 10
      },
      {
        id: 'sc_seek_fwd',
        enabled: true,
        key: { code: 'KeyX', key: 'x', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'seekForward',
        value: 10
      },
      {
        id: 'sc_frame_back',
        enabled: true,
        key: { code: 'Comma', key: ',', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'frameBackward',
        value: 1
      },
      {
        id: 'sc_frame_fwd',
        enabled: true,
        key: { code: 'Period', key: '.', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'frameForward',
        value: 1
      },
      {
        id: 'sc_mute',
        enabled: true,
        key: { code: 'KeyM', key: 'm', ctrlKey: false, altKey: false, shiftKey: true, metaKey: false },
        action: 'toggleMute',
        value: null
      },
      {
        id: 'sc_pip',
        enabled: true,
        key: { code: 'KeyP', key: 'p', ctrlKey: false, altKey: false, shiftKey: true, metaKey: false },
        action: 'togglePip',
        value: null
      },
      {
        id: 'sc_fullscreen',
        enabled: true,
        key: { code: 'KeyF', key: 'f', ctrlKey: false, altKey: false, shiftKey: true, metaKey: false },
        action: 'toggleFullscreen',
        value: null
      }
    ];
  }

  function getDefaultSettings() {
    return {
      globalSpeed: 1.0,
      rememberPerDomain: false,
      domainSpeeds: {},
      speedStep: 0.25,
      minSpeed: 0.1,
      maxSpeed: 16.0,
      preservePitch: true,
      skipSeconds: 10,
      spacebarEnabled: true,
      spacebarThresholdMs: 250,
      spacebarFastSpeed: 2.0,
      showHud: true,
      hudPosition: 'top-left',
      hudDurationMs: 900,
      playerTheme: 'dark',
      resumePlayback: true,
      shortcuts: createDefaultShortcuts(),
      recentUrls: []
    };
  }

  function clampSpeed(value, min = 0.1, max = 16.0) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 1.0;
    const clamped = Math.min(max, Math.max(min, num));
    return Math.round(clamped * 100) / 100;
  }

  function formatSpeed(value, compact = false) {
    const num = clampSpeed(value);
    if (compact) {
      return `${Number(num.toFixed(2))}x`;
    }
    return `${num.toFixed(2).replace(/\.?0+$/, '')}x`;
  }

  function formatBadgeSpeed(value) {
    const num = clampSpeed(value);
    if (Math.abs(num - 1.0) < 0.005) return '';
    const str = Number(num.toFixed(2)).toString();
    return `${str}x`.slice(0, 4);
  }

  function mergeSettings(raw) {
    const defaults = getDefaultSettings();
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      ...defaults,
      ...src,
      domainSpeeds: { ...(src.domainSpeeds || {}) },
      shortcuts: Array.isArray(src.shortcuts) ? src.shortcuts : defaults.shortcuts,
      recentUrls: Array.isArray(src.recentUrls) ? src.recentUrls : []
    };
  }

  async function loadSettings() {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    return mergeSettings(data[STORAGE_KEY]);
  }

  async function saveSettings(patchOrFull) {
    const current = await loadSettings();
    const next = mergeSettings({ ...current, ...patchOrFull });
    await chrome.storage.local.set({ [STORAGE_KEY]: next });
    return next;
  }

  function getEffectiveSpeed(settings, hostname) {
    if (settings.rememberPerDomain && hostname && settings.domainSpeeds && settings.domainSpeeds[hostname] != null) {
      return clampSpeed(settings.domainSpeeds[hostname], settings.minSpeed, settings.maxSpeed);
    }
    return clampSpeed(settings.globalSpeed, settings.minSpeed, settings.maxSpeed);
  }

  const CODE_LABELS = {
    Space: 'Space',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backslash: '\\',
    BracketLeft: '[',
    BracketRight: ']',
    Semicolon: ';',
    Quote: "'",
    Minus: '-',
    Equal: '=',
    Backquote: '`',
    Enter: 'Enter',
    Tab: 'Tab',
    Backspace: 'Backspace',
    Escape: 'Esc'
  };

  function formatKeyCode(code, fallbackKey) {
    if (!code && !fallbackKey) return 'Unbound';
    if (code && CODE_LABELS[code]) return CODE_LABELS[code];
    if (code && code.startsWith('Key')) return code.slice(3);
    if (code && code.startsWith('Digit')) return code.slice(5);
    if (code && code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
    if (fallbackKey && fallbackKey.length === 1) return fallbackKey.toUpperCase();
    return code || fallbackKey || 'Key';
  }

  function formatKeyCombo(keyObj) {
    if (!keyObj || (!keyObj.code && !keyObj.key)) return 'Click to bind';
    const parts = [];
    if (keyObj.ctrlKey) parts.push('Ctrl');
    if (keyObj.altKey) parts.push('Alt');
    if (keyObj.shiftKey) parts.push('Shift');
    if (keyObj.metaKey) parts.push('Meta');
    parts.push(formatKeyCode(keyObj.code, keyObj.key));
    return parts.join(' + ');
  }

  const MODIFIER_CODES = new Set([
    'ShiftLeft', 'ShiftRight',
    'ControlLeft', 'ControlRight',
    'AltLeft', 'AltRight',
    'MetaLeft', 'MetaRight'
  ]);

  function isModifierOnlyEvent(e) {
    return MODIFIER_CODES.has(e.code) || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key);
  }

  function eventToKeyCombo(e) {
    return {
      code: e.code || '',
      key: (e.key || '').toLowerCase(),
      ctrlKey: Boolean(e.ctrlKey),
      altKey: Boolean(e.altKey),
      shiftKey: Boolean(e.shiftKey),
      metaKey: Boolean(e.metaKey)
    };
  }

  function matchesKeyEvent(keyObj, e) {
    if (!keyObj) return false;
    if (Boolean(keyObj.ctrlKey) !== Boolean(e.ctrlKey)) return false;
    if (Boolean(keyObj.altKey) !== Boolean(e.altKey)) return false;
    if (Boolean(keyObj.shiftKey) !== Boolean(e.shiftKey)) return false;
    if (Boolean(keyObj.metaKey) !== Boolean(e.metaKey)) return false;

    if (keyObj.code && e.code) {
      return keyObj.code === e.code;
    }
    if (keyObj.key && e.key) {
      return keyObj.key.toLowerCase() === e.key.toLowerCase();
    }
    return false;
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.isContentEditable) return true;
    if (el.getAttribute && el.getAttribute('contenteditable') === 'true') return true;
    if (el.getAttribute && el.getAttribute('role') === 'textbox') return true;
    return false;
  }

  function isEditableTarget(e) {
    if (e && typeof e.composedPath === 'function') {
      const path = e.composedPath();
      for (const node of path) {
        if (isEditableElement(node)) return true;
      }
    }
    if (e && isEditableElement(e.target)) return true;

    let active = document.activeElement;
    while (active) {
      if (isEditableElement(active)) return true;
      active = active.shadowRoot ? active.shadowRoot.activeElement : null;
    }
    return false;
  }

  function formatTime(seconds) {
    const s = Number(seconds);
    if (!Number.isFinite(s) || s < 0) return '0:00';
    const total = Math.floor(s);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
    return `${mins}:${pad(secs)}`;
  }

  function normalizeSrtTimestamp(ts) {
    const cleaned = ts.trim().replace(',', '.');
    const parts = cleaned.split(':');
    if (parts.length === 2) {
      return `00:${parts[0].padStart(2, '0')}:${parts[1]}`;
    }
    if (parts.length === 3) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2]}`;
    }
    return cleaned;
  }

  function srtToVtt(srtText) {
    const normalized = String(srtText || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim();

    if (!normalized) return 'WEBVTT\n\n';
    if (normalized.startsWith('WEBVTT')) return normalized;

    const blocks = normalized.split(/\n{2,}/);
    const cues = [];

    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trimEnd());
      if (!lines.length) continue;

      let timeLineIdx = 0;
      if (/^\d+$/.test(lines[0].trim()) && lines.length > 1) {
        timeLineIdx = 1;
      }

      const timeLine = lines[timeLineIdx];
      const match = timeLine && timeLine.match(
        /^(\d{1,2}:)?\d{1,2}:\d{2}[,.]\d{3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[,.]\d{3}(.*)$/
      );

      if (!match) continue;

      const [rawStart, rawRest] = timeLine.split('-->');
      const restTrimmed = rawRest.trim();
      const firstSpace = restTrimmed.indexOf(' ');
      const rawEnd = firstSpace === -1 ? restTrimmed : restTrimmed.slice(0, firstSpace);
      const settingsTail = firstSpace === -1 ? '' : restTrimmed.slice(firstSpace);

      const start = normalizeSrtTimestamp(rawStart);
      const end = normalizeSrtTimestamp(rawEnd);
      const text = lines.slice(timeLineIdx + 1).join('\n');

      cues.push(`${start} --> ${end}${settingsTail}\n${text}`);
    }

    return `WEBVTT\n\n${cues.join('\n\n')}\n`;
  }

  function getFileExtension(name) {
    const clean = String(name || '').split('?')[0].split('#')[0];
    const dot = clean.lastIndexOf('.');
    return dot === -1 ? '' : clean.slice(dot + 1).toLowerCase();
  }

  function isSupportedMediaFile(name, mimeType = '') {
    const ext = getFileExtension(name);
    if (MEDIA_EXTENSIONS.includes(ext)) return true;
    if (mimeType && (mimeType.startsWith('video/') || mimeType.startsWith('audio/'))) return true;
    return false;
  }

  function isAudioFile(name, mimeType = '') {
    const ext = getFileExtension(name);
    if (AUDIO_EXTENSIONS.includes(ext)) return true;
    if (mimeType && mimeType.startsWith('audio/')) return true;
    return false;
  }

  function isMpegTsFile(name, mimeType = '') {
    const ext = getFileExtension(name);
    if (ext === 'ts' || ext === 'm2ts' || ext === 'mts') return true;
    if (mimeType && (mimeType === 'video/mp2t' || mimeType === 'video/vnd.dlna.mpeg-tts')) return true;
    return false;
  }

  function getMediaResumeKey(item) {
    if (!item) return null;
    if (item.file) {
      return `file:${item.file.name}|${item.file.size}|${item.file.lastModified}`;
    }
    if (item.src && !String(item.src).startsWith('blob:')) {
      return `url:${item.src}`;
    }
    return null;
  }

  async function loadResumePositions() {
    const data = await chrome.storage.local.get(RESUME_STORAGE_KEY);
    const map = data[RESUME_STORAGE_KEY];
    return map && typeof map === 'object' ? map : {};
  }

  async function getResumePosition(key) {
    if (!key) return null;
    const map = await loadResumePositions();
    const entry = map[key];
    return entry && Number.isFinite(entry.currentTime) ? entry : null;
  }

  async function saveResumePosition(key, info, existingMap = null) {
    if (!key || !info) return;
    const currentTime = Number(info.currentTime);
    const duration = Number(info.duration);
    if (!Number.isFinite(currentTime) || currentTime < 0) return;

    const map = existingMap && typeof existingMap === 'object' ? existingMap : await loadResumePositions();

    // Clear saved progress if barely started (< 1s) or finished (>= 98% or within last 1.5s)
    const isCompleted = Number.isFinite(duration) && duration > 5 &&
      (currentTime >= duration - 1.5 || currentTime / duration >= 0.98);

    if (currentTime < 1 || isCompleted) {
      if (key in map) {
        delete map[key];
        await chrome.storage.local.set({ [RESUME_STORAGE_KEY]: map });
      }
      return;
    }

    map[key] = {
      name: String(info.name || ''),
      currentTime: Math.round(currentTime * 10) / 10,
      duration: Number.isFinite(duration) ? Math.round(duration * 10) / 10 : 0,
      updatedAt: Date.now()
    };

    const keys = Object.keys(map);
    if (keys.length > MAX_RESUME_ENTRIES) {
      keys.sort((a, b) => (map[a].updatedAt || 0) - (map[b].updatedAt || 0));
      const removeCount = keys.length - MAX_RESUME_ENTRIES;
      for (let i = 0; i < removeCount; i++) {
        delete map[keys[i]];
      }
    }

    await chrome.storage.local.set({ [RESUME_STORAGE_KEY]: map });
  }

  async function removeResumePosition(key) {
    if (!key) return;
    const map = await loadResumePositions();
    if (key in map) {
      delete map[key];
      await chrome.storage.local.set({ [RESUME_STORAGE_KEY]: map });
    }
  }

  async function clearAllResumePositions() {
    await chrome.storage.local.remove(RESUME_STORAGE_KEY);
  }

  function generateId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  root.MoviSpeedShared = {
    STORAGE_KEY,
    RESUME_STORAGE_KEY,
    VIDEO_EXTENSIONS,
    AUDIO_EXTENSIONS,
    MEDIA_EXTENSIONS,
    ACTION_CATALOG,
    ACTION_MAP,
    createDefaultShortcuts,
    getDefaultSettings,
    clampSpeed,
    formatSpeed,
    formatBadgeSpeed,
    mergeSettings,
    loadSettings,
    saveSettings,
    getEffectiveSpeed,
    formatKeyCombo,
    isModifierOnlyEvent,
    eventToKeyCombo,
    matchesKeyEvent,
    isEditableTarget,
    formatTime,
    srtToVtt,
    getFileExtension,
    isSupportedMediaFile,
    isAudioFile,
    isMpegTsFile,
    getMediaResumeKey,
    loadResumePositions,
    getResumePosition,
    saveResumePosition,
    removeResumePosition,
    clearAllResumePositions,
    generateId
  };
})(globalThis);
