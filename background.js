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

async function injectIntoTab(tabId, url) {
  const kind = classifyPage(url);
  if (kind !== 'web' && kind !== 'file') {
    return { ok: false, reason: kind };
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['shared/defaults.js', 'content/overlay.js']
    });
    return { ok: true };
  } catch (_) {
    return { ok: false, reason: kind === 'file' ? 'file' : 'unavailable' };
  }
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
  if (!msg || msg.type !== 'ENSURE_INJECTED') return;
  if (!sender || sender.id !== chrome.runtime.id) return;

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
