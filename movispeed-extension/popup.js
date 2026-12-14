/**
 * MoviSpeed Player — Quick Control Popup
 */
(function initMoviSpeedPopup() {
  'use strict';

  const S = globalThis.MoviSpeedShared;
  if (!S) return;

  const domainChip = document.getElementById('domainChip');
  const openOptionsIconBtn = document.getElementById('openOptionsIconBtn');
  const speedReadout = document.getElementById('speedReadout');
  const speedDecBtn = document.getElementById('speedDecBtn');
  const speedResetBtn = document.getElementById('speedResetBtn');
  const speedIncBtn = document.getElementById('speedIncBtn');
  const speedSlider = document.getElementById('speedSlider');
  const presetRow = document.getElementById('presetRow');
  const fastSpeedLabel = document.getElementById('fastSpeedLabel');
  const spacebarToggle = document.getElementById('spacebarToggle');
  const refreshMediaBtn = document.getElementById('refreshMediaBtn');
  const mediaListEl = document.getElementById('mediaList');
  const openDashboardBtn = document.getElementById('openDashboardBtn');
  const openShortcutsBtn = document.getElementById('openShortcutsBtn');

  let settings = S.getDefaultSettings();
  let activeTabId = null;
  let activeHostname = '';

  function renderSpeedUI(speed) {
    speedReadout.textContent = `${Number(speed).toFixed(2)}x`;
    speedSlider.value = String(Math.min(4, Math.max(0.25, speed)));
    presetRow.querySelectorAll('button[data-speed]').forEach((btn) => {
      const val = Number(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(val - speed) < 0.01);
    });
  }

  function renderSettingsUI() {
    const effective = S.getEffectiveSpeed(settings, activeHostname);
    renderSpeedUI(effective);
    fastSpeedLabel.textContent = S.formatSpeed(settings.spacebarFastSpeed || 2.0);
    spacebarToggle.checked = Boolean(settings.spacebarEnabled);

    if (settings.rememberPerDomain && activeHostname) {
      domainChip.textContent = activeHostname;
      domainChip.classList.remove('hidden');
    } else {
      domainChip.classList.add('hidden');
    }
  }

  async function setSpeed(newSpeed) {
    const clamped = S.clampSpeed(newSpeed, settings.minSpeed, settings.maxSpeed);
    renderSpeedUI(clamped);
    const resp = await chrome.runtime.sendMessage({
      type: 'SET_SPEED',
      speed: clamped,
      hostname: activeHostname
    });
    if (resp && resp.settings) {
      settings = S.mergeSettings(resp.settings);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function loadActiveTabMedia() {
    if (!activeTabId) {
      mediaListEl.innerHTML = '<div class="media-empty">No active tab detected.</div>';
      return;
    }
    mediaListEl.innerHTML = '<div class="media-empty">Scanning active tab...</div>';

    const resp = await chrome.runtime.sendMessage({
      type: 'GET_TAB_MEDIA',
      tabId: activeTabId
    });

    const items = resp && Array.isArray(resp.media) ? resp.media : [];
    if (!items.length) {
      mediaListEl.innerHTML = '<div class="media-empty">No video or audio streams found on this page.</div>';
      return;
    }

    mediaListEl.innerHTML = '';
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'media-item';

      const timeStr = item.duration > 0
        ? `${S.formatTime(item.currentTime)} / ${S.formatTime(item.duration)}`
        : S.formatTime(item.currentTime);
      const rateStr = S.formatSpeed(item.playbackRate || 1.0);

      row.innerHTML = `
        <div class="media-info">
          <div class="media-name" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
          <div class="media-sub">${escapeHtml(item.tag.toUpperCase())} • ${timeStr} • ${rateStr}</div>
        </div>
        <div class="media-actions">
          <button type="button" class="mini-btn" data-cmd="togglePlay" title="Play / Pause">${item.paused ? '▶' : '⏸'}</button>
          <button type="button" class="mini-btn" data-cmd="toggleMute" title="Mute / Unmute">${item.muted ? '🔇' : '🔊'}</button>
          ${item.src ? '<button type="button" class="mini-btn" data-cmd="launch" title="Play in MoviSpeed Player">↗</button>' : ''}
        </div>
      `;

      row.querySelectorAll('button[data-cmd]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const cmd = btn.dataset.cmd;
          if (cmd === 'launch' && item.src) {
            await chrome.runtime.sendMessage({
              type: 'OPEN_DASHBOARD',
              url: item.src,
              autoplay: true
            });
            window.close();
            return;
          }
          await chrome.runtime.sendMessage({
            type: 'CONTROL_TAB_MEDIA',
            tabId: activeTabId,
            frameId: item.frameId,
            mediaId: item.id,
            command: cmd
          });
          setTimeout(loadActiveTabMedia, 120);
        });
      });

      mediaListEl.appendChild(row);
    }
  }

  // Event Listeners
  speedDecBtn.addEventListener('click', () => {
    const cur = S.getEffectiveSpeed(settings, activeHostname);
    setSpeed(cur - (settings.speedStep || 0.25));
  });

  speedIncBtn.addEventListener('click', () => {
    const cur = S.getEffectiveSpeed(settings, activeHostname);
    setSpeed(cur + (settings.speedStep || 0.25));
  });

  speedResetBtn.addEventListener('click', () => setSpeed(1.0));

  speedSlider.addEventListener('input', () => {
    setSpeed(Number(speedSlider.value));
  });

  presetRow.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-speed]');
    if (!btn) return;
    setSpeed(Number(btn.dataset.speed));
  });

  spacebarToggle.addEventListener('change', async () => {
    settings = await S.saveSettings({ spacebarEnabled: spacebarToggle.checked });
  });

  refreshMediaBtn.addEventListener('click', loadActiveTabMedia);

  openDashboardBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'OPEN_DASHBOARD' });
    window.close();
  });

  function openOptions() {
    chrome.runtime.openOptionsPage();
    window.close();
  }

  openOptionsIconBtn.addEventListener('click', openOptions);
  openShortcutsBtn.addEventListener('click', openOptions);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[S.STORAGE_KEY]) {
      settings = S.mergeSettings(changes[S.STORAGE_KEY].newValue);
      renderSettingsUI();
    }
  });

  (async function bootstrap() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      activeTabId = tab.id;
      try {
        activeHostname = tab.url ? new URL(tab.url).hostname : '';
      } catch {
        activeHostname = '';
      }
    }
    settings = await S.loadSettings();
    renderSettingsUI();
    loadActiveTabMedia();
  })();
})();
