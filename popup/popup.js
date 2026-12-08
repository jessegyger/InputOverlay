(function () {
  const Defaults = window.InputOverlayDefaults;
  let currentSettings = Defaults.mergeSettings({});
  let capturedCode = '';
  let isCapturingKey = false;

  const els = {
    statusDot: document.getElementById('statusDot'),
    tabNotice: document.getElementById('tabNotice'),
    enabledToggle: document.getElementById('enabledToggle'),
    showKeyboard: document.getElementById('showKeyboard'),
    singleKeyMode: document.getElementById('singleKeyMode'),
    maxKeysField: document.getElementById('maxKeysField'),
    showMouse: document.getElementById('showMouse'),
    pointerDevice: document.getElementById('pointerDevice'),
    mouseMotionField: document.getElementById('mouseMotionField'),
    mouseMotionStyle: document.getElementById('mouseMotionStyle'),
    showMouseLabels: document.getElementById('showMouseLabels'),
    hideInPasswordFields: document.getElementById('hideInPasswordFields'),
    lockPosition: document.getElementById('lockPosition'),
    mouseSize: document.getElementById('mouseSize'),
    mouseSizeVal: document.getElementById('mouseSizeVal'),
    keySize: document.getElementById('keySize'),
    keySizeVal: document.getElementById('keySizeVal'),
    keyDurationMs: document.getElementById('keyDurationMs'),
    keyDurationMsVal: document.getElementById('keyDurationMsVal'),
    maxVisibleKeys: document.getElementById('maxVisibleKeys'),
    maxVisibleKeysVal: document.getElementById('maxVisibleKeysVal'),
    layout: document.getElementById('layout'),
    resetPosBtn: document.getElementById('resetPosBtn'),
    resetAllBtn: document.getElementById('resetAllBtn'),
    presetGrid: document.getElementById('presetGrid'),
    bgColor: document.getElementById('bgColor'),
    textColor: document.getElementById('textColor'),
    accentColor: document.getElementById('accentColor'),
    borderColor: document.getElementById('borderColor'),
    opacity: document.getElementById('opacity'),
    opacityVal: document.getElementById('opacityVal'),
    animationStyle: document.getElementById('animationStyle'),
    captureKeyBtn: document.getElementById('captureKeyBtn'),
    customLabelInput: document.getElementById('customLabelInput'),
    saveKeyLabelBtn: document.getElementById('saveKeyLabelBtn'),
    clearKeyLabelsBtn: document.getElementById('clearKeyLabelsBtn'),
    customKeyList: document.getElementById('customKeyList')
  };

  // chrome.storage.sync allows about 120 writes per minute. Sliders and color
  // pickers fire input continuously, so those writes are throttled.
  let pendingSync = null;
  let syncTimer = null;
  let lastSyncAt = 0;
  const SYNC_MIN_INTERVAL_MS = 600;

  function flushSync() {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (!pendingSync) return;
    const payload = pendingSync;
    pendingSync = null;
    lastSyncAt = Date.now();
    const writing = chrome.storage.sync.set(payload);
    if (writing && typeof writing.catch === 'function') writing.catch(() => {});
  }

  function enqueueSync(partial, throttle) {
    pendingSync = Object.assign({}, pendingSync || {}, partial);
    if (!throttle) {
      flushSync();
      return;
    }
    const wait = SYNC_MIN_INTERVAL_MS - (Date.now() - lastSyncAt);
    if (wait <= 0) {
      flushSync();
      return;
    }
    if (!syncTimer) syncTimer = setTimeout(flushSync, wait);
  }

  window.addEventListener('pagehide', flushSync);

  function savePartial(partial, options) {
    currentSettings = Defaults.mergeSettings(Object.assign({}, currentSettings, partial));
    renderUI();
    enqueueSync(partial, !!(options && options.throttle));
  }

  function renderUI() {
    const s = currentSettings;

    els.enabledToggle.checked = !!s.enabled;
    els.statusDot.classList.toggle('off', !s.enabled);

    els.showKeyboard.checked = !!s.showKeyboard;
    els.singleKeyMode.checked = !!s.singleKeyMode;
    els.maxKeysField.style.opacity = s.singleKeyMode ? '0.45' : '1';
    els.maxVisibleKeys.disabled = !!s.singleKeyMode;
    els.showMouse.checked = !!s.showMouse;
    els.pointerDevice.value = s.pointerDevice || 'mouse';
    els.mouseMotionStyle.value = s.mouseMotionStyle || 'palm';
    els.mouseMotionField.style.display = s.pointerDevice === 'touchpad' ? 'none' : 'flex';
    els.showMouseLabels.checked = !!s.showMouseLabels;
    els.hideInPasswordFields.checked = s.hideInPasswordFields !== false;
    els.lockPosition.checked = !!s.lockPosition;

    els.mouseSize.value = s.mouseSize;
    els.mouseSizeVal.textContent = Number(s.mouseSize).toFixed(2).replace(/0$/, '') + '×';

    els.keySize.value = s.keySize;
    els.keySizeVal.textContent = Number(s.keySize).toFixed(2).replace(/0$/, '') + '×';

    els.keyDurationMs.value = s.keyDurationMs;
    els.keyDurationMsVal.textContent = (s.keyDurationMs / 1000).toFixed(1) + 's';

    els.maxVisibleKeys.value = s.maxVisibleKeys;
    els.maxVisibleKeysVal.textContent = String(s.maxVisibleKeys);

    els.layout.value = s.layout || 'mouse-left';

    els.bgColor.value = s.bgColor;
    els.textColor.value = s.textColor;
    els.accentColor.value = s.accentColor;
    els.borderColor.value = s.borderColor;

    els.opacity.value = s.opacity;
    els.opacityVal.textContent = Math.round(s.opacity * 100) + '%';

    els.animationStyle.value = s.animationStyle || 'pop';

    renderCustomKeyList();
  }

  function renderPresets() {
    els.presetGrid.textContent = '';
    Object.entries(Defaults.THEME_PRESETS).forEach(([, preset]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';

      const swatch = document.createElement('span');
      swatch.className = 'preset-swatch';
      swatch.style.background = preset.bgColor;
      swatch.style.borderColor = preset.accentColor;

      const name = document.createElement('span');
      name.textContent = preset.name;

      btn.appendChild(swatch);
      btn.appendChild(name);
      btn.addEventListener('click', () => {
        savePartial({
          bgColor: preset.bgColor,
          textColor: preset.textColor,
          accentColor: preset.accentColor,
          borderColor: preset.borderColor,
          opacity: preset.opacity
        });
      });
      els.presetGrid.appendChild(btn);
    });
  }

  function renderCustomKeyList() {
    const map = currentSettings.customKeyLabels || {};
    const entries = Object.entries(map);
    els.customKeyList.textContent = '';

    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No custom key labels yet. Capture a key above to rename it!';
      els.customKeyList.appendChild(empty);
      return;
    }

    entries.forEach(([code, label]) => {
      const row = document.createElement('div');
      row.className = 'custom-row';

      const info = document.createElement('div');
      info.className = 'custom-row-info';

      const codeSpan = document.createElement('span');
      codeSpan.className = 'code-tag';
      codeSpan.textContent = code;

      const arrow = document.createElement('span');
      arrow.className = 'arrow-sep';
      arrow.textContent = '→';

      const labelSpan = document.createElement('span');
      labelSpan.className = 'label-preview';
      labelSpan.textContent = label;

      info.appendChild(codeSpan);
      info.appendChild(arrow);
      info.appendChild(labelSpan);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'del-btn';
      delBtn.title = 'Remove custom label';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        const nextMap = Object.assign({}, currentSettings.customKeyLabels);
        delete nextMap[code];
        savePartial({ customKeyLabels: nextMap });
      });

      row.appendChild(info);
      row.appendChild(delBtn);
      els.customKeyList.appendChild(row);
    });
  }

  function bindTabs() {
    const tabs = document.querySelectorAll('.tab');
    const panels = document.querySelectorAll('.panel');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        panels.forEach((p) => p.classList.toggle('active', p.id === 'tab-' + target));
      });
    });
  }

  function bindControls() {
    els.enabledToggle.addEventListener('change', () => savePartial({ enabled: els.enabledToggle.checked }));
    els.showKeyboard.addEventListener('change', () => savePartial({ showKeyboard: els.showKeyboard.checked }));
    els.singleKeyMode.addEventListener('change', () => savePartial({ singleKeyMode: els.singleKeyMode.checked }));
    els.showMouse.addEventListener('change', () => savePartial({ showMouse: els.showMouse.checked }));
    els.pointerDevice.addEventListener('change', () => savePartial({ pointerDevice: els.pointerDevice.value }));
    els.mouseMotionStyle.addEventListener('change', () => savePartial({ mouseMotionStyle: els.mouseMotionStyle.value }));
    els.showMouseLabels.addEventListener('change', () => savePartial({ showMouseLabels: els.showMouseLabels.checked }));
    els.hideInPasswordFields.addEventListener('change', () => savePartial({ hideInPasswordFields: els.hideInPasswordFields.checked }));
    els.lockPosition.addEventListener('change', () => savePartial({ lockPosition: els.lockPosition.checked }));

    bindLive(els.mouseSize, () => ({ mouseSize: parseFloat(els.mouseSize.value) }));
    bindLive(els.keySize, () => ({ keySize: parseFloat(els.keySize.value) }));
    bindLive(els.keyDurationMs, () => ({ keyDurationMs: parseInt(els.keyDurationMs.value, 10) }));
    bindLive(els.maxVisibleKeys, () => ({ maxVisibleKeys: parseInt(els.maxVisibleKeys.value, 10) }));
    els.layout.addEventListener('change', () => savePartial({ layout: els.layout.value }));

    bindLive(els.bgColor, () => ({ bgColor: els.bgColor.value }));
    bindLive(els.textColor, () => ({ textColor: els.textColor.value }));
    bindLive(els.accentColor, () => ({ accentColor: els.accentColor.value }));
    bindLive(els.borderColor, () => ({ borderColor: els.borderColor.value }));
    bindLive(els.opacity, () => ({ opacity: parseFloat(els.opacity.value) }));
    els.animationStyle.addEventListener('change', () => savePartial({ animationStyle: els.animationStyle.value }));

    els.resetPosBtn.addEventListener('click', () => {
      savePartial({ position: { x: 32, y: null } });
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0] && tabs[0].id != null) {
          chrome.tabs.sendMessage(tabs[0].id, { type: 'RESET_POSITION' }, () => {
            void chrome.runtime.lastError;
          });
        }
      });
    });

    els.resetAllBtn.addEventListener('click', () => {
      pendingSync = null;
      if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
      }
      const fresh = Defaults.mergeSettings({});
      currentSettings = fresh;
      renderUI();
      lastSyncAt = Date.now();
      const writing = chrome.storage.sync.set(fresh);
      if (writing && typeof writing.catch === 'function') writing.catch(() => {});
    });

    // Key Capture & Custom Label Editor
    els.captureKeyBtn.addEventListener('click', () => {
      isCapturingKey = true;
      els.captureKeyBtn.classList.add('listening');
      els.captureKeyBtn.textContent = 'Listening…';
    });

    window.addEventListener('keydown', (e) => {
      if (!isCapturingKey) return;
      e.preventDefault();
      e.stopPropagation();

      capturedCode = e.code || e.key;
      isCapturingKey = false;
      els.captureKeyBtn.classList.remove('listening');
      els.captureKeyBtn.textContent = capturedCode;

      const existing =
        (currentSettings.customKeyLabels && currentSettings.customKeyLabels[capturedCode]) ||
        Defaults.resolveKeyLabel(e.code, e.key, {});
      els.customLabelInput.value = existing;
      els.customLabelInput.focus();
      els.customLabelInput.select();
    }, { capture: true });

    document.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        capturedCode = chip.dataset.code;
        isCapturingKey = false;
        els.captureKeyBtn.classList.remove('listening');
        els.captureKeyBtn.textContent = capturedCode;
        els.customLabelInput.value =
          (currentSettings.customKeyLabels && currentSettings.customKeyLabels[capturedCode]) ||
          Defaults.resolveKeyLabel(capturedCode, '', {});
        els.customLabelInput.focus();
        els.customLabelInput.select();
      });
    });

    const saveCustomLabel = () => {
      const label = els.customLabelInput.value.trim();
      if (!capturedCode || !label) return;
      const nextMap = Object.assign({}, currentSettings.customKeyLabels, {
        [capturedCode]: label
      });
      savePartial({ customKeyLabels: nextMap });
      capturedCode = '';
      els.captureKeyBtn.textContent = 'Press a key…';
      els.customLabelInput.value = '';
    };

    els.saveKeyLabelBtn.addEventListener('click', saveCustomLabel);
    els.customLabelInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !isCapturingKey) {
        e.preventDefault();
        saveCustomLabel();
      }
    });

    els.clearKeyLabelsBtn.addEventListener('click', () => {
      savePartial({ customKeyLabels: {} });
    });
  }

  function bindLive(el, readPartial) {
    el.addEventListener('input', () => savePartial(readPartial(), { throttle: true }));
    el.addEventListener('change', () => savePartial(readPartial()));
  }

  function ensureActiveTabInjected() {
    chrome.runtime.sendMessage({ type: 'ENSURE_INJECTED' }, (res) => {
      if (chrome.runtime.lastError || !res || res.ok) {
        els.tabNotice.classList.add('hidden');
        return;
      }
      const messages = {
        webstore: 'Chrome blocks extensions on the Chrome Web Store. Open a normal website.',
        file: 'For local files, enable Allow access to file URLs on chrome://extensions.',
        unavailable: 'This page cannot show the overlay (PDFs and some special pages). Open a normal website.',
        restricted: 'Chrome blocks this on browser pages (chrome:// and New Tab). Open a normal website.'
      };
      els.tabNotice.textContent = messages[res.reason] || messages.restricted;
      els.tabNotice.classList.remove('hidden');
    });
  }

  function showAssignedShortcut() {
    if (!chrome.commands || !chrome.commands.getAll) return;
    chrome.commands.getAll((commands) => {
      if (chrome.runtime.lastError) return;
      const toggle = (commands || []).find((command) => command.name === 'toggle-overlay');
      const kbd = document.getElementById('shortcutKey');
      if (!kbd) return;
      kbd.textContent = toggle && toggle.shortcut ? toggle.shortcut : 'Not set';
    });
  }

  function init() {
    bindTabs();
    renderPresets();
    bindControls();
    ensureActiveTabInjected();
    showAssignedShortcut();

    try {
      chrome.storage.sync.get(null, (stored) => {
        if (chrome.runtime.lastError) return;
        currentSettings = Defaults.mergeSettings(stored);
        renderUI();
      });
    } catch (_) {}
  }

  init();
})();
