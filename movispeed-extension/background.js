/**
 * MoviSpeed Player — MV3 Background Service Worker
 * Manages global & per-domain speed state, toolbar badge updates,
 * right-click context menu streaming, and cross-frame media coordination.
 */
importScripts('shared.js');

const S = globalThis.MoviSpeedShared;
const CONTEXT_MENU_ID = 'movispeed-play-media';

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Play in MoviSpeed Player',
      contexts: ['video', 'audio', 'link']
    });
  });
}

async function updateBadgeForTab(tabId) {
  try {
    const settings = await S.loadSettings();
    let activeTab = null;

    if (typeof tabId === 'number') {
      try {
        activeTab = await chrome.tabs.get(tabId);
      } catch {
        activeTab = null;
      }
    } else {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      activeTab = tab || null;
    }

    let hostname = '';
    if (activeTab && activeTab.url) {
      try {
        hostname = new URL(activeTab.url).hostname;
      } catch {
        hostname = '';
      }
    }

    const speed = S.getEffectiveSpeed(settings, hostname);
    const badgeText = S.formatBadgeSpeed(speed);

    await chrome.action.setBadgeText({ text: badgeText });
    await chrome.action.setBadgeBackgroundColor({
      color: badgeText ? '#5B5CE6' : '#1F2937'
    });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
    }
  } catch (err) {
    console.warn('[MoviSpeed] Badge update skipped:', err);
  }
}

async function openDashboardTab(mediaUrl = '', autoplay = true) {
  const baseUrl = chrome.runtime.getURL('player.html');
  let targetUrl = baseUrl;
  if (mediaUrl) {
    const params = new URLSearchParams();
    params.set('url', mediaUrl);
    if (autoplay) params.set('autoplay', '1');
    targetUrl = `${baseUrl}?${params.toString()}`;
  }
  return chrome.tabs.create({ url: targetUrl });
}

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await S.loadSettings();
  await chrome.storage.local.set({ [S.STORAGE_KEY]: settings });
  setupContextMenu();
  await updateBadgeForTab();
});

chrome.runtime.onStartup.addListener(async () => {
  setupContextMenu();
  await updateBadgeForTab();
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== CONTEXT_MENU_ID) return;
  const targetMedia = info.srcUrl || info.linkUrl || '';
  await openDashboardTab(targetMedia, Boolean(targetMedia));
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[S.STORAGE_KEY]) {
    updateBadgeForTab();
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  updateBadgeForTab(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.url || changeInfo.status === 'complete')) {
    updateBadgeForTab(tabId);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;

  (async () => {
    switch (msg.type) {
      case 'GET_STATE': {
        const settings = await S.loadSettings();
        sendResponse({ ok: true, settings });
        break;
      }

      case 'SET_SPEED': {
        const settings = await S.loadSettings();
        const nextSpeed = S.clampSpeed(msg.speed, settings.minSpeed, settings.maxSpeed);
        const hostname = msg.hostname || '';

        if (settings.rememberPerDomain && hostname && !msg.forceGlobal) {
          settings.domainSpeeds[hostname] = nextSpeed;
        } else {
          settings.globalSpeed = nextSpeed;
        }

        const saved = await S.saveSettings(settings);
        await updateBadgeForTab();
        sendResponse({ ok: true, speed: nextSpeed, settings: saved });
        break;
      }

      case 'OPEN_DASHBOARD': {
        const tab = await openDashboardTab(msg.url || '', msg.autoplay !== false);
        sendResponse({ ok: true, tabId: tab.id });
        break;
      }

      case 'OPEN_OPTIONS': {
        await chrome.runtime.openOptionsPage();
        sendResponse({ ok: true });
        break;
      }

      case 'GET_TAB_MEDIA': {
        const tabId = msg.tabId;
        if (!tabId) {
          sendResponse({ ok: false, media: [] });
          break;
        }
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId, allFrames: true },
            func: () => (typeof window.__movispeedGetMediaList === 'function' ? window.__movispeedGetMediaList() : [])
          });
          const media = [];
          for (const frameRes of results) {
            if (Array.isArray(frameRes.result)) {
              for (const item of frameRes.result) {
                media.push({ ...item, frameId: frameRes.frameId });
              }
            }
          }
          sendResponse({ ok: true, media });
        } catch (err) {
          sendResponse({ ok: false, media: [], error: err.message });
        }
        break;
      }

      case 'CONTROL_TAB_MEDIA': {
        const { tabId, frameId, mediaId, command, value } = msg;
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId, frameIds: [frameId ?? 0] },
            func: (id, cmd, val) => {
              if (typeof window.__movispeedControlMedia === 'function') {
                return window.__movispeedControlMedia(id, cmd, val);
              }
              return { ok: false };
            },
            args: [mediaId, command, value ?? null]
          });
          sendResponse(results?.[0]?.result || { ok: true });
        } catch (err) {
          sendResponse({ ok: false, error: err.message });
        }
        break;
      }

      case 'SAVE_RESUME_POSITION': {
        await S.saveResumePosition(msg.key, msg.info);
        sendResponse({ ok: true });
        break;
      }

      default:
        sendResponse({ ok: false, error: 'Unknown message type' });
    }
  })();

  return true;
});
