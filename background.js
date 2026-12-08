function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? 'ON' : '' });
  chrome.action.setBadgeBackgroundColor({ color: enabled ? '#0284c7' : '#64748b' });
}

function isInjectableUrl(url) {
  if (!url) return false;
  return (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('file://')
  );
}

async function injectIntoTab(tabId, url) {
  if (!isInjectableUrl(url)) return false;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['shared/defaults.js', 'content/overlay.js']
    });
    return true;
  } catch (_) {
    return false;
  }
}

async function injectIntoAllOpenTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id != null && isInjectableUrl(tab.url)) {
        injectIntoTab(tab.id, tab.url);
      }
    }
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get({ enabled: true }, (data) => {
    updateBadge(!!data.enabled);
  });
  injectIntoAllOpenTabs();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.sync.get({ enabled: true }, (data) => {
    updateBadge(!!data.enabled);
  });
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' && changes.enabled) {
    updateBadge(!!changes.enabled.newValue);
    if (changes.enabled.newValue) {
      injectIntoAllOpenTabs();
    }
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'ENSURE_INJECTED') {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || tab.id == null) {
        sendResponse({ ok: false, restricted: true });
        return;
      }
      if (!isInjectableUrl(tab.url)) {
        sendResponse({ ok: false, restricted: true, url: tab.url || '' });
        return;
      }
      const ok = await injectIntoTab(tab.id, tab.url);
      sendResponse({ ok, restricted: false });
    });
    return true;
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-overlay') {
    chrome.storage.sync.get({ enabled: true }, (data) => {
      const next = !data.enabled;
      chrome.storage.sync.set({ enabled: next });
      updateBadge(next);
      if (next) injectIntoAllOpenTabs();
    });
  }
});
