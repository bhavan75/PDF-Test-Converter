/**
 * MoviSpeed Player — Global Speed Engine, Smart Spacebar Gesture,
 * Custom Shortcut Executor, Shadow DOM Media Controller, and HUD Overlay.
 * Injected across all pages & iframes (and loaded inside player.html).
 */
(function initMoviSpeedContent() {
  'use strict';

  if (window.__moviSpeedInitialized) return;
  window.__moviSpeedInitialized = true;

  const S = globalThis.MoviSpeedShared;
  if (!S) return;

  let settings = S.getDefaultSettings();
  let lastNonOneSpeed = 1.5;
  let lastToggleOriginSpeed = 1.0;

  const mediaMeta = new WeakMap();
  const idToMedia = new Map();
  const applyingRate = new WeakSet();
  const externalResetGuard = new WeakMap();
  let mediaSeq = 1;

  const spaceState = {
    active: false,
    longPressed: false,
    prevSpeed: 1.0,
    targetEl: null,
    timer: null
  };

  let hudHost = null;
  let hudPill = null;
  let hudHideTimer = null;
  let hudPersistent = false;

  function getHostname() {
    try {
      return window.location.hostname || '';
    } catch {
      return '';
    }
  }

  function getTargetSpeed() {
    return S.getEffectiveSpeed(settings, getHostname());
  }

  function ensureMediaRegistered(el) {
    if (!el || mediaMeta.has(el)) return;
    const id = `ms_media_${mediaSeq++}`;
    mediaMeta.set(el, { id, lastInteracted: 0 });
    idToMedia.set(id, el);

    const markActive = () => {
      const meta = mediaMeta.get(el);
      if (meta) meta.lastInteracted = Date.now();
    };

    el.addEventListener('play', () => {
      markActive();
      if (!(spaceState.active && spaceState.longPressed)) {
        applySpeedToElement(el, getTargetSpeed());
      }
    }, true);

    el.addEventListener('playing', () => {
      markActive();
      if (!(spaceState.active && spaceState.longPressed)) {
        applySpeedToElement(el, getTargetSpeed());
      }
    }, true);

    el.addEventListener('loadedmetadata', () => {
      if (!(spaceState.active && spaceState.longPressed)) {
        applySpeedToElement(el, getTargetSpeed());
      }
    }, true);

    el.addEventListener('pointerdown', markActive, true);
    el.addEventListener('click', markActive, true);

    el.addEventListener('ratechange', () => {
      if (applyingRate.has(el)) return;
      if (spaceState.active && spaceState.longPressed) return;

      const desired = getTargetSpeed();
      // Re-apply if a site (e.g. YouTube) silently resets rate back to 1.0
      if (Math.abs(desired - 1.0) > 0.01 && Math.abs(el.playbackRate - 1.0) < 0.01) {
        const now = Date.now();
        const guard = externalResetGuard.get(el) || { count: 0, windowStart: now };
        if (now - guard.windowStart > 600) {
          guard.count = 0;
          guard.windowStart = now;
        }
        if (guard.count < 4) {
          guard.count += 1;
          externalResetGuard.set(el, guard);
          queueMicrotask(() => {
            if (!(spaceState.active && spaceState.longPressed)) {
              applySpeedToElement(el, getTargetSpeed());
            }
          });
        }
      }
    }, true);

    if (!(spaceState.active && spaceState.longPressed)) {
      applySpeedToElement(el, getTargetSpeed());
    }
  }

  function applySpeedToElement(el, rate) {
    if (!el) return;
    const clamped = S.clampSpeed(rate, settings.minSpeed, settings.maxSpeed);
    applyingRate.add(el);
    try {
      if (Math.abs(el.playbackRate - clamped) > 0.005) {
        el.playbackRate = clamped;
      }
      if ('preservesPitch' in el) {
        el.preservesPitch = Boolean(settings.preservePitch);
      } else if ('mozPreservesPitch' in el) {
        el.mozPreservesPitch = Boolean(settings.preservePitch);
      } else if ('webkitPreservesPitch' in el) {
        el.webkitPreservesPitch = Boolean(settings.preservePitch);
      }
    } catch {
      // Ignore unready media element state
    } finally {
      queueMicrotask(() => applyingRate.delete(el));
    }
  }

  function walkCollectMedia(rootNode, out) {
    if (!rootNode) return;
    if (rootNode.querySelectorAll) {
      const direct = rootNode.querySelectorAll('video, audio');
      for (const el of direct) {
        ensureMediaRegistered(el);
        out.push(el);
      }
      const allEls = rootNode.querySelectorAll('*');
      for (const el of allEls) {
        if (el.shadowRoot) {
          walkCollectMedia(el.shadowRoot, out);
        }
      }
    }
  }

  function collectMediaElements() {
    const found = [];
    if (document.documentElement) {
      walkCollectMedia(document, found);
    }
    return found;
  }

  function hasPlayableSource(el) {
    if (!el || !el.isConnected) return false;
    if (el.id === 'ms-video-el') {
      return Boolean(el.currentSrc || el.getAttribute('src'));
    }
    return Boolean(el.currentSrc || el.src || el.readyState > 0 || el.querySelector('source'));
  }

  function getActiveMedia() {
    const list = collectMediaElements().filter(hasPlayableSource);
    if (!list.length) return null;

    let bestEl = null;
    let bestScore = -Infinity;

    for (const el of list) {
      let score = 0;
      const meta = mediaMeta.get(el);
      const rect = el.getBoundingClientRect();
      const visible = rect.width > 4 && rect.height > 4 &&
        rect.bottom > 0 && rect.right > 0 &&
        rect.top < window.innerHeight && rect.left < window.innerWidth;

      if (!el.paused && !el.ended) score += 1000;
      if (visible) score += 500;
      if (el.tagName === 'VIDEO') score += 60;
      if (meta && meta.lastInteracted) {
        // Recent interaction boost up to +300
        const ageSec = (Date.now() - meta.lastInteracted) / 1000;
        score += Math.max(0, 300 - ageSec * 2);
      }
      score += Math.min(200, (rect.width * rect.height) / 5000);

      if (score > bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }
    return bestEl;
  }

  function applyGlobalSpeedEverywhere(rate) {
    const list = collectMediaElements();
    for (const el of list) {
      applySpeedToElement(el, rate);
    }
  }

  function persistNewSpeed(nextSpeed) {
    const clamped = S.clampSpeed(nextSpeed, settings.minSpeed, settings.maxSpeed);
    const hostname = getHostname();
    if (settings.rememberPerDomain && hostname) {
      settings.domainSpeeds[hostname] = clamped;
    } else {
      settings.globalSpeed = clamped;
    }
    applyGlobalSpeedEverywhere(clamped);

    try {
      chrome.runtime.sendMessage({
        type: 'SET_SPEED',
        speed: clamped,
        hostname
      });
    } catch {
      // Extension context may be reloading
    }
    return clamped;
  }

  // ---- Shadow DOM HUD Overlay ----
  function getHudPositionCss(pos) {
    switch (pos) {
      case 'top-center':
        return 'top: 22px; left: 50%; transform: translateX(-50%);';
      case 'top-right':
        return 'top: 22px; right: 22px;';
      case 'bottom-center':
        return 'bottom: 72px; left: 50%; transform: translateX(-50%);';
      case 'top-left':
      default:
        return 'top: 22px; left: 22px;';
    }
  }

  function ensureHudMounted() {
    const mountTarget = document.fullscreenElement || document.documentElement || document.body;
    if (!mountTarget) return false;

    if (!hudHost) {
      hudHost = document.createElement('div');
      hudHost.id = 'movispeed-hud-host';
      hudHost.style.cssText = 'position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;';
      const shadow = hudHost.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        .ms-hud {
          position: fixed;
          ${getHudPositionCss(settings.hudPosition)}
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 15px;
          border-radius: 999px;
          background: rgba(13, 15, 22, 0.88);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(124, 92, 255, 0.55);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), 0 0 18px rgba(91, 92, 230, 0.25);
          color: #F9FAFB;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
          font-size: 14px;
          font-weight: 600;
          letter-spacing: 0.02em;
          opacity: 0;
          transition: opacity 0.14s ease, transform 0.14s ease;
          pointer-events: none;
          user-select: none;
        }
        .ms-hud.visible {
          opacity: 1;
        }
        .ms-hud.boost {
          background: linear-gradient(135deg, rgba(91, 92, 230, 0.94), rgba(124, 92, 255, 0.94));
          border-color: rgba(255, 255, 255, 0.35);
          box-shadow: 0 12px 32px rgba(91, 92, 230, 0.45);
        }
        .ms-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #7C5CFF;
          box-shadow: 0 0 8px #7C5CFF;
        }
        .ms-hud.boost .ms-dot {
          background: #FFFFFF;
          box-shadow: 0 0 8px #FFFFFF;
        }
      `;
      hudPill = document.createElement('div');
      hudPill.className = 'ms-hud';
      hudPill.innerHTML = '<span class="ms-dot"></span><span class="ms-text"></span>';
      shadow.appendChild(style);
      shadow.appendChild(hudPill);
    } else {
      const styleEl = hudHost.shadowRoot.querySelector('style');
      if (styleEl && !styleEl.dataset.posApplied) {
        // Position updates handled via updateHudPosition()
      }
    }

    if (hudHost.parentNode !== mountTarget) {
      mountTarget.appendChild(hudHost);
    }
    return true;
  }

  function updateHudPosition() {
    if (!hudHost || !hudHost.shadowRoot) return;
    const style = hudHost.shadowRoot.querySelector('style');
    if (style) {
      style.textContent = style.textContent.replace(
        /\.ms-hud\s*\{[^}]*?(top|bottom):[^;]+;\s*(left|right):[^;]+;(?:\s*transform:[^;]+;)?/m,
        `.ms-hud {\n          position: fixed;\n          ${getHudPositionCss(settings.hudPosition)}`
      );
    }
  }

  function showHud(text, { persistent = false, boost = false } = {}) {
    if (!settings.showHud && !boost) return;
    if (!ensureHudMounted()) return;
    updateHudPosition();

    clearTimeout(hudHideTimer);
    hudPersistent = persistent;

    const textNode = hudPill.querySelector('.ms-text');
    if (textNode) textNode.textContent = text;
    hudPill.classList.toggle('boost', boost);
    hudPill.classList.add('visible');

    if (!persistent) {
      hudHideTimer = setTimeout(() => {
        if (!hudPersistent && hudPill) {
          hudPill.classList.remove('visible', 'boost');
        }
      }, Math.max(300, Number(settings.hudDurationMs) || 900));
    }
  }

  function hideHud() {
    hudPersistent = false;
    clearTimeout(hudHideTimer);
    if (hudPill) {
      hudPill.classList.remove('visible', 'boost');
    }
  }

  document.addEventListener('fullscreenchange', () => {
    if (hudHost && hudPill && hudPill.classList.contains('visible')) {
      ensureHudMounted();
    }
  }, true);

  // ---- Shortcut Action Executor ----
  function executeAction(actionId, rawValue, media) {
    const currentSpeed = getTargetSpeed();

    switch (actionId) {
      case 'speedUp': {
        const step = Number(rawValue) || settings.speedStep || 0.25;
        const next = persistNewSpeed(currentSpeed + step);
        showHud(`${S.formatSpeed(next)}`);
        break;
      }
      case 'speedDown': {
        const step = Number(rawValue) || settings.speedStep || 0.25;
        const next = persistNewSpeed(currentSpeed - step);
        showHud(`${S.formatSpeed(next)}`);
        break;
      }
      case 'resetSpeed': {
        let next;
        if (Math.abs(currentSpeed - 1.0) > 0.01) {
          lastNonOneSpeed = currentSpeed;
          next = persistNewSpeed(1.0);
        } else {
          next = persistNewSpeed(lastNonOneSpeed || 1.5);
        }
        showHud(`${S.formatSpeed(next)}`);
        break;
      }
      case 'setSpeed': {
        const target = Number(rawValue) || 1.0;
        const next = persistNewSpeed(target);
        showHud(`${S.formatSpeed(next)}`);
        break;
      }
      case 'toggleSpeed': {
        const target = S.clampSpeed(Number(rawValue) || 2.0, settings.minSpeed, settings.maxSpeed);
        let next;
        if (Math.abs(currentSpeed - target) < 0.01) {
          next = persistNewSpeed(lastToggleOriginSpeed || 1.0);
        } else {
          lastToggleOriginSpeed = currentSpeed;
          next = persistNewSpeed(target);
        }
        showHud(`${S.formatSpeed(next)}`);
        break;
      }
      case 'cycleSpeed': {
        const presets = [1.0, 1.25, 1.5, 2.0];
        const idx = presets.findIndex((p) => Math.abs(p - currentSpeed) < 0.02);
        const nextPreset = presets[(idx + 1) % presets.length];
        const next = persistNewSpeed(nextPreset);
        showHud(`${S.formatSpeed(next)}`);
        break;
      }
      case 'togglePlay': {
        if (media.paused) {
          media.play().catch(() => {});
          showHud('▶ Play');
        } else {
          media.pause();
          showHud('⏸ Pause');
        }
        break;
      }
      case 'seekForward': {
        const sec = Number(rawValue) || settings.skipSeconds || 10;
        if (typeof window.__moviSpeedSeekBy === 'function') {
          window.__moviSpeedSeekBy(sec);
        } else {
          const dur = Number.isFinite(media.duration) ? media.duration : Infinity;
          media.currentTime = Math.min(dur, (media.currentTime || 0) + sec);
        }
        showHud(`+${sec}s ⏩`);
        break;
      }
      case 'seekBackward': {
        const sec = Number(rawValue) || settings.skipSeconds || 10;
        if (typeof window.__moviSpeedSeekBy === 'function') {
          window.__moviSpeedSeekBy(-sec);
        } else {
          media.currentTime = Math.max(0, (media.currentTime || 0) - sec);
        }
        showHud(`-${sec}s ⏪`);
        break;
      }
      case 'frameForward': {
        const frames = Number(rawValue) || 1;
        if (!media.paused) media.pause();
        const dur = Number.isFinite(media.duration) ? media.duration : Infinity;
        media.currentTime = Math.min(dur, (media.currentTime || 0) + frames * (1 / 30));
        showHud(`+${frames}f ⏭`);
        break;
      }
      case 'frameBackward': {
        const frames = Number(rawValue) || 1;
        if (!media.paused) media.pause();
        media.currentTime = Math.max(0, (media.currentTime || 0) - frames * (1 / 30));
        showHud(`-${frames}f ⏮`);
        break;
      }
      case 'volumeUp': {
        const delta = (Number(rawValue) || 10) / 100;
        media.muted = false;
        media.volume = Math.min(1, Math.round((media.volume + delta) * 100) / 100);
        showHud(`🔊 ${Math.round(media.volume * 100)}%`);
        break;
      }
      case 'volumeDown': {
        const delta = (Number(rawValue) || 10) / 100;
        media.volume = Math.max(0, Math.round((media.volume - delta) * 100) / 100);
        showHud(media.volume === 0 ? '🔇 0%' : `🔉 ${Math.round(media.volume * 100)}%`);
        break;
      }
      case 'toggleMute': {
        media.muted = !media.muted;
        showHud(media.muted ? '🔇 Muted' : `🔊 ${Math.round(media.volume * 100)}%`);
        break;
      }
      case 'togglePip': {
        if (media.tagName !== 'VIDEO') break;
        if (document.pictureInPictureElement) {
          document.exitPictureInPicture().catch(() => {});
          showHud('⧉ Exit PiP');
        } else if (document.pictureInPictureEnabled && media.requestPictureInPicture) {
          media.requestPictureInPicture().catch(() => {});
          showHud('⧉ PiP');
        }
        break;
      }
      case 'toggleFullscreen': {
        if (typeof window.__moviSpeedToggleFullscreen === 'function') {
          window.__moviSpeedToggleFullscreen();
        } else if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else if (media.requestFullscreen) {
          media.requestFullscreen().catch(() => {});
        }
        break;
      }
      case 'togglePitch': {
        settings.preservePitch = !settings.preservePitch;
        applyGlobalSpeedEverywhere(currentSpeed);
        S.saveSettings({ preservePitch: settings.preservePitch });
        showHud(settings.preservePitch ? '🎵 Pitch Locked' : '🎵 Pitch Free');
        break;
      }
      default:
        break;
    }
  }

  // ---- Smart Spacebar & Capture-Phase Key Listeners ----
  function cancelSpaceHold(revert) {
    clearTimeout(spaceState.timer);
    if (spaceState.active && spaceState.longPressed && revert && spaceState.targetEl) {
      applySpeedToElement(spaceState.targetEl, spaceState.prevSpeed);
      hideHud();
    }
    spaceState.active = false;
    spaceState.longPressed = false;
    spaceState.targetEl = null;
    spaceState.timer = null;
  }

  function handleKeyDown(e) {
    if (S.isEditableTarget(e)) return;

    const hasModifiers = e.ctrlKey || e.altKey || e.shiftKey || e.metaKey;

    // 1. Smart Spacebar Gesture (unmodified Space when enabled and media exists)
    if (e.code === 'Space' && !hasModifiers && settings.spacebarEnabled) {
      const activeEl = getActiveMedia();
      if (!activeEl) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (e.repeat || spaceState.active) return;

      const threshold = Math.max(120, Math.min(1000, Number(settings.spacebarThresholdMs) || 250));
      const fastSpeed = S.clampSpeed(settings.spacebarFastSpeed || 2.0, settings.minSpeed, settings.maxSpeed);

      spaceState.active = true;
      spaceState.longPressed = false;
      spaceState.targetEl = activeEl;
      spaceState.prevSpeed = activeEl.playbackRate;

      spaceState.timer = setTimeout(() => {
        if (!spaceState.active || !spaceState.targetEl) return;
        spaceState.longPressed = true;
        spaceState.prevSpeed = spaceState.targetEl.playbackRate;
        applySpeedToElement(spaceState.targetEl, fastSpeed);
        showHud(`${S.formatSpeed(fastSpeed, true)} ⏩`, { persistent: true, boost: true });
      }, threshold);

      return;
    }

    // 2. Custom Page Shortcuts
    if (!Array.isArray(settings.shortcuts) || !settings.shortcuts.length) return;
    if (S.isModifierOnlyEvent(e)) return;

    const matched = settings.shortcuts.find((sc) => sc.enabled && S.matchesKeyEvent(sc.key, e));
    if (!matched) return;

    const media = getActiveMedia();
    if (!media) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (!e.repeat || ['speedUp', 'speedDown', 'seekForward', 'seekBackward', 'volumeUp', 'volumeDown', 'frameForward', 'frameBackward'].includes(matched.action)) {
      executeAction(matched.action, matched.value, media);
    }
  }

  function handleKeyUp(e) {
    if (e.code !== 'Space') return;
    if (!spaceState.active) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    clearTimeout(spaceState.timer);
    const target = spaceState.targetEl;
    const wasLong = spaceState.longPressed;
    const prev = spaceState.prevSpeed;

    spaceState.active = false;
    spaceState.longPressed = false;
    spaceState.targetEl = null;
    spaceState.timer = null;

    if (!target) {
      hideHud();
      return;
    }

    if (wasLong) {
      applySpeedToElement(target, prev);
      hideHud();
      showHud(`${S.formatSpeed(prev, true)}`, { persistent: false });
    } else {
      if (target.paused) {
        target.play().catch(() => {});
        showHud('▶ Play');
      } else {
        target.pause();
        showHud('⏸ Pause');
      }
    }
  }

  window.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('keyup', handleKeyUp, true);
  window.addEventListener('blur', () => cancelSpaceHold(true), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelSpaceHold(true);
  }, true);

  // ---- DOM & Shadow DOM Mutation Observer ----
  const observer = new MutationObserver((mutations) => {
    let shouldScan = false;
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) {
            if (node.tagName === 'VIDEO' || node.tagName === 'AUDIO') {
              ensureMediaRegistered(node);
            } else {
              shouldScan = true;
            }
          }
        }
      }
    }
    if (shouldScan) {
      collectMediaElements();
    }
  });

  function startObserver() {
    observer.observe(document.documentElement || document, {
      childList: true,
      subtree: true
    });
    collectMediaElements();
  }

  if (document.documentElement) {
    startObserver();
  } else {
    document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  }

  // ---- Storage Sync ----
  async function syncSettings() {
    try {
      settings = await S.loadSettings();
      if (!(spaceState.active && spaceState.longPressed)) {
        applyGlobalSpeedEverywhere(getTargetSpeed());
      }
      updateHudPosition();
    } catch {
      // Ignore if context invalidated
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[S.STORAGE_KEY]) {
      settings = S.mergeSettings(changes[S.STORAGE_KEY].newValue);
      if (!(spaceState.active && spaceState.longPressed)) {
        applyGlobalSpeedEverywhere(getTargetSpeed());
      }
      updateHudPosition();
    }
  });

  syncSettings();

  // ---- Popup Cross-Frame Media API ----
  window.__movispeedGetMediaList = function () {
    const list = collectMediaElements().filter(hasPlayableSource);
    return list.map((el) => {
      const meta = mediaMeta.get(el);
      const rect = el.getBoundingClientRect();
      const src = el.currentSrc || el.src || '';
      let title = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      if (!title && src && !src.startsWith('blob:')) {
        try {
          const u = new URL(src, window.location.href);
          title = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '') || u.hostname;
        } catch {
          title = '';
        }
      }
      if (!title) {
        title = document.title || `${el.tagName.toLowerCase()} stream`;
      }
      return {
        id: meta ? meta.id : '',
        tag: el.tagName.toLowerCase(),
        title: title.slice(0, 80),
        src: src && !src.startsWith('blob:') ? src : '',
        paused: el.paused,
        muted: el.muted,
        volume: el.volume,
        currentTime: Number.isFinite(el.currentTime) ? el.currentTime : 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        playbackRate: el.playbackRate,
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    });
  };

  window.__movispeedControlMedia = function (mediaId, command, value) {
    const el = idToMedia.get(mediaId) || getActiveMedia();
    if (!el || !el.isConnected) return { ok: false };

    switch (command) {
      case 'togglePlay':
        if (el.paused) el.play().catch(() => {});
        else el.pause();
        break;
      case 'toggleMute':
        el.muted = !el.muted;
        break;
      case 'setRate':
        applySpeedToElement(el, Number(value) || 1.0);
        break;
      case 'seek':
        el.currentTime = Math.max(0, Number(value) || 0);
        break;
      default:
        break;
    }
    return { ok: true, paused: el.paused, muted: el.muted, playbackRate: el.playbackRate };
  };
})();
