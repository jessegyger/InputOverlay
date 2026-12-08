function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? 'ON' : '' });
  chrome.action.setBadgeBackgroundColor({ color: enabled ? '#0284c7' : '#64748b' });
}

// Why the overlay cannot run, without sending the page URL to the popup.
function classifyPage(url) {
  if (!url) return 'restricted';
  let parsed;
  try {
    parsed = new URL(url);
  } catch (_) {
    return 'restricted';
  }
  const host = parsed.hostname;
  if (
    host === 'chromewebstore.google.com' ||
    (host === 'chrome.google.com' && parsed.pathname.startsWith('/webstore'))
  ) {
    return 'webstore';
  }
  if (parsed.protocol === 'file:') return 'file';
  if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return 'web';
  return 'restricted';
}

const RELAY_KINDS = {
  keydown: true,
  keyup: true,
  pointerdown: true,
  pointerup: true,
  mousedown: true,
  mouseup: true,
  auxclick: true,
  wheel: true,
  pointermove: true,
  touch: true
};

function sanitizeRelayDetail(detail) {
  if (!detail || typeof detail !== 'object') return null;
  const num = (value) => (typeof value === 'number' && isFinite(value) ? value : 0);
  const str = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
  const touches = Array.isArray(detail.touches)
    ? detail.touches.slice(0, 5).map((touch) => ({
        identifier: num(touch && touch.identifier),
        screenX: num(touch && touch.screenX),
        screenY: num(touch && touch.screenY)
      }))
    : [];
  return {
    code: str(detail.code, 32),
    key: str(detail.key, 32),
    button: num(detail.button),
    pointerType: str(detail.pointerType, 16),
    screenX: num(detail.screenX),
    screenY: num(detail.screenY),
    deltaX: num(detail.deltaX),
    deltaY: num(detail.deltaY),
    ctrlKey: !!detail.ctrlKey,
    touches
  };
}

async function injectFiles(tabId, allFrames) {
  await chrome.scripting.executeScript({
    target: allFrames ? { tabId, allFrames: true } : { tabId },
    files: ['shared/defaults.js', 'content/overlay.js']
  });
}

async function injectIntoTab(tabId, url) {
  const kind = classifyPage(url);
  if (kind !== 'web' && kind !== 'file') {
    return { ok: false, reason: kind };
  }
  try {
    await injectFiles(tabId, false);
  } catch (_) {
    return { ok: false, reason: kind === 'file' ? 'file' : 'unavailable' };
  }
  // Best effort so frames already on the page get the relay script too.
  try {
    await injectFiles(tabId, true);
  } catch (_) {}
  return { ok: true };
}

async function injectIntoAllOpenTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id != null) injectIntoTab(tab.id, tab.url);
    }
  } catch (_) {}
}

function readEnabled(callback) {
  chrome.storage.sync.get({ enabled: true }, (data) => {
    if (chrome.runtime.lastError) return;
    callback(!!data.enabled);
  });
}

chrome.runtime.onInstalled.addListener(() => {
  readEnabled(updateBadge);
  injectIntoAllOpenTabs();
});

chrome.runtime.onStartup.addListener(() => {
  readEnabled(updateBadge);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' && changes.enabled) {
    const enabled = !!changes.enabled.newValue;
    updateBadge(enabled);
    if (enabled) injectIntoAllOpenTabs();
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !sender || sender.id !== chrome.runtime.id) return;

  if (msg.type === 'RELAY_INPUT') {
    if (!sender.tab || sender.tab.id == null || sender.frameId === 0) return;
    if (!RELAY_KINDS[msg.kind]) return;
    const detail = sanitizeRelayDetail(msg.detail);
    if (!detail) return;
    chrome.tabs.sendMessage(
      sender.tab.id,
      { type: 'REMOTE_INPUT', kind: msg.kind, detail },
      { frameId: 0 },
      () => {
        void chrome.runtime.lastError;
      }
    );
    return;
  }

  if (msg.type !== 'ENSURE_INJECTED') return;

  (async () => {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || tab.id == null) {
        sendResponse({ ok: false, reason: 'restricted' });
        return;
      }
      const result = await injectIntoTab(tab.id, tab.url);
      sendResponse(result.ok ? { ok: true } : { ok: false, reason: result.reason });
    } catch (_) {
      sendResponse({ ok: false, reason: 'unavailable' });
    }
  })();
  return true;
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'toggle-overlay') return;
  readEnabled((enabled) => {
    const writing = chrome.storage.sync.set({ enabled: !enabled });
    if (writing && typeof writing.catch === 'function') writing.catch(() => {});
  });
});
