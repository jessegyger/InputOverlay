(function (global) {
  const DEFAULT_KEY_LABELS = {
    ControlLeft: 'Ctrl',
    ControlRight: 'Ctrl',
    ShiftLeft: 'Shift',
    ShiftRight: 'Shift',
    AltLeft: 'Alt',
    AltRight: 'Alt',
    MetaLeft: 'Win',
    MetaRight: 'Win',
    Space: 'Space',
    Enter: '↵ Enter',
    NumpadEnter: '↵ Enter',
    Backspace: '⌫ Back',
    Tab: '⇥ Tab',
    Escape: 'Esc',
    CapsLock: 'Caps',
    Delete: 'Del',
    Insert: 'Ins',
    Home: 'Home',
    End: 'End',
    PageUp: 'PgUp',
    PageDown: 'PgDn',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    ContextMenu: 'Menu',
    PrintScreen: 'PrtSc',
    ScrollLock: 'ScrLk',
    Pause: 'Pause',
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/'
  };

  const THEME_PRESETS = {
    midnight: {
      name: 'Midnight Neon',
      bgColor: '#0f1422',
      textColor: '#f8fafc',
      accentColor: '#38bdf8',
      borderColor: '#334155',
      opacity: 0.92
    },
    emerald: {
      name: 'Matrix Mint',
      bgColor: '#0a1612',
      textColor: '#ecfdf5',
      accentColor: '#10b981',
      borderColor: '#1f3b31',
      opacity: 0.92
    },
    sunset: {
      name: 'Sunset Pulse',
      bgColor: '#1c1018',
      textColor: '#fff1f2',
      accentColor: '#fb7185',
      borderColor: '#4c1d34',
      opacity: 0.92
    },
    amber: {
      name: 'Cyber Amber',
      bgColor: '#18140d',
      textColor: '#fefce8',
      accentColor: '#f59e0b',
      borderColor: '#45351a',
      opacity: 0.92
    },
    light: {
      name: 'Clean Light',
      bgColor: '#ffffff',
      textColor: '#0f172a',
      accentColor: '#2563eb',
      borderColor: '#cbd5e1',
      opacity: 0.94
    }
  };

  const DEFAULT_SETTINGS = {
    enabled: true,
    showKeyboard: true,
    showMouse: true,
    pointerDevice: 'mouse', // 'mouse' | 'touchpad'
    mouseMotionStyle: 'palm', // 'off' | 'edge' | 'palm' | 'both'
    lockPosition: false,
    position: {
      x: 32,
      y: null // null => anchored near bottom-left on first load
    },
    layout: 'mouse-left', // 'mouse-left' | 'mouse-right' | 'stacked'
    keySize: 1.0,         // 0.6 to 2.0
    mouseSize: 1.0,       // 0.5 to 2.2
    keyDurationMs: 1400,  // how long a released key stays visible
    maxVisibleKeys: 6,
    singleKeyMode: false, // show only one key at a time
    hideInPasswordFields: true, // privacy protection for passwords & sensitive inputs
    showHeldIndicator: true,
    showMouseLabels: true,
    bgColor: THEME_PRESETS.midnight.bgColor,
    textColor: THEME_PRESETS.midnight.textColor,
    accentColor: THEME_PRESETS.midnight.accentColor,
    borderColor: THEME_PRESETS.midnight.borderColor,
    opacity: THEME_PRESETS.midnight.opacity,
    animationStyle: 'pop', // 'pop' | 'slide' | 'bounce'
    customKeyLabels: {}    // map of KeyboardEvent.code (or key) -> custom display string
  };

  function readCustomLabel(custom, name) {
    if (!name || !Object.prototype.hasOwnProperty.call(custom, name)) return '';
    const value = custom[name];
    if (typeof value !== 'string') return '';
    return value.trim();
  }

  function resolveKeyLabel(code, key, customKeyLabels) {
    const custom = customKeyLabels || {};

    // 1. Exact match on event.code (e.g. "KeyW", "Space", "ControlLeft")
    const byCode = readCustomLabel(custom, code);
    if (byCode) return byCode;

    // 2. Exact match on event.key (case-insensitive fallback for single letters)
    const byKey = readCustomLabel(custom, key);
    if (byKey) return byKey;
    if (key && key.length === 1) {
      const byUpper = readCustomLabel(custom, key.toUpperCase());
      if (byUpper) return byUpper;
    }

    // 3. Built-in friendly defaults by code
    if (code && DEFAULT_KEY_LABELS[code]) {
      return DEFAULT_KEY_LABELS[code];
    }

    // 4. Letter keys (KeyA -> A)
    if (code && /^Key[A-Z]$/.test(code)) {
      return code.slice(3);
    }

    // 5. Digit keys (Digit1 -> 1)
    if (code && /^Digit[0-9]$/.test(code)) {
      return code.slice(5);
    }

    // 6. Numpad keys
    if (code && code.startsWith('Numpad')) {
      return 'Num ' + code.slice(6);
    }

    // 7. Function keys or printable key fallback
    if (key) {
      if (key === ' ') return 'Space';
      if (key.length === 1) return key.toUpperCase();
      return key;
    }

    return code || '?';
  }

  function mergeSettings(raw) {
    const merged = Object.assign({}, DEFAULT_SETTINGS, raw || {});
    merged.position = Object.assign({}, DEFAULT_SETTINGS.position, (raw && raw.position) || {});
    merged.customKeyLabels = Object.assign({}, (raw && raw.customKeyLabels) || {});
    return merged;
  }

  global.InputOverlayDefaults = {
    DEFAULT_KEY_LABELS,
    THEME_PRESETS,
    DEFAULT_SETTINGS,
    resolveKeyLabel,
    mergeSettings
  };
})(typeof window !== 'undefined' ? window : self);
