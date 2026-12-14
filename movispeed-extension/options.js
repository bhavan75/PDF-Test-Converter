/**
 * MoviSpeed Player — Options & Global Speed Custom Shortcuts Manager
 */
(function initMoviSpeedOptions() {
  'use strict';

  const S = globalThis.MoviSpeedShared;
  if (!S) return;

  const saveToast = document.getElementById('saveToast');
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFileInput = document.getElementById('importFileInput');
  const openDashboardBtn = document.getElementById('openDashboardBtn');

  const spacebarEnabled = document.getElementById('spacebarEnabled');
  const spacebarFastSpeed = document.getElementById('spacebarFastSpeed');
  const spacebarThresholdMs = document.getElementById('spacebarThresholdMs');

  const globalSpeedInput = document.getElementById('globalSpeedInput');
  const speedStepInput = document.getElementById('speedStepInput');
  const skipSecondsInput = document.getElementById('skipSecondsInput');
  const preservePitch = document.getElementById('preservePitch');
  const rememberPerDomain = document.getElementById('rememberPerDomain');
  const resumePlayback = document.getElementById('resumePlayback');
  const clearResumeHistoryBtn = document.getElementById('clearResumeHistoryBtn');
  const domainRulesSection = document.getElementById('domainRulesSection');
  const domainList = document.getElementById('domainList');
  const clearDomainsBtn = document.getElementById('clearDomainsBtn');

  const showHud = document.getElementById('showHud');
  const hudPosition = document.getElementById('hudPosition');
  const hudDurationMs = document.getElementById('hudDurationMs');

  const resetShortcutsBtn = document.getElementById('resetShortcutsBtn');
  const addShortcutBtn = document.getElementById('addShortcutBtn');
  const shortcutsTbody = document.getElementById('shortcutsTbody');

  let settings = S.getDefaultSettings();
  let recordingShortcutId = null;
  let toastTimer = null;

  function flashSavedToast() {
    saveToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      saveToast.classList.add('hidden');
    }, 1400);
  }

  async function persistSettings(patch) {
    settings = await S.saveSettings(patch);
    flashSavedToast();
  }

  function renderFormFields() {
    spacebarEnabled.checked = Boolean(settings.spacebarEnabled);
    spacebarFastSpeed.value = String(settings.spacebarFastSpeed);
    spacebarThresholdMs.value = String(settings.spacebarThresholdMs);

    globalSpeedInput.value = String(settings.globalSpeed);
    speedStepInput.value = String(settings.speedStep);
    skipSecondsInput.value = String(settings.skipSeconds);
    preservePitch.checked = Boolean(settings.preservePitch);
    rememberPerDomain.checked = Boolean(settings.rememberPerDomain);
    resumePlayback.checked = settings.resumePlayback !== false;

    showHud.checked = Boolean(settings.showHud);
    hudPosition.value = settings.hudPosition || 'top-left';
    hudDurationMs.value = String(settings.hudDurationMs);

    renderDomainRules();
  }

  function renderDomainRules() {
    const entries = Object.entries(settings.domainSpeeds || {});
    domainRulesSection.classList.toggle('hidden', !settings.rememberPerDomain);
    domainList.innerHTML = '';

    if (!entries.length) {
      domainList.innerHTML = '<div class="domain-item"><span>No per-site overrides recorded yet.</span></div>';
      return;
    }

    for (const [host, spd] of entries) {
      const row = document.createElement('div');
      row.className = 'domain-item';
      row.innerHTML = `
        <span>${escapeHtml(host)} — <strong>${S.formatSpeed(spd)}</strong></span>
        <button type="button" class="mini-danger-btn" data-host="${escapeHtml(host)}">Remove</button>
      `;
      row.querySelector('button').addEventListener('click', async () => {
        const nextDomains = { ...settings.domainSpeeds };
        delete nextDomains[host];
        await persistSettings({ domainSpeeds: nextDomains });
        renderDomainRules();
      });
      domainList.appendChild(row);
    }
  }

  function buildActionSelect(selectedActionId) {
    const select = document.createElement('select');
    select.className = 'sc-action-select';

    const categories = new Map();
    for (const act of S.ACTION_CATALOG) {
      if (!categories.has(act.category)) categories.set(act.category, []);
      categories.get(act.category).push(act);
    }

    for (const [catName, actions] of categories.entries()) {
      const group = document.createElement('optgroup');
      group.label = catName;
      for (const act of actions) {
        const opt = document.createElement('option');
        opt.value = act.id;
        opt.textContent = act.name;
        if (act.id === selectedActionId) opt.selected = true;
        group.appendChild(opt);
      }
      select.appendChild(group);
    }
    return select;
  }

  function renderShortcutsTable() {
    shortcutsTbody.innerHTML = '';
    const list = Array.isArray(settings.shortcuts) ? settings.shortcuts : [];

    for (const sc of list) {
      const tr = document.createElement('tr');
      if (!sc.enabled) tr.classList.add('disabled-row');

      // Enable Checkbox
      const tdCheck = document.createElement('td');
      tdCheck.className = 'col-on';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'sc-check';
      cb.checked = Boolean(sc.enabled);
      cb.title = 'Enable / Disable shortcut';
      cb.addEventListener('change', async () => {
        sc.enabled = cb.checked;
        tr.classList.toggle('disabled-row', !sc.enabled);
        await persistSettings({ shortcuts: list });
      });
      tdCheck.appendChild(cb);

      // Action Dropdown
      const tdAction = document.createElement('td');
      const actionSelect = buildActionSelect(sc.action);
      actionSelect.addEventListener('change', async () => {
        sc.action = actionSelect.value;
        const meta = S.ACTION_MAP[sc.action];
        sc.value = meta && meta.hasValue ? meta.defaultValue : null;
        await persistSettings({ shortcuts: list });
        renderShortcutsTable();
      });
      tdAction.appendChild(actionSelect);

      // Value Input
      const tdVal = document.createElement('td');
      const actionMeta = S.ACTION_MAP[sc.action];
      if (actionMeta && actionMeta.hasValue) {
        const wrap = document.createElement('div');
        wrap.className = 'sc-val-wrap';
        const valInput = document.createElement('input');
        valInput.type = 'number';
        valInput.className = 'sc-val-input';
        valInput.min = String(actionMeta.min ?? 0);
        valInput.max = String(actionMeta.max ?? 999);
        valInput.step = String(actionMeta.step ?? 0.1);
        valInput.value = String(sc.value ?? actionMeta.defaultValue);
        valInput.title = actionMeta.valueLabel || 'Value';
        valInput.addEventListener('change', async () => {
          sc.value = Number(valInput.value) || actionMeta.defaultValue;
          await persistSettings({ shortcuts: list });
        });
        const unitSpan = document.createElement('span');
        unitSpan.className = 'sc-val-unit';
        unitSpan.textContent = actionMeta.unit || '';
        wrap.appendChild(valInput);
        wrap.appendChild(unitSpan);
        tdVal.appendChild(wrap);
      } else {
        const na = document.createElement('span');
        na.className = 'sc-val-na';
        na.textContent = '—';
        tdVal.appendChild(na);
      }

      // Key Recorder Button
      const tdKey = document.createElement('td');
      const keyBtn = document.createElement('button');
      keyBtn.type = 'button';
      const isRecording = recordingShortcutId === sc.id;
      keyBtn.className = `key-record-btn${isRecording ? ' recording' : ''}`;
      keyBtn.textContent = isRecording ? 'Press key combo...' : S.formatKeyCombo(sc.key);
      keyBtn.title = 'Click to record a new key or combo';
      keyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        recordingShortcutId = recordingShortcutId === sc.id ? null : sc.id;
        renderShortcutsTable();
      });
      tdKey.appendChild(keyBtn);

      // Delete Button
      const tdDel = document.createElement('td');
      tdDel.className = 'col-del';
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'delete-row-btn';
      delBtn.title = 'Delete Shortcut';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', async () => {
        const filtered = list.filter((item) => item.id !== sc.id);
        if (recordingShortcutId === sc.id) recordingShortcutId = null;
        await persistSettings({ shortcuts: filtered });
        renderShortcutsTable();
      });
      tdDel.appendChild(delBtn);

      tr.appendChild(tdCheck);
      tr.appendChild(tdAction);
      tr.appendChild(tdVal);
      tr.appendChild(tdKey);
      tr.appendChild(tdDel);
      shortcutsTbody.appendChild(tr);
    }
  }

  // Global Key Recorder Listener
  window.addEventListener('keydown', async (e) => {
    if (!recordingShortcutId) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.code === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
      recordingShortcutId = null;
      renderShortcutsTable();
      return;
    }

    if (S.isModifierOnlyEvent(e)) return;

    const target = settings.shortcuts.find((s) => s.id === recordingShortcutId);
    if (target) {
      target.key = S.eventToKeyCombo(e);
      recordingShortcutId = null;
      await persistSettings({ shortcuts: settings.shortcuts });
      renderShortcutsTable();
    }
  }, true);

  document.addEventListener('click', () => {
    if (recordingShortcutId) {
      recordingShortcutId = null;
      renderShortcutsTable();
    }
  });

  // Form Event Listeners
  spacebarEnabled.addEventListener('change', () => persistSettings({ spacebarEnabled: spacebarEnabled.checked }));
  spacebarFastSpeed.addEventListener('change', () => {
    const val = S.clampSpeed(spacebarFastSpeed.value, 1.1, 16.0);
    spacebarFastSpeed.value = String(val);
    persistSettings({ spacebarFastSpeed: val });
  });
  spacebarThresholdMs.addEventListener('change', () => {
    const val = Math.min(1000, Math.max(120, Math.round(Number(spacebarThresholdMs.value) || 250)));
    spacebarThresholdMs.value = String(val);
    persistSettings({ spacebarThresholdMs: val });
  });

  globalSpeedInput.addEventListener('change', () => {
    const val = S.clampSpeed(globalSpeedInput.value, settings.minSpeed, settings.maxSpeed);
    globalSpeedInput.value = String(val);
    persistSettings({ globalSpeed: val });
  });

  speedStepInput.addEventListener('change', () => {
    const val = Math.min(2.0, Math.max(0.05, Number(speedStepInput.value) || 0.25));
    speedStepInput.value = String(val);
    persistSettings({ speedStep: val });
  });

  skipSecondsInput.addEventListener('change', () => {
    const val = Math.min(300, Math.max(1, Math.round(Number(skipSecondsInput.value) || 10)));
    skipSecondsInput.value = String(val);
    persistSettings({ skipSeconds: val });
  });

  preservePitch.addEventListener('change', () => persistSettings({ preservePitch: preservePitch.checked }));

  rememberPerDomain.addEventListener('change', async () => {
    await persistSettings({ rememberPerDomain: rememberPerDomain.checked });
    renderDomainRules();
  });

  resumePlayback.addEventListener('change', () => {
    persistSettings({ resumePlayback: resumePlayback.checked });
  });

  clearResumeHistoryBtn.addEventListener('click', async () => {
    await S.clearAllResumePositions();
    flashSavedToast();
  });

  clearDomainsBtn.addEventListener('click', async () => {
    await persistSettings({ domainSpeeds: {} });
    renderDomainRules();
  });

  showHud.addEventListener('change', () => persistSettings({ showHud: showHud.checked }));
  hudPosition.addEventListener('change', () => persistSettings({ hudPosition: hudPosition.value }));
  hudDurationMs.addEventListener('change', () => {
    const val = Math.min(4000, Math.max(300, Math.round(Number(hudDurationMs.value) || 900)));
    hudDurationMs.value = String(val);
    persistSettings({ hudDurationMs: val });
  });

  addShortcutBtn.addEventListener('click', async () => {
    const newId = S.generateId('sc');
    const next = [
      ...settings.shortcuts,
      {
        id: newId,
        enabled: true,
        key: { code: '', key: '', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        action: 'speedUp',
        value: 0.25
      }
    ];
    recordingShortcutId = newId;
    await persistSettings({ shortcuts: next });
    renderShortcutsTable();
  });

  resetShortcutsBtn.addEventListener('click', async () => {
    recordingShortcutId = null;
    await persistSettings({ shortcuts: S.createDefaultShortcuts() });
    renderShortcutsTable();
  });

  // Export / Import JSON
  exportBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'movispeed-config.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  importBtn.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', async () => {
    const file = importFileInput.files && importFileInput.files[0];
    importFileInput.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      settings = await S.saveSettings(parsed);
      renderFormFields();
      renderShortcutsTable();
      flashSavedToast();
    } catch {
      alert('Invalid MoviSpeed JSON configuration file.');
    }
  });

  openDashboardBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'OPEN_DASHBOARD' });
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[S.STORAGE_KEY]) {
      settings = S.mergeSettings(changes[S.STORAGE_KEY].newValue);
      renderFormFields();
      if (!recordingShortcutId) {
        renderShortcutsTable();
      }
    }
  });

  (async function bootstrap() {
    settings = await S.loadSettings();
    renderFormFields();
    renderShortcutsTable();
  })();
})();
