/**
 * MoviSpeed Player — Dashboard & Custom Theatre Player Controller
 * Works seamlessly alongside content.js (smart Spacebar, Global Speed, custom shortcuts).
 */
(function initMoviSpeedPlayerPage() {
  'use strict';

  const S = globalThis.MoviSpeedShared;
  if (!S) return;

  // DOM References
  const htmlEl = document.documentElement;
  const brandHomeBtn = document.getElementById('brandHomeBtn');
  const navPlayerBtn = document.getElementById('navPlayerBtn');
  const navPlaylistBtn = document.getElementById('navPlaylistBtn');
  const navPlaylistCount = document.getElementById('navPlaylistCount');
  const navOptionsBtn = document.getElementById('navOptionsBtn');
  const topSpeedBadge = document.getElementById('topSpeedBadge');
  const topSpeedText = document.getElementById('topSpeedText');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');

  const heroSection = document.getElementById('heroSection');
  const sourceTabs = document.querySelectorAll('.source-tab');
  const panelUrl = document.getElementById('panelUrl');
  const panelFiles = document.getElementById('panelFiles');
  const panelFolder = document.getElementById('panelFolder');

  const urlForm = document.getElementById('urlForm');
  const urlInput = document.getElementById('urlInput');
  const pasteUrlBtn = document.getElementById('pasteUrlBtn');
  const recentUrlsRow = document.getElementById('recentUrlsRow');
  const recentChips = document.getElementById('recentChips');

  const fileDropzone = document.getElementById('fileDropzone');
  const browseFilesBtn = document.getElementById('browseFilesBtn');
  const filePickerInput = document.getElementById('filePickerInput');

  const folderDropzone = document.getElementById('folderDropzone');
  const browseFolderBtn = document.getElementById('browseFolderBtn');
  const folderPickerInput = document.getElementById('folderPickerInput');

  const playerWorkspace = document.getElementById('playerWorkspace');
  const mediaFormatBadge = document.getElementById('mediaFormatBadge');
  const nowPlayingTitle = document.getElementById('nowPlayingTitle');
  const openSourceModalBtn = document.getElementById('openSourceModalBtn');
  const toggleSidebarBtn = document.getElementById('toggleSidebarBtn');

  const videoStage = document.getElementById('videoStage');
  const videoEl = document.getElementById('ms-video-el');
  const audioCoverStage = document.getElementById('audioCoverStage');
  const audioTrackName = document.getElementById('audioTrackName');
  const audioBars = document.getElementById('audioBars');
  const stageError = document.getElementById('stageError');
  const stageErrorMsg = document.getElementById('stageErrorMsg');
  const errorDismissBtn = document.getElementById('errorDismissBtn');
  const resumeBanner = document.getElementById('resumeBanner');
  const resumeBannerText = document.getElementById('resumeBannerText');
  const resumeStartOverBtn = document.getElementById('resumeStartOverBtn');
  const stageCenterPlay = document.getElementById('stageCenterPlay');

  const controlsOverlay = document.getElementById('controlsOverlay');
  const timelineRow = document.getElementById('timelineRow');
  const timelineTooltip = document.getElementById('timelineTooltip');
  const timelineBuffered = document.getElementById('timelineBuffered');
  const timelineProgress = document.getElementById('timelineProgress');
  const timelineThumb = document.getElementById('timelineThumb');

  const prevTrackBtn = document.getElementById('prevTrackBtn');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const iconPlay = document.getElementById('iconPlay');
  const iconPause = document.getElementById('iconPause');
  const nextTrackBtn = document.getElementById('nextTrackBtn');
  const skipBackBtn = document.getElementById('skipBackBtn');
  const skipFwdBtn = document.getElementById('skipFwdBtn');

  const muteBtn = document.getElementById('muteBtn');
  const iconVolOn = document.getElementById('iconVolOn');
  const iconVolOff = document.getElementById('iconVolOff');
  const volumeSlider = document.getElementById('volumeSlider');
  const currentTimeLabel = document.getElementById('currentTimeLabel');
  const durationLabel = document.getElementById('durationLabel');

  const speedMenuBtn = document.getElementById('speedMenuBtn');
  const speedPopover = document.getElementById('speedPopover');
  const speedPopoverVal = document.getElementById('speedPopoverVal');
  const stageSpeedSlider = document.getElementById('stageSpeedSlider');
  const stageSpeedPresets = document.getElementById('stageSpeedPresets');

  const uploadSubBtn = document.getElementById('uploadSubBtn');
  const subtitleInput = document.getElementById('subtitleInput');
  const tracksMenuBtn = document.getElementById('tracksMenuBtn');
  const tracksPopover = document.getElementById('tracksPopover');
  const popoverAddSubBtn = document.getElementById('popoverAddSubBtn');
  const subtitleTrackList = document.getElementById('subtitleTrackList');
  const audioTrackList = document.getElementById('audioTrackList');

  const pipBtn = document.getElementById('pipBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const iconFsEnter = document.getElementById('iconFsEnter');
  const iconFsExit = document.getElementById('iconFsExit');
  const hintFastSpeed = document.getElementById('hintFastSpeed');

  const playlistSidebar = document.getElementById('playlistSidebar');
  const sidebarCount = document.getElementById('sidebarCount');
  const linearModeBtn = document.getElementById('linearModeBtn');
  const shuffleModeBtn = document.getElementById('shuffleModeBtn');
  const addMorePlaylistBtn = document.getElementById('addMorePlaylistBtn');
  const clearPlaylistBtn = document.getElementById('clearPlaylistBtn');
  const playlistSearchInput = document.getElementById('playlistSearchInput');
  const playlistItemsEl = document.getElementById('playlistItems');

  // State
  let settings = S.getDefaultSettings();
  let playlist = [];
  let currentIndex = -1;
  let shuffleMode = false;
  let linearMode = true;
  let loadedSubtitles = [];
  let isScrubbing = false;
  let controlsHideTimer = null;

  let activeMpegtsPlayer = null;
  const tsSessionRegistry = new Map();
  let currentTsMeta = null;
  let tsTimeOffsetSec = 0;
  let tsSeekGeneration = 0;
  let knownMediaDurationSec = 0;
  let scrubPreviewSec = -1;
  let resumeMap = {};
  let currentResumeKey = null;
  let pendingResumeTime = 0;
  let lastResumeSavedAt = 0;
  let resumeBannerTimer = null;

  const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  // ---- Theme & Settings Sync ----
  function applyTheme(theme) {
    const mode = theme === 'light' ? 'light' : 'dark';
    htmlEl.setAttribute('data-theme', mode);
    themeIconSun.classList.toggle('hidden', mode !== 'light');
    themeIconMoon.classList.toggle('hidden', mode === 'light');
  }

  function updateSpeedUI(speed) {
    const formatted = S.formatSpeed(speed);
    topSpeedText.textContent = formatted;
    topSpeedBadge.classList.toggle('boosted', Math.abs(speed - 1.0) > 0.01);
    speedMenuBtn.textContent = formatted;
    speedPopoverVal.textContent = `${Number(speed).toFixed(2)}x`;
    stageSpeedSlider.value = String(Math.min(4, Math.max(0.25, speed)));

    const presetButtons = stageSpeedPresets.querySelectorAll('button[data-speed]');
    presetButtons.forEach((btn) => {
      const val = Number(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(val - speed) < 0.01);
    });
  }

  function renderRecentUrls() {
    const urls = Array.isArray(settings.recentUrls) ? settings.recentUrls : [];
    if (!urls.length) {
      recentUrlsRow.classList.add('hidden');
      return;
    }
    recentUrlsRow.classList.remove('hidden');
    recentChips.innerHTML = '';
    for (const u of urls.slice(0, 4)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'recent-chip';
      btn.title = u;
      btn.textContent = u.replace(/^https?:\/\//, '');
      btn.addEventListener('click', () => {
        urlInput.value = u;
        loadUrlSource(u, true);
      });
      recentChips.appendChild(btn);
    }
  }

  async function initSettings() {
    settings = await S.loadSettings();
    applyTheme(settings.playerTheme);
    const activeSpeed = S.getEffectiveSpeed(settings, window.location.hostname);
    updateSpeedUI(activeSpeed);
    hintFastSpeed.textContent = S.formatSpeed(settings.spacebarFastSpeed || 2.0);
    renderRecentUrls();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[S.STORAGE_KEY]) {
      settings = S.mergeSettings(changes[S.STORAGE_KEY].newValue);
      applyTheme(settings.playerTheme);
      updateSpeedUI(S.getEffectiveSpeed(settings, window.location.hostname));
      hintFastSpeed.textContent = S.formatSpeed(settings.spacebarFastSpeed || 2.0);
      renderRecentUrls();
    }
  });

  function commitGlobalSpeed(newSpeed) {
    const clamped = S.clampSpeed(newSpeed, settings.minSpeed, settings.maxSpeed);
    updateSpeedUI(clamped);
    videoEl.playbackRate = clamped;
    chrome.runtime.sendMessage({
      type: 'SET_SPEED',
      speed: clamped,
      hostname: window.location.hostname
    });
  }

  // ---- View Switching ----
  function showSourceSelector() {
    if (!videoEl.paused) {
      videoEl.pause();
    }
    saveCurrentPlaybackProgress(true);
    heroSection.classList.remove('hidden');
    playerWorkspace.classList.add('hidden');
    navPlayerBtn.classList.add('active');
    navPlaylistBtn.classList.remove('active');
  }

  function showPlayerStage(openSidebar = null) {
    heroSection.classList.add('hidden');
    playerWorkspace.classList.remove('hidden');
    if (openSidebar === true) {
      playerWorkspace.classList.remove('sidebar-collapsed');
    } else if (openSidebar === false) {
      playerWorkspace.classList.add('sidebar-collapsed');
    }
    updateNavActiveState();
  }

  function updateNavActiveState() {
    const stageVisible = !playerWorkspace.classList.contains('hidden');
    const sidebarOpen = stageVisible && !playerWorkspace.classList.contains('sidebar-collapsed');
    navPlayerBtn.classList.toggle('active', !sidebarOpen);
    navPlaylistBtn.classList.toggle('active', sidebarOpen);
  }

  // ---- Source Tabs ----
  const modePanels = { url: panelUrl, files: panelFiles, folder: panelFolder };

  sourceTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.mode;
      sourceTabs.forEach((t) => {
        const active = t.dataset.mode === mode;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      Object.entries(modePanels).forEach(([key, panel]) => {
        panel.classList.toggle('active', key === mode);
      });
    });
  });

  // ---- URL Mode ----
  async function saveRecentUrl(url) {
    const clean = url.trim();
    if (!clean || clean.startsWith('blob:')) return;
    const existing = Array.isArray(settings.recentUrls) ? settings.recentUrls : [];
    const next = [clean, ...existing.filter((x) => x !== clean)].slice(0, 6);
    settings = await S.saveSettings({ recentUrls: next });
    renderRecentUrls();
  }

  function extractTitleFromUrl(urlStr) {
    try {
      const parsed = new URL(urlStr);
      const lastSeg = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
      return lastSeg || parsed.hostname;
    } catch {
      return urlStr;
    }
  }

  function loadUrlSource(rawUrl, autoplay = true) {
    const clean = String(rawUrl || '').trim();
    if (!clean) return;
    const title = extractTitleFromUrl(clean);
    const ext = S.getFileExtension(clean) || 'STREAM';
    const isAudio = S.isAudioFile(clean);
    const isTs = S.isMpegTsFile(clean);

    const item = {
      id: S.generateId('pl'),
      name: title,
      ext: ext.toUpperCase(),
      isAudio,
      isTs,
      src: clean,
      file: null,
      isObjectUrl: false
    };
    playlist.push(item);
    saveRecentUrl(clean);
    renderPlaylist();
    playPlaylistIndex(playlist.length - 1, autoplay);
  }

  urlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadUrlSource(urlInput.value, true);
  });

  pasteUrlBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        urlInput.value = text.trim();
        urlInput.focus();
      }
    } catch {
      urlInput.focus();
    }
  });

  // ---- Files & Folder Loaders ----
  async function enqueueFiles(fileList, sortNaturally = false, showSidebarOnLoad = false) {
    const files = Array.from(fileList || []).filter((f) => S.isSupportedMediaFile(f.name, f.type));
    if (!files.length) return;

    if (sortNaturally) {
      files.sort((a, b) => naturalCollator.compare(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name));
    }

    resumeMap = await S.loadResumePositions();
    const startIdx = playlist.length;

    for (const file of files) {
      const isTs = S.isMpegTsFile(file.name, file.type);
      const objectUrl = isTs ? '' : URL.createObjectURL(file);
      const ext = S.getFileExtension(file.name) || (file.type.split('/')[1] || 'MEDIA');
      playlist.push({
        id: S.generateId('pl'),
        name: file.name,
        ext: ext.toUpperCase(),
        isAudio: S.isAudioFile(file.name, file.type),
        isTs,
        src: objectUrl,
        file,
        isObjectUrl: !isTs
      });
    }

    renderPlaylist();
    playPlaylistIndex(startIdx, true);
    if (showSidebarOnLoad || files.length > 1) {
      showPlayerStage(true);
    }
  }

  browseFilesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    filePickerInput.click();
  });

  fileDropzone.addEventListener('click', () => {
    filePickerInput.click();
  });

  fileDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') filePickerInput.click();
  });

  filePickerInput.addEventListener('change', () => {
    enqueueFiles(filePickerInput.files, false, false);
    filePickerInput.value = '';
  });

  browseFolderBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    folderPickerInput.click();
  });

  folderDropzone.addEventListener('click', () => {
    folderPickerInput.click();
  });

  folderPickerInput.addEventListener('change', () => {
    enqueueFiles(folderPickerInput.files, true, true);
    folderPickerInput.value = '';
  });

  // Drag & Drop (Dropzone + Stage)
  function setupDropTarget(el) {
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.classList.add('drag-over');
    });
    el.addEventListener('dragleave', () => {
      el.classList.remove('drag-over');
    });
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        enqueueFiles(e.dataTransfer.files, false, e.dataTransfer.files.length > 1);
      }
    });
  }

  setupDropTarget(fileDropzone);
  setupDropTarget(videoStage);

  // ---- MPEG-TS (.ts / .m2ts / .mts) Probing & Binary-Search Seeking ----
  function detectTsStrideAndSync(bytes) {
    if (!bytes || bytes.length < 612) return null;
    const strides = [188, 192, 204];
    for (const stride of strides) {
      const limit = Math.min(bytes.length - 3 * stride, 8192);
      for (let i = 0; i < limit; i++) {
        if (bytes[i] === 0x47 && bytes[i + stride] === 0x47 && bytes[i + 2 * stride] === 0x47) {
          const syncOffset = stride === 192 && i >= 4 ? i - 4 : i;
          return { stride, syncOffset, firstPacketOffset: i };
        }
      }
    }
    return null;
  }

  function scanTsBufferForPts(bytes, findLast = false) {
    const sync = detectTsStrideAndSync(bytes);
    if (!sync) return null;

    const { stride, firstPacketOffset } = sync;
    let resultPtsMs = null;
    let fallbackPcrMs = null;

    for (let pos = firstPacketOffset; pos + 188 <= bytes.length; pos += stride) {
      if (bytes[pos] !== 0x47) continue;

      const afc = (bytes[pos + 3] >> 4) & 0x03;

      // Read Adaptation Field PCR as fallback timestamp
      if ((afc === 2 || afc === 3) && pos + 12 <= bytes.length) {
        const afLen = bytes[pos + 4];
        if (afLen >= 7 && (bytes[pos + 5] & 0x10)) {
          const pcrBase =
            (bytes[pos + 6] * 33554432) +
            (bytes[pos + 7] * 131072) +
            (bytes[pos + 8] * 512) +
            (bytes[pos + 9] * 2) +
            ((bytes[pos + 10] >> 7) & 0x01);
          const pcrMs = pcrBase / 90;
          if (!findLast && fallbackPcrMs == null) fallbackPcrMs = pcrMs;
          if (findLast) fallbackPcrMs = pcrMs;
        }
      }

      const pusi = (bytes[pos + 1] & 0x40) !== 0;
      if (!pusi || afc === 2 || afc === 0) continue;

      let payloadOffset = pos + 4;
      if (afc === 3) {
        const afLen = bytes[payloadOffset];
        payloadOffset += 1 + afLen;
      }
      if (payloadOffset + 14 > pos + 188) continue;

      if (bytes[payloadOffset] !== 0 || bytes[payloadOffset + 1] !== 0 || bytes[payloadOffset + 2] !== 1) continue;
      const streamId = bytes[payloadOffset + 3];
      if (!((streamId >= 0xC0 && streamId <= 0xEF) || streamId === 0xBD)) continue;

      const ptsDtsFlags = (bytes[payloadOffset + 7] >> 6) & 0x03;
      if (ptsDtsFlags < 2) continue;

      const p0 = bytes[payloadOffset + 9];
      const p1 = bytes[payloadOffset + 10];
      const p2 = bytes[payloadOffset + 11];
      const p3 = bytes[payloadOffset + 12];
      const p4 = bytes[payloadOffset + 13];
      if ((p0 & 0x01) !== 1 || (p2 & 0x01) !== 1 || (p4 & 0x01) !== 1) continue;

      const ptsTicks =
        (((p0 >> 1) & 0x07) * 1073741824) +
        (p1 * 4194304) +
        (((p2 >> 1) & 0x7f) * 32768) +
        (p3 * 128) +
        ((p4 >> 1) & 0x7f);

      const ptsMs = ptsTicks / 90;
      if (!findLast) return ptsMs;
      resultPtsMs = ptsMs;
    }

    return resultPtsMs != null ? resultPtsMs : fallbackPcrMs;
  }

  async function probeTsMetadata(file) {
    if (!file || file.size < 612) return null;
    try {
      const headSize = Math.min(file.size, 512 * 1024);
      const headBytes = new Uint8Array(await file.slice(0, headSize).arrayBuffer());
      const sync = detectTsStrideAndSync(headBytes);
      const firstPtsMs = scanTsBufferForPts(headBytes, false);
      if (!sync || firstPtsMs == null) return null;

      const tailSize = Math.min(file.size, 1024 * 1024);
      const tailBytes = new Uint8Array(await file.slice(file.size - tailSize, file.size).arrayBuffer());
      const lastPtsMs = scanTsBufferForPts(tailBytes, true);
      if (lastPtsMs == null || lastPtsMs <= firstPtsMs) {
        return { firstPtsMs, lastPtsMs: null, durationMs: 0, stride: sync.stride, file };
      }

      const durMs = Math.round(lastPtsMs - firstPtsMs);
      const validDur = durMs > 500 && durMs < 48 * 3600 * 1000 ? durMs : 0;
      return { firstPtsMs, lastPtsMs, durationMs: validDur, stride: sync.stride, file };
    } catch {
      return null;
    }
  }

  async function alignAndMeasureTsOffset(file, approxByte, tsMeta) {
    const startRead = Math.max(0, Math.min(file.size - 1024, Math.floor(approxByte)));
    const probeLen = Math.min(file.size - startRead, 256 * 1024);
    const bytes = new Uint8Array(await file.slice(startRead, startRead + probeLen).arrayBuffer());
    const sync = detectTsStrideAndSync(bytes);
    const byteOffset = sync ? startRead + sync.syncOffset : startRead;
    const ptsMs = scanTsBufferForPts(bytes, false);

    let actualOffsetSec = 0;
    if (tsMeta && tsMeta.firstPtsMs != null && ptsMs != null && ptsMs >= tsMeta.firstPtsMs) {
      actualOffsetSec = (ptsMs - tsMeta.firstPtsMs) / 1000;
    }
    return { byteOffset, actualOffsetSec };
  }

  async function findTsByteOffsetForTime(tsMeta, targetSec) {
    const file = tsMeta && tsMeta.file;
    if (!file || targetSec < 1) {
      return { byteOffset: 0, actualOffsetSec: 0 };
    }

    const totalSec = tsMeta.durationMs > 0 ? tsMeta.durationMs / 1000 : knownMediaDurationSec;
    if (!tsMeta.firstPtsMs || tsMeta.durationMs <= 0) {
      if (totalSec > 0) {
        const ratio = Math.min(0.99, Math.max(0, targetSec / totalSec));
        const res = await alignAndMeasureTsOffset(file, ratio * file.size, tsMeta);
        return {
          byteOffset: res.byteOffset,
          actualOffsetSec: res.actualOffsetSec > 0 ? res.actualOffsetSec : targetSec
        };
      }
      return { byteOffset: 0, actualOffsetSec: 0 };
    }

    // Aim ~1s before targetSec so preceding PAT/PMT and IDR keyframe are captured
    const desiredPtsMs = tsMeta.firstPtsMs + Math.max(0, targetSec - 1.0) * 1000;
    const windowSize = 256 * 1024;
    let low = 0;
    let high = Math.max(0, file.size - windowSize);
    let bestByte = 0;

    for (let iter = 0; iter < 14 && high - low > windowSize; iter++) {
      const mid = Math.floor((low + high) / 2);
      const chunk = new Uint8Array(await file.slice(mid, Math.min(file.size, mid + windowSize)).arrayBuffer());
      const midPtsMs = scanTsBufferForPts(chunk, false);
      if (midPtsMs == null) break;

      if (midPtsMs <= desiredPtsMs) {
        bestByte = mid;
        low = mid + 188;
      } else {
        high = mid - 188;
      }
    }

    const aligned = await alignAndMeasureTsOffset(file, bestByte, tsMeta);
    return aligned;
  }

  function createLocalTsFileLoader() {
    const mpegts = globalThis.mpegts;
    class LocalTsFileLoader extends mpegts.BaseLoader {
      constructor() {
        super('local-ts-file');
        this._aborted = false;
        this._receivedLength = 0;
      }

      static isSupported() {
        return true;
      }

      destroy() {
        this._aborted = true;
        super.destroy();
      }

      isWorking() {
        return !this._aborted && (
          this._status === mpegts.LoaderStatus.kConnecting ||
          this._status === mpegts.LoaderStatus.kBuffering
        );
      }

      abort() {
        this._aborted = true;
        this._status = mpegts.LoaderStatus.kIdle;
      }

      async open(dataSource, range) {
        const session = tsSessionRegistry.get(dataSource.url);
        const file = session && session.file;
        if (!file) {
          this._status = mpegts.LoaderStatus.kError;
          if (this._onError) {
            this._onError(mpegts.LoaderErrors.EXCEPTION, { code: -1, msg: 'Local .ts file handle unavailable' });
          }
          return;
        }

        this._aborted = false;
        this._receivedLength = 0;
        this._status = mpegts.LoaderStatus.kConnecting;

        const baseByte = Math.max(0, session.startByte || 0);
        const relFrom = Math.max(0, Number(range && range.from) || 0);
        const absFrom = Math.min(file.size, baseByte + relFrom);
        const absTo = range && range.to !== -1 && range.to >= relFrom
          ? Math.min(file.size - 1, baseByte + range.to)
          : file.size - 1;

        if (relFrom === 0 && this._onContentLengthKnown) {
          this._onContentLengthKnown(Math.max(0, file.size - baseByte));
        }

        this._status = mpegts.LoaderStatus.kBuffering;
        const CHUNK_SIZE = 1024 * 1024;
        let absOffset = absFrom;

        try {
          while (!this._aborted && absOffset <= absTo) {
            // Keep MSE SourceBuffer comfortably ahead (~90s) without ever exhausting Chrome's ~150MB quota
            if (videoEl.buffered && videoEl.buffered.length > 0) {
              const buffEnd = videoEl.buffered.end(videoEl.buffered.length - 1);
              if (buffEnd - (videoEl.currentTime || 0) > 90) {
                await new Promise((r) => setTimeout(r, 120));
                continue;
              }
            }

            const absEnd = Math.min(absTo + 1, absOffset + CHUNK_SIZE);
            const buffer = await file.slice(absOffset, absEnd).arrayBuffer();
            if (this._aborted) return;

            const relByteStart = absOffset - baseByte;
            this._receivedLength += buffer.byteLength;
            if (this._onDataArrival) {
              this._onDataArrival(buffer, relByteStart, this._receivedLength);
            }
            absOffset = absEnd;

            await new Promise((r) => setTimeout(r, 2));
          }

          if (!this._aborted) {
            this._status = mpegts.LoaderStatus.kComplete;
            if (this._onComplete) {
              this._onComplete(relFrom, (absOffset - baseByte) - 1);
            }
          }
        } catch (err) {
          if (!this._aborted) {
            this._status = mpegts.LoaderStatus.kError;
            if (this._onError) {
              this._onError(mpegts.LoaderErrors.EXCEPTION, { code: -1, msg: err?.message || 'Failed reading .ts file' });
            }
          }
        }
      }
    }
    return LocalTsFileLoader;
  }

  function destroyActiveTsPlayer() {
    if (activeMpegtsPlayer) {
      try {
        activeMpegtsPlayer.pause();
        activeMpegtsPlayer.unload();
        activeMpegtsPlayer.detachMediaElement();
        activeMpegtsPlayer.destroy();
      } catch {
        // Ignore teardown errors
      }
      activeMpegtsPlayer = null;
    }
  }

  function getTrueCurrentTime() {
    const raw = Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0;
    return activeMpegtsPlayer ? tsTimeOffsetSec + raw : raw;
  }

  function getKnownTotalDuration() {
    if (activeMpegtsPlayer) {
      if (knownMediaDurationSec > 0) return knownMediaDurationSec;
      if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
        return tsTimeOffsetSec + videoEl.duration;
      }
      return 0;
    }
    if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
      return videoEl.duration;
    }
    if (knownMediaDurationSec > 0) {
      return knownMediaDurationSec;
    }
    return 0;
  }

  function getEffectiveDuration() {
    const known = getKnownTotalDuration();
    if (known > 0) return known;
    if (videoEl.buffered && videoEl.buffered.length > 0) {
      return tsTimeOffsetSec + videoEl.buffered.end(videoEl.buffered.length - 1);
    }
    return 0;
  }

  // ---- Resume Playback Progress ----
  function hideResumeBanner() {
    clearTimeout(resumeBannerTimer);
    resumeBanner.classList.add('hidden');
  }

  function showResumeBanner(resumedSec) {
    clearTimeout(resumeBannerTimer);
    resumeBannerText.textContent = `Resumed from ${S.formatTime(resumedSec)}`;
    resumeBanner.classList.remove('hidden');
    resumeBannerTimer = setTimeout(() => {
      resumeBanner.classList.add('hidden');
    }, 6500);
  }

  function saveCurrentPlaybackProgress(force = false) {
    if (settings.resumePlayback === false || !currentResumeKey) return Promise.resolve();
    if (pendingResumeTime > 0 || isScrubbing) return Promise.resolve();

    const now = Date.now();
    if (!force && now - lastResumeSavedAt < 1500) return Promise.resolve();

    const cur = getTrueCurrentTime();
    const dur = getKnownTotalDuration();
    if (!Number.isFinite(cur)) return Promise.resolve();

    lastResumeSavedAt = now;
    const info = {
      name: nowPlayingTitle.textContent || '',
      currentTime: cur,
      duration: Number.isFinite(dur) ? dur : 0
    };

    const isCompleted = Number.isFinite(dur) && dur > 5 &&
      (cur >= dur - 1.5 || cur / dur >= 0.98);

    if (cur < 1 || isCompleted) {
      delete resumeMap[currentResumeKey];
    } else {
      resumeMap[currentResumeKey] = {
        name: info.name,
        currentTime: Math.round(cur * 10) / 10,
        duration: Number.isFinite(dur) ? Math.round(dur * 10) / 10 : 0,
        updatedAt: now
      };
    }

    if (force) {
      try {
        chrome.runtime.sendMessage({
          type: 'SAVE_RESUME_POSITION',
          key: currentResumeKey,
          info
        }).catch(() => {});
      } catch {
        // Ignore extension unload errors
      }
    }

    return S.saveResumePosition(currentResumeKey, info, resumeMap).catch(() => {});
  }

  function isRelativeTimeBuffered(relSec) {
    if (relSec < 0 || !videoEl.buffered || !videoEl.buffered.length) return false;
    for (let i = 0; i < videoEl.buffered.length; i++) {
      if (relSec >= videoEl.buffered.start(i) && relSec <= videoEl.buffered.end(i) + 0.5) {
        return true;
      }
    }
    return false;
  }

  function isNativeTimeSeekableNow(targetSec) {
    if (!Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return false;
    if (!videoEl.seekable || !videoEl.seekable.length) return false;
    for (let i = 0; i < videoEl.seekable.length; i++) {
      if (targetSec >= videoEl.seekable.start(i) && targetSec <= videoEl.seekable.end(i) + 0.5) {
        return true;
      }
    }
    return false;
  }

  function tryApplyPendingResume() {
    if (pendingResumeTime <= 0 || activeMpegtsPlayer) return;
    if (videoEl.readyState < 1) return;

    const dur = getKnownTotalDuration();
    if (dur > 5 && pendingResumeTime >= dur - 1.5) {
      pendingResumeTime = 0;
      return;
    }

    if (!isNativeTimeSeekableNow(pendingResumeTime)) return;

    const resumeAt = pendingResumeTime;
    videoEl.currentTime = resumeAt;
    if (Math.abs(videoEl.currentTime - resumeAt) <= 2.5) {
      pendingResumeTime = 0;
      syncTimelineUI();
      showResumeBanner(resumeAt);
    }
  }

  function startLocalTsAt(item, startByte, offsetSec, autoplay = true) {
    destroyActiveTsPlayer();

    tsTimeOffsetSec = Math.max(0, Number(offsetSec) || 0);
    const tsKey = `localts://${item.id}`;
    tsSessionRegistry.set(tsKey, { file: item.file, startByte: Math.max(0, startByte || 0) });

    videoEl.removeAttribute('src');
    videoEl.load();

    const remainingBytes = Math.max(0, item.file.size - Math.max(0, startByte || 0));
    const remainingDurMs = knownMediaDurationSec > 0
      ? Math.max(1000, Math.round((knownMediaDurationSec - tsTimeOffsetSec) * 1000))
      : undefined;

    const tsPlayer = globalThis.mpegts.createPlayer(
      {
        type: 'mpegts',
        isLive: false,
        filesize: remainingBytes,
        duration: remainingDurMs,
        url: tsKey
      },
      {
        enableWorker: false,
        enableStashBuffer: true,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 420,
        autoCleanupMinBackwardDuration: 240,
        customLoader: createLocalTsFileLoader()
      }
    );
    activeMpegtsPlayer = tsPlayer;

    tsPlayer.on(globalThis.mpegts.Events.ERROR, (errType, errDetail, info) => {
      if (activeMpegtsPlayer !== tsPlayer) return;
      const detail = (info && info.msg) || errDetail || errType || 'MPEG-TS playback failed.';
      stageErrorMsg.textContent = `MPEG-TS error: ${detail}. Ensure the .ts stream uses H.264/HEVC video and AAC/MP3 audio.`;
      stageError.classList.remove('hidden');
    });

    const targetSpeed = S.getEffectiveSpeed(settings, window.location.hostname);
    tsPlayer.attachMediaElement(videoEl);
    tsPlayer.load();
    videoEl.playbackRate = targetSpeed;
    videoEl.preservesPitch = Boolean(settings.preservePitch);
    updateSpeedUI(targetSpeed);
    syncTimelineUI();

    if (autoplay) {
      Promise.resolve(tsPlayer.play()).catch(() => {});
    }
  }

  resumeStartOverBtn.addEventListener('click', async () => {
    pendingResumeTime = 0;
    scrubPreviewSec = -1;
    hideResumeBanner();
    if (currentResumeKey) {
      delete resumeMap[currentResumeKey];
      await S.removeResumePosition(currentResumeKey);
      renderPlaylist();
    }
    const item = playlist[currentIndex];
    if (activeMpegtsPlayer && item && item.file) {
      startLocalTsAt(item, 0, 0, true);
    } else {
      videoEl.currentTime = 0;
      syncTimelineUI();
    }
  });

  // ---- Playback Engine ----
  function clearSubtitleTracks() {
    const oldTracks = videoEl.querySelectorAll('track');
    oldTracks.forEach((t) => t.remove());
    for (const sub of loadedSubtitles) {
      if (sub.url) URL.revokeObjectURL(sub.url);
    }
    loadedSubtitles = [];
    renderTrackMenus();
  }

  async function playPlaylistIndex(index, autoplay = true) {
    if (index < 0 || index >= playlist.length) return;

    await saveCurrentPlaybackProgress(true);
    destroyActiveTsPlayer();
    hideResumeBanner();

    currentTsMeta = null;
    tsTimeOffsetSec = 0;
    knownMediaDurationSec = 0;
    scrubPreviewSec = -1;
    tsSeekGeneration++;
    currentIndex = index;
    const item = playlist[index];

    stageError.classList.add('hidden');
    clearSubtitleTracks();

    currentResumeKey = S.getMediaResumeKey(item);
    pendingResumeTime = 0;
    let resumeSec = 0;
    if (settings.resumePlayback !== false && currentResumeKey) {
      const saved = await S.getResumePosition(currentResumeKey);
      if (saved && saved.currentTime >= 1) {
        resumeSec = saved.currentTime;
        if (saved.duration > 0) {
          knownMediaDurationSec = saved.duration;
        }
      }
    }

    mediaFormatBadge.textContent = item.ext || (item.isAudio ? 'AUDIO' : 'VIDEO');
    nowPlayingTitle.textContent = item.name;
    audioTrackName.textContent = item.name;
    audioCoverStage.classList.toggle('hidden', !item.isAudio);

    showPlayerStage(playlist.length > 1 ? true : null);
    renderPlaylist();
    updateTrackNavButtons();

    const targetSpeed = S.getEffectiveSpeed(settings, window.location.hostname);

    if (item.isTs && globalThis.mpegts && globalThis.mpegts.isSupported()) {
      if (item.file) {
        const tsMeta = await probeTsMetadata(item.file);
        currentTsMeta = tsMeta;
        if (tsMeta && tsMeta.durationMs > 0) {
          knownMediaDurationSec = tsMeta.durationMs / 1000;
        }

        let startByte = 0;
        let offsetSec = 0;
        if (resumeSec >= 1 && (knownMediaDurationSec <= 0 || resumeSec < knownMediaDurationSec - 1.5)) {
          const seekRes = await findTsByteOffsetForTime(tsMeta || { file: item.file, durationMs: knownMediaDurationSec * 1000 }, resumeSec);
          startByte = seekRes.byteOffset;
          offsetSec = seekRes.actualOffsetSec;
        }

        startLocalTsAt(item, startByte, offsetSec, autoplay);
        if (resumeSec >= 1 && offsetSec >= 1) {
          showResumeBanner(offsetSec);
        }
      } else {
        videoEl.removeAttribute('src');
        videoEl.load();
        const tsPlayer = globalThis.mpegts.createPlayer(
          { type: 'mpegts', isLive: false, cors: true, url: item.src },
          {
            enableWorker: false,
            enableStashBuffer: true,
            autoCleanupSourceBuffer: true,
            autoCleanupMaxBackwardDuration: 420,
            autoCleanupMinBackwardDuration: 240
          }
        );
        activeMpegtsPlayer = tsPlayer;
        tsPlayer.on(globalThis.mpegts.Events.MEDIA_INFO, (info) => {
          if (activeMpegtsPlayer !== tsPlayer) return;
          if (info && Number.isFinite(info.duration) && info.duration > 0) {
            knownMediaDurationSec = info.duration / 1000;
            syncTimelineUI();
          }
        });
        tsPlayer.on(globalThis.mpegts.Events.ERROR, (errType, errDetail, info) => {
          if (activeMpegtsPlayer !== tsPlayer) return;
          const detail = (info && info.msg) || errDetail || errType || 'MPEG-TS playback failed.';
          stageErrorMsg.textContent = `MPEG-TS error: ${detail}. Ensure the .ts stream uses H.264/HEVC video and AAC/MP3 audio.`;
          stageError.classList.remove('hidden');
        });
        tsPlayer.attachMediaElement(videoEl);
        tsPlayer.load();
        videoEl.playbackRate = targetSpeed;
        videoEl.preservesPitch = Boolean(settings.preservePitch);
        updateSpeedUI(targetSpeed);
        syncTimelineUI();
        if (autoplay) Promise.resolve(tsPlayer.play()).catch(() => {});
      }
    } else {
      pendingResumeTime = resumeSec;
      videoEl.src = item.src;
      videoEl.load();
      videoEl.playbackRate = targetSpeed;
      videoEl.preservesPitch = Boolean(settings.preservePitch);
      updateSpeedUI(targetSpeed);
      syncTimelineUI();

      if (autoplay) {
        videoEl.play().catch(() => {
          // Browser may require user gesture for unmuted autoplay
        });
      }
    }

    videoStage.focus({ preventScroll: true });
  }

  function updateTrackNavButtons() {
    prevTrackBtn.disabled = playlist.length <= 1 || (!shuffleMode && currentIndex <= 0);
    nextTrackBtn.disabled = playlist.length <= 1 || (!shuffleMode && currentIndex >= playlist.length - 1);
  }

  function playNextTrack() {
    if (!playlist.length) return;
    if (shuffleMode && playlist.length > 1) {
      let randIdx = currentIndex;
      while (randIdx === currentIndex) {
        randIdx = Math.floor(Math.random() * playlist.length);
      }
      playPlaylistIndex(randIdx, true);
      return;
    }
    if (currentIndex + 1 < playlist.length) {
      playPlaylistIndex(currentIndex + 1, true);
    }
  }

  function playPrevTrack() {
    if (!playlist.length) return;
    if (getTrueCurrentTime() > 4) {
      seekToSeconds(0);
      return;
    }
    if (shuffleMode && playlist.length > 1) {
      let randIdx = currentIndex;
      while (randIdx === currentIndex) {
        randIdx = Math.floor(Math.random() * playlist.length);
      }
      playPlaylistIndex(randIdx, true);
      return;
    }
    if (currentIndex > 0) {
      playPlaylistIndex(currentIndex - 1, true);
    }
  }

  // ---- Playlist Sidebar Rendering ----
  function renderPlaylist() {
    const count = playlist.length;
    sidebarCount.textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
    navPlaylistCount.textContent = String(count);
    navPlaylistCount.classList.toggle('hidden', count === 0);

    const query = playlistSearchInput.value.trim().toLowerCase();
    playlistItemsEl.innerHTML = '';

    const filtered = playlist
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => !query || item.name.toLowerCase().includes(query));

    if (!filtered.length) {
      const li = document.createElement('li');
      li.className = 'playlist-empty';
      li.textContent = count ? 'No matching tracks.' : 'Load files or a folder to populate your playlist.';
      playlistItemsEl.appendChild(li);
      updateTrackNavButtons();
      return;
    }

    for (const { item, idx } of filtered) {
      const li = document.createElement('li');
      li.className = `playlist-item${idx === currentIndex ? ' active' : ''}`;
      const rKey = S.getMediaResumeKey(item);
      const saved = settings.resumePlayback !== false && rKey ? resumeMap[rKey] : null;
      const resumeBadge = saved && saved.currentTime >= 1
        ? `<span class="pl-resume">• Resume ${S.formatTime(saved.currentTime)}</span>`
        : '';

      li.innerHTML = `
        <span class="pl-index">${idx === currentIndex ? '▶' : idx + 1}</span>
        <div class="pl-meta">
          <div class="pl-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="pl-type"><span>${escapeHtml(item.ext)}</span>${resumeBadge}</div>
        </div>
      `;
      li.addEventListener('click', () => playPlaylistIndex(idx, true));
      playlistItemsEl.appendChild(li);
    }
    updateTrackNavButtons();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  playlistSearchInput.addEventListener('input', renderPlaylist);

  linearModeBtn.addEventListener('click', () => {
    linearMode = true;
    shuffleMode = false;
    linearModeBtn.classList.add('active');
    shuffleModeBtn.classList.remove('active');
    updateTrackNavButtons();
  });

  shuffleModeBtn.addEventListener('click', () => {
    shuffleMode = !shuffleMode;
    linearMode = !shuffleMode;
    shuffleModeBtn.classList.toggle('active', shuffleMode);
    linearModeBtn.classList.toggle('active', linearMode);
    updateTrackNavButtons();
  });

  addMorePlaylistBtn.addEventListener('click', () => filePickerInput.click());

  clearPlaylistBtn.addEventListener('click', async () => {
    await saveCurrentPlaybackProgress(true);
    destroyActiveTsPlayer();
    hideResumeBanner();
    currentTsMeta = null;
    tsTimeOffsetSec = 0;
    knownMediaDurationSec = 0;
    scrubPreviewSec = -1;
    tsSeekGeneration++;
    currentResumeKey = null;
    pendingResumeTime = 0;

    for (const item of playlist) {
      if (item.isObjectUrl && item.src) {
        URL.revokeObjectURL(item.src);
      }
    }
    tsSessionRegistry.clear();
    playlist = [];
    currentIndex = -1;
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    clearSubtitleTracks();
    renderPlaylist();
    showSourceSelector();
  });

  // ---- Subtitles (.srt -> .vtt & .vtt) & Track Switcher ----
  async function addSubtitleFiles(files) {
    const valid = Array.from(files || []).filter((f) => /\.(srt|vtt)$/i.test(f.name));
    if (!valid.length) return;

    for (const file of valid) {
      const text = await file.text();
      const isSrt = /\.srt$/i.test(file.name);
      const vttContent = isSrt ? S.srtToVtt(text) : text;
      const blob = new Blob([vttContent], { type: 'text/vtt' });
      const blobUrl = URL.createObjectURL(blob);

      const trackEl = document.createElement('track');
      trackEl.kind = 'subtitles';
      trackEl.label = file.name.replace(/\.(srt|vtt)$/i, '');
      trackEl.srclang = 'en';
      trackEl.src = blobUrl;

      videoEl.appendChild(trackEl);
      loadedSubtitles.push({
        id: S.generateId('sub'),
        label: trackEl.label,
        url: blobUrl,
        trackEl
      });
    }

    // Activate the most recently added subtitle track
    const lastSub = loadedSubtitles[loadedSubtitles.length - 1];
    selectSubtitleTrack(lastSub.id);
  }

  function selectSubtitleTrack(subId) {
    const textTracks = Array.from(videoEl.textTracks || []);
    textTracks.forEach((tt) => {
      tt.mode = 'disabled';
    });
    loadedSubtitles.forEach((sub) => {
      const active = sub.id === subId;
      sub.active = active;
      if (sub.trackEl && sub.trackEl.track) {
        sub.trackEl.track.mode = active ? 'showing' : 'disabled';
      }
    });
    renderTrackMenus();
  }

  function renderTrackMenus() {
    // Subtitles
    subtitleTrackList.innerHTML = '';
    if (!loadedSubtitles.length) {
      subtitleTrackList.innerHTML = '<div class="track-empty">No subtitles loaded</div>';
    } else {
      const offBtn = document.createElement('button');
      offBtn.type = 'button';
      const anyActive = loadedSubtitles.some((s) => s.active);
      offBtn.className = `track-item${!anyActive ? ' active' : ''}`;
      offBtn.innerHTML = '<span>Off</span>';
      offBtn.addEventListener('click', () => selectSubtitleTrack(null));
      subtitleTrackList.appendChild(offBtn);

      for (const sub of loadedSubtitles) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `track-item${sub.active ? ' active' : ''}`;
        btn.innerHTML = `<span>${escapeHtml(sub.label)}</span><span>${sub.active ? '✓' : ''}</span>`;
        btn.addEventListener('click', () => selectSubtitleTrack(sub.id));
        subtitleTrackList.appendChild(btn);
      }
    }

    // Audio tracks (when browser supports HTMLMediaElement.audioTracks)
    audioTrackList.innerHTML = '';
    const aTracks = videoEl.audioTracks ? Array.from(videoEl.audioTracks) : [];
    if (!aTracks.length) {
      audioTrackList.innerHTML = '<div class="track-empty">Default Audio Stream</div>';
    } else {
      aTracks.forEach((track, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `track-item${track.enabled ? ' active' : ''}`;
        const label = track.label || track.language || `Audio Track ${i + 1}`;
        btn.innerHTML = `<span>${escapeHtml(label)}</span><span>${track.enabled ? '✓' : ''}</span>`;
        btn.addEventListener('click', () => {
          aTracks.forEach((t, j) => {
            t.enabled = i === j;
          });
          renderTrackMenus();
        });
        audioTrackList.appendChild(btn);
      });
    }
  }

  uploadSubBtn.addEventListener('click', () => subtitleInput.click());
  popoverAddSubBtn.addEventListener('click', () => subtitleInput.click());
  subtitleInput.addEventListener('change', () => {
    addSubtitleFiles(subtitleInput.files);
    subtitleInput.value = '';
  });

  // ---- Video Element Events & Custom Controls ----
  function syncPlayStateUI() {
    const paused = videoEl.paused;
    videoStage.classList.toggle('paused', paused);
    iconPlay.classList.toggle('hidden', !paused);
    iconPause.classList.toggle('hidden', paused);
    audioBars.classList.toggle('playing', !paused);
    if (paused) {
      videoStage.classList.remove('controls-hidden');
    } else {
      scheduleHideControls();
    }
  }

  function syncVolumeUI() {
    const muted = videoEl.muted || videoEl.volume === 0;
    iconVolOn.classList.toggle('hidden', muted);
    iconVolOff.classList.toggle('hidden', !muted);
    volumeSlider.value = videoEl.muted ? '0' : String(videoEl.volume);
  }

  function syncTimelineUI() {
    const dur = getEffectiveDuration();
    const cur = scrubPreviewSec >= 0 ? scrubPreviewSec : getTrueCurrentTime();
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;

    timelineProgress.style.width = `${pct}%`;
    timelineThumb.style.left = `${pct}%`;
    currentTimeLabel.textContent = S.formatTime(cur);
    durationLabel.textContent = S.formatTime(dur);

    if (dur > 0 && videoEl.buffered && videoEl.buffered.length > 0) {
      const buffEnd = tsTimeOffsetSec + videoEl.buffered.end(videoEl.buffered.length - 1);
      const buffPct = Math.min(100, (buffEnd / dur) * 100);
      timelineBuffered.style.width = `${buffPct}%`;
    } else {
      timelineBuffered.style.width = '0%';
    }
  }

  videoEl.addEventListener('play', () => {
    syncPlayStateUI();
    tryApplyPendingResume();
  });
  videoEl.addEventListener('playing', tryApplyPendingResume);
  videoEl.addEventListener('pause', () => {
    syncPlayStateUI();
    saveCurrentPlaybackProgress(true);
  });
  videoEl.addEventListener('seeked', () => {
    syncTimelineUI();
    saveCurrentPlaybackProgress(true);
  });
  videoEl.addEventListener('volumechange', syncVolumeUI);
  videoEl.addEventListener('timeupdate', () => {
    syncTimelineUI();
    tryApplyPendingResume();
    saveCurrentPlaybackProgress(false);
  });
  videoEl.addEventListener('progress', () => {
    syncTimelineUI();
    tryApplyPendingResume();
  });
  videoEl.addEventListener('durationchange', () => {
    syncTimelineUI();
    tryApplyPendingResume();
  });
  videoEl.addEventListener('loadeddata', () => {
    syncTimelineUI();
    tryApplyPendingResume();
  });
  videoEl.addEventListener('canplay', () => {
    syncTimelineUI();
    tryApplyPendingResume();
  });
  videoEl.addEventListener('loadedmetadata', () => {
    syncTimelineUI();
    renderTrackMenus();
    tryApplyPendingResume();
  });
  videoEl.addEventListener('ratechange', () => {
    updateSpeedUI(videoEl.playbackRate);
  });
  videoEl.addEventListener('ended', async () => {
    syncPlayStateUI();
    await saveCurrentPlaybackProgress(true);
    playNextTrack();
  });
  videoEl.addEventListener('error', () => {
    if (!videoEl.getAttribute('src') && !activeMpegtsPlayer) return;
    if (activeMpegtsPlayer && !stageError.classList.contains('hidden')) return;
    const code = videoEl.error ? videoEl.error.code : 0;
    let message = 'Unable to play this media file or stream.';
    if (code === 3 || code === 4) {
      message = 'Format or codec not supported natively by Chromium HTML5 playback (e.g., certain AVI/MKV codecs or blocked CORS stream).';
    } else if (code === 2) {
      message = 'Network error while fetching the media URL.';
    }
    stageErrorMsg.textContent = message;
    stageError.classList.remove('hidden');
  });

  window.addEventListener('pagehide', () => saveCurrentPlaybackProgress(true));
  window.addEventListener('beforeunload', () => saveCurrentPlaybackProgress(true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveCurrentPlaybackProgress(true);
  });

  function togglePlayPause() {
    if (!videoEl.currentSrc && !videoEl.getAttribute('src')) return;
    if (videoEl.paused) videoEl.play().catch(() => {});
    else videoEl.pause();
  }

  playPauseBtn.addEventListener('click', togglePlayPause);
  stageCenterPlay.addEventListener('click', togglePlayPause);
  videoEl.addEventListener('click', togglePlayPause);
  videoEl.addEventListener('dblclick', toggleFullscreen);

  prevTrackBtn.addEventListener('click', playPrevTrack);
  nextTrackBtn.addEventListener('click', playNextTrack);

  async function seekToSeconds(targetSec) {
    const dur = getEffectiveDuration();
    const clamped = dur > 0 ? Math.min(dur, Math.max(0, targetSec)) : Math.max(0, targetSec);
    pendingResumeTime = 0;

    if (!activeMpegtsPlayer) {
      videoEl.currentTime = clamped;
      syncTimelineUI();
      saveCurrentPlaybackProgress(true);
      return;
    }

    const relSec = clamped - tsTimeOffsetSec;
    if (relSec >= 0 && isRelativeTimeBuffered(relSec)) {
      videoEl.currentTime = relSec;
      syncTimelineUI();
      saveCurrentPlaybackProgress(true);
      return;
    }

    const item = playlist[currentIndex];
    if (!item || !item.file) {
      syncTimelineUI();
      return;
    }

    const gen = ++tsSeekGeneration;
    const wasPlaying = !videoEl.paused;
    const seekMeta = currentTsMeta || { file: item.file, durationMs: dur * 1000 };
    const { byteOffset, actualOffsetSec } = await findTsByteOffsetForTime(seekMeta, clamped);
    if (gen !== tsSeekGeneration || playlist[currentIndex] !== item) return;

    startLocalTsAt(item, byteOffset, actualOffsetSec, wasPlaying);
    saveCurrentPlaybackProgress(true);
  }

  window.__moviSpeedSeekBy = function (deltaSec) {
    const base = scrubPreviewSec >= 0 ? scrubPreviewSec : getTrueCurrentTime();
    seekToSeconds(base + (Number(deltaSec) || 0));
  };

  skipBackBtn.addEventListener('click', () => {
    seekToSeconds(getTrueCurrentTime() - 10);
  });

  skipFwdBtn.addEventListener('click', () => {
    seekToSeconds(getTrueCurrentTime() + 10);
  });

  muteBtn.addEventListener('click', () => {
    videoEl.muted = !videoEl.muted;
  });

  volumeSlider.addEventListener('input', () => {
    const val = Number(volumeSlider.value);
    videoEl.volume = val;
    videoEl.muted = val === 0;
  });

  // Timeline Scrubbing & Hover Preview
  function getPointerTime(clientX) {
    const rect = timelineRow.getBoundingClientRect();
    if (!rect.width) return { ratio: 0, timeSec: 0, dur: 0 };
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const dur = getEffectiveDuration();
    return { ratio, timeSec: ratio * dur, dur };
  }

  timelineRow.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const { timeSec, dur } = getPointerTime(e.clientX);
    if (dur <= 0) return;

    isScrubbing = true;
    scrubPreviewSec = timeSec;
    try {
      timelineRow.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    if (!activeMpegtsPlayer) {
      videoEl.currentTime = timeSec;
    }
    syncTimelineUI();
  });

  timelineRow.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  timelineRow.addEventListener('pointermove', (e) => {
    const { ratio, timeSec, dur } = getPointerTime(e.clientX);
    if (dur > 0) {
      timelineTooltip.textContent = S.formatTime(timeSec);
      timelineTooltip.style.left = `${ratio * 100}%`;
      timelineTooltip.classList.remove('hidden');
    }
    if (isScrubbing && dur > 0) {
      scrubPreviewSec = timeSec;
      if (!activeMpegtsPlayer) {
        videoEl.currentTime = timeSec;
      }
      syncTimelineUI();
    }
  });

  function stopScrubbing(e) {
    if (!isScrubbing) return;
    isScrubbing = false;
    const target = scrubPreviewSec;
    scrubPreviewSec = -1;
    try {
      timelineRow.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }
    if (target >= 0) {
      seekToSeconds(target);
    }
    scheduleHideControls();
  }

  timelineRow.addEventListener('pointerup', stopScrubbing);
  timelineRow.addEventListener('pointercancel', stopScrubbing);

  timelineRow.addEventListener('pointerleave', () => {
    if (!isScrubbing) {
      timelineTooltip.classList.add('hidden');
    }
  });

  // Popovers (Speed & Tracks)
  function closeAllPopovers() {
    speedPopover.classList.add('hidden');
    tracksPopover.classList.add('hidden');
  }

  speedMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = speedPopover.classList.contains('hidden');
    closeAllPopovers();
    speedPopover.classList.toggle('hidden', !willOpen);
  });

  tracksMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = tracksPopover.classList.contains('hidden');
    closeAllPopovers();
    renderTrackMenus();
    tracksPopover.classList.toggle('hidden', !willOpen);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-anchor')) {
      closeAllPopovers();
    }
  });

  stageSpeedSlider.addEventListener('input', () => {
    commitGlobalSpeed(Number(stageSpeedSlider.value));
  });

  stageSpeedPresets.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-speed]');
    if (!btn) return;
    commitGlobalSpeed(Number(btn.dataset.speed));
  });

  topSpeedBadge.addEventListener('click', () => {
    const cur = S.getEffectiveSpeed(settings, window.location.hostname);
    const next = Math.abs(cur - 1.0) > 0.01 ? 1.0 : 1.5;
    commitGlobalSpeed(next);
  });

  // PiP & Fullscreen
  pipBtn.addEventListener('click', () => {
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    } else if (document.pictureInPictureEnabled && videoEl.requestPictureInPicture) {
      videoEl.requestPictureInPicture().catch(() => {});
    }
  });

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (videoStage.requestFullscreen) {
      videoStage.requestFullscreen().catch(() => {});
    }
  }

  window.__moviSpeedToggleFullscreen = toggleFullscreen;
  fullscreenBtn.addEventListener('click', toggleFullscreen);

  document.addEventListener('fullscreenchange', () => {
    const isFs = document.fullscreenElement === videoStage;
    iconFsEnter.classList.toggle('hidden', isFs);
    iconFsExit.classList.toggle('hidden', !isFs);
  });

  // Controls Auto-hide
  function scheduleHideControls() {
    clearTimeout(controlsHideTimer);
    videoStage.classList.remove('controls-hidden');
    if (
      videoEl.paused ||
      isScrubbing ||
      controlsOverlay.matches(':hover') ||
      !speedPopover.classList.contains('hidden') ||
      !tracksPopover.classList.contains('hidden')
    ) {
      return;
    }
    controlsHideTimer = setTimeout(() => {
      if (
        !videoEl.paused &&
        !isScrubbing &&
        !controlsOverlay.matches(':hover') &&
        speedPopover.classList.contains('hidden') &&
        tracksPopover.classList.contains('hidden')
      ) {
        videoStage.classList.add('controls-hidden');
      }
    }, 2600);
  }

  videoStage.addEventListener('mousemove', scheduleHideControls);
  videoStage.addEventListener('pointerdown', scheduleHideControls);
  controlsOverlay.addEventListener('mouseenter', () => {
    clearTimeout(controlsHideTimer);
    videoStage.classList.remove('controls-hidden');
  });

  // Top Navigation & Actions
  brandHomeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    showSourceSelector();
  });

  openSourceModalBtn.addEventListener('click', showSourceSelector);
  errorDismissBtn.addEventListener('click', () => {
    stageError.classList.add('hidden');
    showSourceSelector();
  });

  navPlayerBtn.addEventListener('click', () => {
    if (playlist.length > 0) {
      showPlayerStage(false);
    } else {
      showSourceSelector();
    }
  });

  navPlaylistBtn.addEventListener('click', () => {
    showPlayerStage(true);
  });

  toggleSidebarBtn.addEventListener('click', () => {
    playerWorkspace.classList.toggle('sidebar-collapsed');
    updateNavActiveState();
  });

  navOptionsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  themeToggleBtn.addEventListener('click', async () => {
    const current = htmlEl.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    await S.saveSettings({ playerTheme: next });
  });

  // ---- Init & Query Parameter Auto-load ----
  (async function bootstrap() {
    await initSettings();
    resumeMap = await S.loadResumePositions();
    const params = new URLSearchParams(window.location.search);
    const paramUrl = params.get('url');
    const autoplay = params.get('autoplay') !== '0';

    if (paramUrl) {
      urlInput.value = paramUrl;
      loadUrlSource(paramUrl, autoplay);
    }
  })();
})();
