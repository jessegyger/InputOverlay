(function () {
  if (window.__INPUT_OVERLAY_INITIALIZED__) return;
  window.__INPUT_OVERLAY_INITIALIZED__ = true;

  const Defaults = window.InputOverlayDefaults;
  if (!Defaults) return;

  const hasChromeStorage =
    typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;

  const isTopFrame = (() => {
    try {
      return window.top === window;
    } catch (_) {
      return false;
    }
  })();

  let settings = Defaults.mergeSettings({});
  // Stay hidden until saved settings load, so a disabled overlay does not flash on.
  let settingsHydrated = !hasChromeStorage;

  // Runtime state
  const heldKeys = new Map(); // code -> { el, count, timer, label }
  const activeKeyCaps = [];   // ordered list of { id, code, el, timer, held, count, createdAt }
  let keyCapSeq = 0;

  const heldMouseButtons = new Set(); // 0=LMB, 1=MMB, 2=RMB, 3=Back, 4=Forward
  const mouseDownAt = new Map();      // button -> timestamp for minimum flash visibility
  const mouseReleaseTimers = new Map(); // button -> timeout id
  const mouseDownHandledAt = new Map(); // button -> timestamp, so auxclick does not double-fire
  const MIN_CLICK_FLASH_MS = 140;
  let mouseLabelTimer = null;

  // Scroll wheel physics state
  let wheelOffset = 0;        // continuous offset in SVG units
  let wheelVelocity = 0;      // units per frame
  let wheelRafId = null;
  let wheelDirection = 0;     // -1 up, 1 down, 0 idle
  let wheelGlowTimer = null;
  const WHEEL_TREAD_STEP = 6; // spacing between wheel ridges in SVG units

  // Drag & resize state
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startPosX = 0;
  let startPosY = 0;

  let isResizingMouse = false;
  let resizeStartX = 0;
  let resizeStartY = 0;
  let resizeStartSize = 1.0;

  // DOM references inside Shadow DOM
  let hostEl = null;
  let shadowRoot = null;
  let containerEl = null;
  let mouseWrapEl = null;
  let mouseStageEl = null;
  let mouseSvgEl = null;
  let touchpadEl = null;
  let tpCanvas = null;
  let tpCtx = null;
  let tpBtnEls = {};
  let keysWrapEl = null;
  let mouseActionEl = null;
  let wheelTreadsGroup = null;
  let scrollUpArrow = null;
  let scrollDownArrow = null;
  let edgeGlowEl = null;
  let edgeGradEl = null;
  let palmGroupEl = null;
  let palmTrailEl = null;
  let palmHaloEl = null;
  let palmDotEl = null;
  let palmCoreEl = null;
  let btnEls = {};
  let resizeHandleEl = null;

  // screenX - clientX, learned from events in this frame, so iframe input lines up
  let mouseScreenOffset = null;

  // Desktop mouse motion visualizer state (edge glow + palm rest tracker)
  const mouseMotion = {
    lastX: null,
    lastY: null,
    vx: 0,
    vy: 0,
    angle: 0,
    intensity: 0,
    palmX: 37,
    palmY: 76,
    palmLastMove: 0,
    palmTrail: [], // [{ x, y, t }]
    rafId: null
  };

  // Touchpad rendering & gesture state (logical canvas 292x156)
  const TP_W = 292;
  const TP_H = 156;
  const tpTrail = [];         // [{ x, y, t }] single-finger glide trail
  const tpRipples = [];       // [{ x, y, t, maxR }] click/tap ripples
  const tpActiveTouches = new Map(); // touchId -> { x, y, trail: [{x,y,t}] }
  let tpCursor = { x: TP_W / 2, y: TP_H / 2, active: false, lastMove: 0 };
  let tpGesture = null;       // { type: 'scroll'|'pinch'|'three', x, y, vx, vy, spread, dir, t, lastEvent }
  let tpRafId = null;

  function buildStyles() {
    return `
      :host {
        display: block !important;
        position: fixed !important;
        inset: 0 !important;
        pointer-events: none !important;
        z-index: 2147483647 !important;
      }

      * {
        box-sizing: border-box;
        user-select: none;
        -webkit-user-select: none;
      }

      .io-container {
        position: fixed;
        display: flex;
        align-items: flex-end;
        gap: 14px;
        padding: 10px 12px;
        border-radius: 16px;
        pointer-events: auto;
        cursor: grab;
        transition: box-shadow 0.16s ease, opacity 0.18s ease, background-color 0.16s ease;
        font-family: "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
        will-change: transform, left, top;
        touch-action: none;
      }

      .io-container:hover {
        background-color: rgba(15, 23, 42, 0.16);
        box-shadow: 0 0 0 1px rgba(148, 163, 184, 0.25);
      }

      .io-container.io-dragging {
        cursor: grabbing;
        background-color: rgba(15, 23, 42, 0.24);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35), 0 0 0 1.5px var(--io-accent);
      }

      .io-container.io-locked {
        pointer-events: none !important;
        cursor: default;
      }

      .io-container.io-locked:hover {
        background-color: transparent;
        box-shadow: none;
      }

      .io-container.io-hidden {
        display: none !important;
      }

      .io-container.layout-mouse-left {
        flex-direction: row;
        align-items: flex-end;
      }

      .io-container.layout-mouse-right {
        flex-direction: row-reverse;
        align-items: flex-end;
      }

      .io-container.layout-stacked {
        flex-direction: column;
        align-items: center;
      }

      /* ===== MOUSE WIDGET ===== */
      .io-mouse-wrap {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
        padding: 4px;
        border-radius: 14px;
      }

      .io-mouse-wrap.io-hidden {
        display: none;
      }

      .io-mouse-stage {
        position: relative;
        width: calc(74px * var(--io-mouse-scale));
        height: calc(114px * var(--io-mouse-scale));
        filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.42));
        transition: width 0.08s ease, height 0.08s ease;
      }

      .io-mouse-stage.mode-touchpad {
        width: calc(146px * var(--io-mouse-scale));
        height: calc(106px * var(--io-mouse-scale));
      }

      .io-mouse-stage.mode-touchpad .io-mouse-svg {
        display: none;
      }

      .io-touchpad {
        display: none;
        width: 100%;
        height: 100%;
        flex-direction: column;
        border-radius: calc(11px * var(--io-mouse-scale));
        background: var(--io-bg);
        opacity: var(--io-opacity);
        border: 2px solid var(--io-border);
        overflow: hidden;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.14),
          inset 0 -2px 6px rgba(0, 0, 0, 0.35);
      }

      .io-mouse-stage.mode-touchpad .io-touchpad {
        display: flex;
      }

      .io-tp-surface {
        position: relative;
        flex: 1;
        width: 100%;
        background:
          radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.07), transparent 70%),
          rgba(0, 0, 0, 0.14);
        overflow: hidden;
      }

      .io-tp-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }

      .io-tp-buttons {
        display: grid;
        grid-template-columns: 1fr calc(14px * var(--io-mouse-scale)) 1fr;
        height: calc(24px * var(--io-mouse-scale));
        border-top: 1.5px solid var(--io-border);
        background: rgba(0, 0, 0, 0.22);
      }

      .io-tp-btn {
        position: relative;
        transition: background-color 0.07s ease, box-shadow 0.07s ease;
      }

      .io-tp-btn-mid {
        border-left: 1px solid var(--io-border);
        border-right: 1px solid var(--io-border);
        background: rgba(255, 255, 255, 0.03);
      }

      .io-tp-btn.active {
        background: var(--io-accent);
        box-shadow: inset 0 0 10px rgba(255, 255, 255, 0.3), 0 0 10px var(--io-accent);
      }

      .io-mouse-svg {
        width: 100%;
        height: 100%;
        overflow: visible;
        display: block;
      }

      .io-mouse-body {
        fill: var(--io-bg);
        fill-opacity: var(--io-opacity);
        stroke: var(--io-border);
        stroke-width: 2.2;
        transition: stroke 0.12s ease;
      }

      .io-mouse-btn {
        fill: var(--io-bg);
        fill-opacity: var(--io-opacity);
        stroke: var(--io-border);
        stroke-width: 1.8;
        transition: fill 0.06s ease, stroke 0.06s ease, filter 0.08s ease;
      }

      .io-mouse-btn.active {
        fill: var(--io-accent);
        fill-opacity: 0.92;
        stroke: var(--io-accent);
        filter: drop-shadow(0 0 8px var(--io-accent));
      }

      .io-mouse-side {
        fill: var(--io-bg);
        fill-opacity: var(--io-opacity);
        stroke: var(--io-border);
        stroke-width: 1.5;
        transition: fill 0.06s ease, stroke 0.06s ease;
      }

      .io-mouse-side.active {
        fill: var(--io-accent);
        stroke: var(--io-accent);
        filter: drop-shadow(0 0 6px var(--io-accent));
      }

      .io-wheel-well {
        fill: rgba(0, 0, 0, 0.45);
        stroke: var(--io-border);
        stroke-width: 1.6;
        transition: stroke 0.08s ease, fill 0.08s ease;
      }

      .io-wheel-drum {
        fill: rgba(148, 163, 184, 0.22);
        transition: fill 0.08s ease;
      }

      .io-wheel-tread {
        stroke: var(--io-text);
        stroke-opacity: 0.72;
        stroke-width: 2;
        stroke-linecap: round;
      }

      .io-wheel-group.middle-active .io-wheel-well {
        stroke: var(--io-accent);
        stroke-width: 2.6;
        fill: var(--io-accent);
        fill-opacity: 0.92;
        filter: drop-shadow(0 0 10px var(--io-accent));
      }

      .io-wheel-group.middle-active .io-wheel-drum {
        fill: var(--io-accent);
        fill-opacity: 1;
      }

      .io-wheel-group.middle-active .io-wheel-tread {
        stroke: var(--io-bg);
        stroke-opacity: 0.95;
      }

      .io-wheel-ring {
        fill: none;
        stroke: var(--io-accent);
        stroke-width: 2.2;
        opacity: 0;
        transition: opacity 0.08s ease;
      }

      .io-wheel-group.middle-active .io-wheel-ring {
        opacity: 1;
        filter: drop-shadow(0 0 6px var(--io-accent));
      }

      .io-wheel-group.scrolling .io-wheel-well {
        stroke: var(--io-accent);
      }

      .io-wheel-group.scrolling .io-wheel-tread {
        stroke: var(--io-accent);
        stroke-opacity: 1;
      }

      .io-scroll-arrow {
        fill: none;
        stroke: var(--io-accent);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0;
        transition: opacity 0.1s ease, transform 0.1s ease;
      }

      .io-scroll-arrow.active {
        opacity: 1;
        filter: drop-shadow(0 0 5px var(--io-accent));
      }

      /* Mouse movement edge glow */
      .io-edge-stop-0 {
        stop-color: var(--io-accent);
        stop-opacity: 1;
      }

      .io-edge-stop-1 {
        stop-color: var(--io-accent);
        stop-opacity: 0;
      }

      .io-mouse-edge-glow {
        fill: none;
        stroke-width: 4.2;
        stroke-linecap: round;
        opacity: 0;
        pointer-events: none;
        filter: drop-shadow(0 0 6px var(--io-accent));
      }

      /* Mouse palm rest mini-tracker */
      .io-palm-tracker {
        pointer-events: none;
      }

      .io-palm-tracker.io-hidden {
        display: none;
      }

      .io-palm-guide {
        fill: none;
        stroke: var(--io-border);
        stroke-opacity: 0.35;
        stroke-width: 0.9;
        stroke-dasharray: 2.5 3.5;
      }

      .io-palm-trail {
        fill: none;
        stroke: var(--io-accent);
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0;
      }

      .io-palm-halo {
        fill: var(--io-accent);
        opacity: 0;
      }

      .io-palm-dot {
        fill: var(--io-accent);
        opacity: 0;
        filter: drop-shadow(0 0 4px var(--io-accent));
      }

      .io-palm-core {
        fill: #ffffff;
        opacity: 0;
      }

      .io-mouse-action {
        min-height: 20px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: calc(11px * clamp(0.85, var(--io-mouse-scale), 1.35));
        font-weight: 700;
        letter-spacing: 0.04em;
        color: var(--io-text);
        background: var(--io-bg);
        border: 1px solid var(--io-border);
        opacity: 0;
        transform: translateY(3px) scale(0.95);
        transition: opacity 0.12s ease, transform 0.12s ease, border-color 0.12s ease;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      }

      .io-mouse-action.visible {
        opacity: var(--io-opacity);
        transform: translateY(0) scale(1);
        border-color: var(--io-accent);
      }

      .io-mouse-action.io-hidden {
        display: none;
      }

      /* Mouse direct resize handle */
      .io-resize-handle {
        position: absolute;
        right: -4px;
        bottom: -4px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--io-accent);
        border: 2px solid var(--io-bg);
        cursor: nwse-resize;
        opacity: 0;
        transform: scale(0.7);
        transition: opacity 0.15s ease, transform 0.15s ease;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
        z-index: 5;
      }

      .io-container:hover .io-resize-handle,
      .io-resize-handle.active {
        opacity: 0.95;
        transform: scale(1);
      }

      .io-container.io-locked .io-resize-handle {
        display: none;
      }

      /* ===== KEYBOARD WIDGET ===== */
      .io-keys-wrap {
        display: flex;
        align-items: center;
        flex-wrap: nowrap;
        gap: calc(8px * var(--io-key-scale));
        min-height: calc(52px * var(--io-key-scale));
        padding: 4px 2px;
      }

      .io-keys-wrap.io-hidden {
        display: none;
      }

      .io-keycap {
        position: relative;
        display: inline-flex;
        align-items: stretch;
        justify-content: center;
        min-width: calc(50px * var(--io-key-scale));
        height: calc(50px * var(--io-key-scale));
        padding:
          calc(3px * var(--io-key-scale))
          calc(4px * var(--io-key-scale))
          calc(8px * var(--io-key-scale));
        border-radius: calc(9px * var(--io-key-scale));
        background: linear-gradient(
          180deg,
          color-mix(in srgb, var(--io-bg) 82%, #000) 0%,
          color-mix(in srgb, var(--io-bg) 56%, #000) 100%
        );
        border: 1px solid color-mix(in srgb, var(--io-border) 85%, #000);
        opacity: var(--io-opacity);
        box-shadow:
          0 calc(6px * var(--io-key-scale)) calc(14px * var(--io-key-scale)) rgba(0, 0, 0, 0.45),
          0 calc(2px * var(--io-key-scale)) calc(3px * var(--io-key-scale)) rgba(0, 0, 0, 0.55),
          inset 0 1px 0 rgba(255, 255, 255, 0.14),
          inset 0 -2px 3px rgba(0, 0, 0, 0.45);
        will-change: transform, opacity;
        transition:
          border-color 0.07s ease,
          box-shadow 0.07s ease,
          transform 0.06s ease,
          padding-bottom 0.06s ease;
      }

      .io-keycap.key-mod {
        min-width: calc(70px * var(--io-key-scale));
      }

      .io-keycap.key-wide {
        min-width: calc(92px * var(--io-key-scale));
      }

      .io-keycap.key-space {
        min-width: calc(150px * var(--io-key-scale));
      }

      .io-keycap-face {
        position: relative;
        flex: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0 calc(10px * var(--io-key-scale));
        border-radius: calc(6px * var(--io-key-scale));
        background: linear-gradient(
          180deg,
          color-mix(in srgb, var(--io-bg) 88%, #ffffff) 0%,
          var(--io-bg) 44%,
          color-mix(in srgb, var(--io-bg) 90%, #000000) 100%
        );
        color: var(--io-text);
        font-size: calc(15px * var(--io-key-scale));
        font-weight: 700;
        letter-spacing: 0.02em;
        line-height: 1;
        white-space: nowrap;
        text-shadow: 0 1px 1px rgba(0, 0, 0, 0.35);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.22),
          inset 0 -1px 2px rgba(0, 0, 0, 0.35),
          0 1px 1px rgba(0, 0, 0, 0.35);
        transition: background 0.07s ease, color 0.07s ease, box-shadow 0.07s ease;
      }

      /* Subtle tactile homing ridge on F and J keys */
      .io-keycap.key-homing .io-keycap-face::after {
        content: "";
        position: absolute;
        bottom: calc(4px * var(--io-key-scale));
        left: 50%;
        transform: translateX(-50%);
        width: calc(10px * var(--io-key-scale));
        height: calc(2px * var(--io-key-scale));
        border-radius: 999px;
        background: currentColor;
        opacity: 0.45;
      }

      .io-keycap.held {
        border-color: var(--io-accent);
        padding-bottom: calc(4px * var(--io-key-scale));
        transform: translateY(calc(4px * var(--io-key-scale)));
        box-shadow:
          0 2px 6px rgba(0, 0, 0, 0.45),
          0 0 14px color-mix(in srgb, var(--io-accent) 55%, transparent),
          inset 0 0 0 1px color-mix(in srgb, var(--io-accent) 60%, transparent);
      }

      .io-keycap.held .io-keycap-face {
        color: var(--io-accent);
        box-shadow:
          inset 0 1px 2px rgba(0, 0, 0, 0.3),
          inset 0 0 10px color-mix(in srgb, var(--io-accent) 18%, transparent);
      }

      .io-keycap-count {
        position: absolute;
        top: calc(-7px * var(--io-key-scale));
        right: calc(-7px * var(--io-key-scale));
        min-width: calc(20px * var(--io-key-scale));
        height: calc(20px * var(--io-key-scale));
        padding: 0 5px;
        border-radius: 999px;
        background: var(--io-accent);
        color: #0b1120;
        font-size: calc(11px * var(--io-key-scale));
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
      }

      /* Snappy animations */
      @keyframes io-pop-in {
        0% {
          opacity: 0;
          transform: scale(0.62) translateY(8px);
        }
        65% {
          opacity: var(--io-opacity);
          transform: scale(1.06) translateY(-1px);
        }
        100% {
          opacity: var(--io-opacity);
          transform: scale(1) translateY(0);
        }
      }

      @keyframes io-slide-in {
        0% {
          opacity: 0;
          transform: translateY(14px) scale(0.92);
        }
        100% {
          opacity: var(--io-opacity);
          transform: translateY(0) scale(1);
        }
      }

      @keyframes io-bounce-in {
        0% {
          opacity: 0;
          transform: scale(0.5) translateY(14px);
        }
        55% {
          opacity: var(--io-opacity);
          transform: scale(1.12) translateY(-4px);
        }
        80% {
          transform: scale(0.96) translateY(1px);
        }
        100% {
          opacity: var(--io-opacity);
          transform: scale(1) translateY(0);
        }
      }

      @keyframes io-bump {
        0% { transform: scale(1); }
        45% { transform: scale(1.1); }
        100% { transform: scale(1); }
      }

      @keyframes io-fade-out {
        0% {
          opacity: var(--io-opacity);
          transform: scale(1) translateY(0);
        }
        100% {
          opacity: 0;
          transform: scale(0.84) translateY(-6px);
        }
      }

      .io-keycap.anim-pop {
        animation: io-pop-in 125ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
      }

      .io-keycap.anim-slide {
        animation: io-slide-in 115ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      .io-keycap.anim-bounce {
        animation: io-bounce-in 175ms cubic-bezier(0.22, 1.35, 0.36, 1) forwards;
      }

      .io-keycap.anim-bump {
        animation: io-bump 110ms ease-out;
      }

      .io-keycap.leaving {
        animation: io-fade-out 180ms cubic-bezier(0.4, 0, 1, 1) forwards !important;
      }
    `;
  }

  function buildMouseSVG() {
    // Generate enough horizontal tread lines to cover the wheel slot smoothly while wrapping
    let treads = '';
    for (let y = 18; y <= 66; y += WHEEL_TREAD_STEP) {
      treads += `<line class="io-wheel-tread" x1="33.5" y1="${y}" x2="40.5" y2="${y}" />`;
    }

    return `
      <svg class="io-mouse-svg" viewBox="0 0 74 114" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <clipPath id="io-wheel-clip">
            <rect x="31" y="22" width="12" height="24" rx="6" />
          </clipPath>
          <clipPath id="io-palm-clip">
            <path d="M 11 49 L 63 49 L 63 72 C 63 93 52 104 37 104 C 22 104 11 93 11 72 Z" />
          </clipPath>
          <radialGradient id="io-edge-grad" gradientUnits="userSpaceOnUse" cx="37" cy="57" r="36">
            <stop class="io-edge-stop-0" offset="0%" />
            <stop class="io-edge-stop-0" offset="45%" />
            <stop class="io-edge-stop-1" offset="100%" />
          </radialGradient>
          <linearGradient id="io-wheel-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#000" stop-opacity="0.55" />
            <stop offset="28%" stop-color="#000" stop-opacity="0" />
            <stop offset="72%" stop-color="#000" stop-opacity="0" />
            <stop offset="100%" stop-color="#000" stop-opacity="0.6" />
          </linearGradient>
        </defs>

        <!-- Side Buttons (Forward=4, Back=3) -->
        <rect class="io-mouse-side" data-btn="4" x="3.5" y="42" width="4.5" height="14" rx="2.2" />
        <rect class="io-mouse-side" data-btn="3" x="3.5" y="59" width="4.5" height="14" rx="2.2" />

        <!-- Lower Mouse Body -->
        <path class="io-mouse-body"
          d="M 8 46 L 8 72 C 8 96 20 108 37 108 C 54 108 66 96 66 72 L 66 46 Z" />

        <!-- Palm Rest Movement Tracker -->
        <g class="io-palm-tracker" clip-path="url(#io-palm-clip)">
          <line class="io-palm-guide" x1="37" y1="53" x2="37" y2="100" />
          <line class="io-palm-guide" x1="15" y1="76" x2="59" y2="76" />
          <circle class="io-palm-guide" cx="37" cy="76" r="14" />
          <path class="io-palm-trail" d="" />
          <circle class="io-palm-halo" cx="37" cy="76" r="7.5" />
          <circle class="io-palm-dot" cx="37" cy="76" r="3.4" />
          <circle class="io-palm-core" cx="37" cy="76" r="1.4" />
        </g>

        <!-- Left Mouse Button (0) -->
        <path class="io-mouse-btn" data-btn="0"
          d="M 8 46 L 8 34 C 8 15 19 6 35.5 6 L 35.5 46 Z" />

        <!-- Right Mouse Button (2) -->
        <path class="io-mouse-btn" data-btn="2"
          d="M 66 46 L 66 34 C 66 15 55 6 38.5 6 L 38.5 46 Z" />

        <!-- Directional Edge Movement Glow -->
        <path class="io-mouse-edge-glow"
          d="M 37 5.5 C 55 5.5 66.5 15 66.5 34 L 66.5 72 C 66.5 96 54.5 108.5 37 108.5 C 19.5 108.5 7.5 96 7.5 72 L 7.5 34 C 7.5 15 19 5.5 37 5.5 Z"
          stroke="url(#io-edge-grad)" />

        <!-- Scroll Up / Down Indicator Arrows -->
        <path class="io-scroll-arrow" data-arrow="up" d="M 33 17 L 37 12.5 L 41 17" />
        <path class="io-scroll-arrow" data-arrow="down" d="M 33 51 L 37 55.5 L 41 51" />

        <!-- Scroll Wheel + Middle Button (1) -->
        <g class="io-wheel-group" data-btn="1">
          <rect class="io-wheel-ring" x="27.5" y="18.5" width="19" height="31" rx="9.5" />
          <rect class="io-wheel-well" x="30.5" y="21.5" width="13" height="25" rx="6.5" />
          <g clip-path="url(#io-wheel-clip)">
            <rect class="io-wheel-drum" x="31" y="22" width="12" height="24" rx="6" />
            <g class="io-wheel-treads">${treads}</g>
            <rect x="31" y="22" width="12" height="24" rx="6" fill="url(#io-wheel-shade)" />
          </g>
        </g>
      </svg>
    `;
  }

  function createOverlay() {
    if (hostEl) return;

    hostEl = document.createElement('div');
    hostEl.id = 'input-overlay-ext-root';
    hostEl.style.cssText =
      'display:block !important;position:fixed !important;top:0 !important;left:0 !important;width:0 !important;height:0 !important;overflow:visible !important;pointer-events:none !important;z-index:2147483647 !important;margin:0 !important;padding:0 !important;border:0 !important;';

    shadowRoot = hostEl.attachShadow({ mode: 'closed' });

    const styleEl = document.createElement('style');
    styleEl.textContent = buildStyles();
    shadowRoot.appendChild(styleEl);

    containerEl = document.createElement('div');
    containerEl.className = 'io-container layout-mouse-left';
    containerEl.title = 'Drag to move InputOverlay';

    // Mouse / Touchpad widget
    mouseWrapEl = document.createElement('div');
    mouseWrapEl.className = 'io-mouse-wrap';
    mouseWrapEl.innerHTML = `
      <div class="io-mouse-stage">
        ${buildMouseSVG()}
        <div class="io-touchpad">
          <div class="io-tp-surface">
            <canvas class="io-tp-canvas" width="${TP_W}" height="${TP_H}"></canvas>
          </div>
          <div class="io-tp-buttons">
            <div class="io-tp-btn io-tp-btn-left" data-tp-btn="0"></div>
            <div class="io-tp-btn io-tp-btn-mid" data-tp-btn="1"></div>
            <div class="io-tp-btn io-tp-btn-right" data-tp-btn="2"></div>
          </div>
        </div>
        <div class="io-resize-handle" title="Drag to resize"></div>
      </div>
      <div class="io-mouse-action"></div>
    `;

    // Keyboard widget
    keysWrapEl = document.createElement('div');
    keysWrapEl.className = 'io-keys-wrap';

    containerEl.appendChild(mouseWrapEl);
    containerEl.appendChild(keysWrapEl);
    shadowRoot.appendChild(containerEl);

    // Cache SVG & widget refs
    mouseStageEl = mouseWrapEl.querySelector('.io-mouse-stage');
    mouseSvgEl = mouseWrapEl.querySelector('.io-mouse-svg');
    touchpadEl = mouseWrapEl.querySelector('.io-touchpad');
    tpCanvas = mouseWrapEl.querySelector('.io-tp-canvas');
    tpCtx = tpCanvas ? tpCanvas.getContext('2d') : null;
    mouseActionEl = mouseWrapEl.querySelector('.io-mouse-action');
    wheelTreadsGroup = mouseWrapEl.querySelector('.io-wheel-treads');
    scrollUpArrow = mouseWrapEl.querySelector('[data-arrow="up"]');
    scrollDownArrow = mouseWrapEl.querySelector('[data-arrow="down"]');
    edgeGlowEl = mouseWrapEl.querySelector('.io-mouse-edge-glow');
    edgeGradEl = mouseWrapEl.querySelector('#io-edge-grad');
    palmGroupEl = mouseWrapEl.querySelector('.io-palm-tracker');
    palmTrailEl = mouseWrapEl.querySelector('.io-palm-trail');
    palmHaloEl = mouseWrapEl.querySelector('.io-palm-halo');
    palmDotEl = mouseWrapEl.querySelector('.io-palm-dot');
    palmCoreEl = mouseWrapEl.querySelector('.io-palm-core');
    resizeHandleEl = mouseWrapEl.querySelector('.io-resize-handle');

    btnEls = {
      0: mouseWrapEl.querySelector('[data-btn="0"]'),
      1: mouseWrapEl.querySelector('[data-btn="1"]'),
      2: mouseWrapEl.querySelector('[data-btn="2"]'),
      3: mouseWrapEl.querySelector('[data-btn="3"]'),
      4: mouseWrapEl.querySelector('[data-btn="4"]')
    };

    tpBtnEls = {
      0: mouseWrapEl.querySelector('[data-tp-btn="0"]'),
      1: mouseWrapEl.querySelector('[data-tp-btn="1"]'),
      2: mouseWrapEl.querySelector('[data-tp-btn="2"]')
    };

    setupDragAndResize();

    if (!settingsHydrated) containerEl.classList.add('io-hidden');
    (document.documentElement || document.body).appendChild(hostEl);
    applySettingsToDOM();
  }

  function clampPosition(x, y) {
    const rect = containerEl ? containerEl.getBoundingClientRect() : { width: 120, height: 120 };
    const maxX = Math.max(8, window.innerWidth - Math.max(rect.width, 80) - 8);
    const maxY = Math.max(8, window.innerHeight - Math.max(rect.height, 80) - 8);
    return {
      x: Math.min(Math.max(8, x), maxX),
      y: Math.min(Math.max(8, y), maxY)
    };
  }

  function applySettingsToDOM() {
    if (!containerEl) return;

    containerEl.style.setProperty('--io-bg', settings.bgColor);
    containerEl.style.setProperty('--io-text', settings.textColor);
    containerEl.style.setProperty('--io-accent', settings.accentColor);
    containerEl.style.setProperty('--io-border', settings.borderColor);
    containerEl.style.setProperty('--io-opacity', String(settings.opacity));
    containerEl.style.setProperty('--io-key-scale', String(settings.keySize));
    containerEl.style.setProperty('--io-mouse-scale', String(settings.mouseSize));

    containerEl.classList.toggle('io-hidden', !settingsHydrated || !settings.enabled);
    containerEl.classList.toggle('io-locked', !!settings.lockPosition);

    containerEl.classList.remove('layout-mouse-left', 'layout-mouse-right', 'layout-stacked');
    containerEl.classList.add('layout-' + (settings.layout || 'mouse-left'));

    mouseWrapEl.classList.toggle('io-hidden', !settings.showMouse);
    if (mouseStageEl) {
      const isPad = settings.pointerDevice === 'touchpad';
      mouseStageEl.classList.toggle('mode-touchpad', isPad);
      if (isPad) scheduleTouchpadRender();
    }
    const motionStyle = settings.mouseMotionStyle || 'palm';
    if (palmGroupEl) {
      palmGroupEl.classList.toggle('io-hidden', motionStyle !== 'palm' && motionStyle !== 'both');
    }
    if (edgeGlowEl && motionStyle !== 'edge' && motionStyle !== 'both') {
      edgeGlowEl.style.opacity = '0';
    }
    keysWrapEl.classList.toggle('io-hidden', !settings.showKeyboard);
    mouseActionEl.classList.toggle('io-hidden', !settings.showMouseLabels);

    // Position
    let x = settings.position && typeof settings.position.x === 'number' ? settings.position.x : 32;
    let y =
      settings.position && typeof settings.position.y === 'number'
        ? settings.position.y
        : Math.max(24, window.innerHeight - 175);

    const clamped = clampPosition(x, y);
    containerEl.style.left = clamped.x + 'px';
    containerEl.style.top = clamped.y + 'px';
  }

  function persistPartialSettings(partial) {
    settings = Defaults.mergeSettings(Object.assign({}, settings, partial));
    if (hasChromeStorage) {
      chrome.storage.sync.set(partial);
    }
  }

  function setupDragAndResize() {
    // Drag to move overlay
    containerEl.addEventListener('pointerdown', (e) => {
      if (settings.lockPosition) return;
      if (e.target === resizeHandleEl) return;
      if (e.button !== 0) return;

      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      const rect = containerEl.getBoundingClientRect();
      startPosX = rect.left;
      startPosY = rect.top;

      containerEl.classList.add('io-dragging');
      try {
        containerEl.setPointerCapture(e.pointerId);
      } catch (_) {}
      e.preventDefault();
    });

    containerEl.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      const clamped = clampPosition(startPosX + dx, startPosY + dy);
      containerEl.style.left = clamped.x + 'px';
      containerEl.style.top = clamped.y + 'px';
    });

    const finishDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      containerEl.classList.remove('io-dragging');
      try {
        if (e && e.pointerId != null) containerEl.releasePointerCapture(e.pointerId);
      } catch (_) {}
      const rect = containerEl.getBoundingClientRect();
      persistPartialSettings({
        position: { x: Math.round(rect.left), y: Math.round(rect.top) }
      });
    };

    containerEl.addEventListener('pointerup', finishDrag);
    containerEl.addEventListener('pointercancel', finishDrag);

    // Direct mouse resize handle
    resizeHandleEl.addEventListener('pointerdown', (e) => {
      if (settings.lockPosition) return;
      if (e.button !== 0) return;

      isResizingMouse = true;
      resizeStartX = e.clientX;
      resizeStartY = e.clientY;
      resizeStartSize = settings.mouseSize || 1.0;
      resizeHandleEl.classList.add('active');
      try {
        resizeHandleEl.setPointerCapture(e.pointerId);
      } catch (_) {}
      e.stopPropagation();
      e.preventDefault();
    });

    resizeHandleEl.addEventListener('pointermove', (e) => {
      if (!isResizingMouse) return;
      const delta = ((e.clientX - resizeStartX) + (e.clientY - resizeStartY)) / 150;
      const nextSize = Math.round(Math.min(2.2, Math.max(0.5, resizeStartSize + delta)) * 20) / 20;
      settings.mouseSize = nextSize;
      containerEl.style.setProperty('--io-mouse-scale', String(nextSize));
    });

    const finishResize = (e) => {
      if (!isResizingMouse) return;
      isResizingMouse = false;
      resizeHandleEl.classList.remove('active');
      try {
        if (e && e.pointerId != null) resizeHandleEl.releasePointerCapture(e.pointerId);
      } catch (_) {}
      persistPartialSettings({ mouseSize: settings.mouseSize });
    };

    resizeHandleEl.addEventListener('pointerup', finishResize);
    resizeHandleEl.addEventListener('pointercancel', finishResize);
  }

  // ===== KEYBOARD LOGIC =====
  function removeKeyCap(item) {
    if (!item || item.removed) return;
    item.removed = true;
    if (item.timer) {
      clearTimeout(item.timer);
      item.timer = null;
    }
    item.el.classList.add('leaving');
    setTimeout(() => {
      if (item.el && item.el.parentNode) {
        item.el.parentNode.removeChild(item.el);
      }
      const idx = activeKeyCaps.indexOf(item);
      if (idx !== -1) activeKeyCaps.splice(idx, 1);
    }, 185);
  }

  function scheduleKeyCapRemoval(item) {
    if (item.timer) clearTimeout(item.timer);
    item.timer = setTimeout(() => {
      if (!item.held) {
        removeKeyCap(item);
      }
    }, Math.max(300, settings.keyDurationMs || 1400));
  }

  function clearAllKeyCapsImmediately() {
    while (activeKeyCaps.length > 0) {
      const cap = activeKeyCaps.pop();
      if (cap.timer) clearTimeout(cap.timer);
      if (cap.el && cap.el.parentNode) {
        cap.el.parentNode.removeChild(cap.el);
      }
      cap.removed = true;
    }
    heldKeys.clear();
  }

  function enforceMaxKeys() {
    const maxKeys = settings.singleKeyMode ? 1 : Math.max(1, settings.maxVisibleKeys || 6);
    while (activeKeyCaps.length > maxKeys) {
      // In single-key mode, always keep only the newest keycap
      const candidate = settings.singleKeyMode
        ? activeKeyCaps[0]
        : activeKeyCaps.find((k) => !k.held && !k.removed) || activeKeyCaps[0];
      if (!candidate) break;
      const idx = activeKeyCaps.indexOf(candidate);
      if (idx !== -1) activeKeyCaps.splice(idx, 1);
      if (candidate.timer) clearTimeout(candidate.timer);
      if (candidate.el && candidate.el.parentNode) {
        candidate.el.parentNode.removeChild(candidate.el);
      }
      if (heldKeys.get(candidate.code) === candidate) {
        heldKeys.delete(candidate.code);
      }
      candidate.removed = true;
    }
  }

  // Whole tokens only, so "search", "email", and "card" layout classes still show keys.
  const SENSITIVE_FIELD_RE =
    /password|passwd|passcode|one[\s_-]?time(?:[\s_-]?code)?|(?:^|[^a-z0-9])otp(?:[^a-z0-9]|$)|totp|(?:^|[^a-z0-9])2fa(?:[^a-z0-9]|$)|(?:^|[^a-z0-9])mfa(?:[^a-z0-9]|$)|verification[\s_-]?code|auth(?:entication)?[\s_-]?code|security[\s_-]?code|(?:^|[^a-z0-9])cvv(?:[^a-z0-9]|$)|(?:^|[^a-z0-9])cvc(?:[^a-z0-9]|$)|(?:^|[^a-z0-9])csc(?:[^a-z0-9]|$)|card[\s_-]?number|cardnumber|credit[\s_-]?card|card[\s_-]?holder|name[\s_-]?on[\s_-]?card|(?:^|[^a-z0-9])cc[\s_-]?(?:number|num|name|exp|csc|cvc|cvv)(?:[^a-z0-9]|$)|(?:^|[^a-z0-9])pin(?:[^a-z0-9]|$)/i;

  function attrsLookSensitive(el) {
    if (!el || !el.getAttribute) return false;
    const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
    if (ac.includes('password') || ac.includes('one-time-code') || ac.includes('cc-')) return true;
    const blob = [
      el.getAttribute('name'),
      el.getAttribute('id'),
      el.getAttribute('placeholder'),
      el.getAttribute('aria-label')
    ]
      .filter(Boolean)
      .join(' ');
    return SENSITIVE_FIELD_RE.test(blob);
  }

  function controlIsSensitive(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === 'INPUT') {
      if ((el.type || '').toLowerCase() === 'password') return true;
      return attrsLookSensitive(el);
    }
    if (tag === 'TEXTAREA') return attrsLookSensitive(el);
    if (el.isContentEditable) return attrsLookSensitive(el);
    return false;
  }

  function isSensitiveField(target) {
    const walk = (start) => {
      let el = start && start.nodeType === 1 ? start : start && start.parentElement;
      let hops = 0;
      let editable = null;
      while (el && hops < 10 && el !== document.body && el !== document.documentElement) {
        if (controlIsSensitive(el)) return true;
        if (el.isContentEditable) editable = el;
        el = el.parentElement;
        hops++;
      }
      // Contenteditable sitting inside a password, OTP, or card wrapper.
      let wrap = editable && editable.parentElement;
      for (let i = 0; i < 3 && wrap && wrap !== document.body; i++) {
        if (attrsLookSensitive(wrap)) return true;
        wrap = wrap.parentElement;
      }
      return false;
    };

    if (walk(target)) return true;

    let active = document.activeElement;
    while (active) {
      if (walk(active)) return true;
      active = active.shadowRoot ? active.shadowRoot.activeElement : null;
    }
    return false;
  }

  function handleKeyDown(e) {
    if (!settings.enabled || !settings.showKeyboard) return;
    if (!e.fromFrame && settings.hideInPasswordFields && isSensitiveField(e.target)) return;

    const code = e.code || e.key;
    const label = Defaults.resolveKeyLabel(e.code, e.key, settings.customKeyLabels);

    // If key is already held (OS auto-repeat), keep it glowing without duplicating
    if (heldKeys.has(code)) {
      const existing = heldKeys.get(code);
      if (existing && existing.el && !existing.removed) {
        if (existing.timer) clearTimeout(existing.timer);
        return;
      }
    }

    // If the most recent visible keycap is the exact same key (quick double/triple tap), bump counter
    const lastCap = activeKeyCaps[activeKeyCaps.length - 1];
    if (lastCap && !lastCap.removed && lastCap.code === code && !lastCap.held) {
      lastCap.count += 1;
      lastCap.held = true;
      if (lastCap.timer) {
        clearTimeout(lastCap.timer);
        lastCap.timer = null;
      }
      if (settings.showHeldIndicator) {
        lastCap.el.classList.add('held');
      }
      let badge = lastCap.el.querySelector('.io-keycap-count');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'io-keycap-count';
        lastCap.el.appendChild(badge);
      }
      badge.textContent = '×' + lastCap.count;

      // Re-trigger bump animation
      lastCap.el.classList.remove('anim-bump');
      void lastCap.el.offsetWidth;
      lastCap.el.classList.add('anim-bump');

      heldKeys.set(code, lastCap);
      return;
    }

    // In single-key mode, immediately clear any previous keycaps before showing the new key
    if (settings.singleKeyMode) {
      clearAllKeyCapsImmediately();
    }

    // Create a fresh keycap with realistic 3D sculpted face & keyboard proportions
    const el = document.createElement('div');
    const animClass = 'anim-' + (settings.animationStyle || 'pop');
    let sizeClass = '';
    if (code === 'Space') {
      sizeClass = ' key-space';
    } else if (
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'Enter' ||
      code === 'NumpadEnter' ||
      code === 'Backspace'
    ) {
      sizeClass = ' key-wide';
    } else if (
      code === 'ControlLeft' ||
      code === 'ControlRight' ||
      code === 'AltLeft' ||
      code === 'AltRight' ||
      code === 'MetaLeft' ||
      code === 'MetaRight' ||
      code === 'Tab' ||
      code === 'CapsLock'
    ) {
      sizeClass = ' key-mod';
    } else if (code === 'KeyF' || code === 'KeyJ') {
      sizeClass = ' key-homing';
    }

    el.className = 'io-keycap ' + animClass + sizeClass + (settings.showHeldIndicator ? ' held' : '');

    const faceEl = document.createElement('span');
    faceEl.className = 'io-keycap-face';
    faceEl.textContent = label;
    el.appendChild(faceEl);

    const item = {
      id: ++keyCapSeq,
      code,
      label,
      el,
      timer: null,
      held: true,
      count: 1,
      removed: false
    };

    keysWrapEl.appendChild(el);
    activeKeyCaps.push(item);
    heldKeys.set(code, item);
    enforceMaxKeys();
  }

  function handleKeyUp(e) {
    const code = e.code || e.key;
    const item = heldKeys.get(code);
    if (!item) return;

    heldKeys.delete(code);
    item.held = false;
    item.el.classList.remove('held');
    scheduleKeyCapRemoval(item);
  }

  // ===== MOUSE LOGIC =====
  const MOUSE_BUTTON_NAMES = {
    0: 'LMB',
    1: 'MMB',
    2: 'RMB',
    3: 'BACK',
    4: 'FWD'
  };

  function showMouseActionText(text, sticky) {
    if (!mouseActionEl || !settings.showMouseLabels) return;
    if (mouseLabelTimer) {
      clearTimeout(mouseLabelTimer);
      mouseLabelTimer = null;
    }
    mouseActionEl.textContent = text;
    mouseActionEl.classList.add('visible');

    if (!sticky) {
      mouseLabelTimer = setTimeout(() => {
        if (heldMouseButtons.size === 0) {
          mouseActionEl.classList.remove('visible');
        } else {
          updateHeldMouseLabel();
        }
      }, 650);
    }
  }

  function updateHeldMouseLabel() {
    if (heldMouseButtons.size === 0) {
      if (mouseLabelTimer) clearTimeout(mouseLabelTimer);
      mouseLabelTimer = setTimeout(() => {
        if (heldMouseButtons.size === 0 && mouseActionEl) {
          mouseActionEl.classList.remove('visible');
        }
      }, 420);
      return;
    }
    const labels = Array.from(heldMouseButtons).map((b) => MOUSE_BUTTON_NAMES[b] || 'BTN ' + b);
    showMouseActionText(labels.join(' + '), true);
  }

  function setMouseButtonState(button, active) {
    const el = btnEls[button];
    if (el) {
      if (button === 1) {
        el.classList.toggle('middle-active', active);
      } else {
        el.classList.toggle('active', active);
      }
    }
    const tpEl = tpBtnEls[button];
    if (tpEl) {
      tpEl.classList.toggle('active', active);
    }
  }

  function triggerMouseButtonDown(button) {
    if (!settings.enabled || !settings.showMouse) return;
    if (typeof button !== 'number' || button < 0) return;

    if (mouseReleaseTimers.has(button)) {
      clearTimeout(mouseReleaseTimers.get(button));
      mouseReleaseTimers.delete(button);
    }

    const alreadyHeld = heldMouseButtons.has(button);
    const now = performance.now();
    if (!alreadyHeld) {
      mouseDownAt.set(button, now);
    }
    mouseDownHandledAt.set(button, now);

    heldMouseButtons.add(button);
    setMouseButtonState(button, true);
    updateHeldMouseLabel();

    // pointerdown and mousedown both reach here for one click; draw the gesture once
    if (!alreadyHeld && settings.pointerDevice === 'touchpad') {
      if (button === 1) {
        // 3-finger tap / middle click visual on touchpad
        tpGesture = {
          type: 'three',
          x: tpCursor.x,
          y: tpCursor.y,
          t: now,
          lastEvent: now
        };
        showMouseActionText('3-FINGER / MMB', false);
      } else {
        tpRipples.push({
          x: tpCursor.x,
          y: tpCursor.y,
          t: now,
          maxR: button === 2 ? 26 : 20
        });
      }
      scheduleTouchpadRender();
    }
  }

  function triggerMouseButtonUp(button) {
    if (typeof button !== 'number' || button < 0) return;
    // Stamp releases too, so a long press still suppresses the matching auxclick.
    mouseDownHandledAt.set(button, performance.now());
    if (!heldMouseButtons.has(button)) return;

    const downTime = mouseDownAt.get(button) || 0;
    const elapsed = performance.now() - downTime;
    const remaining = Math.max(0, MIN_CLICK_FLASH_MS - elapsed);

    const finalizeRelease = () => {
      mouseReleaseTimers.delete(button);
      heldMouseButtons.delete(button);
      mouseDownAt.delete(button);
      setMouseButtonState(button, false);
      updateHeldMouseLabel();
    };

    if (remaining > 10) {
      if (mouseReleaseTimers.has(button)) {
        clearTimeout(mouseReleaseTimers.get(button));
      }
      mouseReleaseTimers.set(button, setTimeout(finalizeRelease, remaining));
    } else {
      finalizeRelease();
    }
  }

  function handleMouseDown(e) {
    triggerMouseButtonDown(e.button);
  }

  function handleMouseUp(e) {
    triggerMouseButtonUp(e.button);
  }

  function noteScreenOffset(e) {
    if (!e || e.fromFrame) return;
    if (typeof e.screenX !== 'number' || typeof e.clientX !== 'number') return;
    mouseScreenOffset = { x: e.screenX - e.clientX, y: e.screenY - e.clientY };
  }

  function viewportFromScreen(screenX, screenY) {
    if (mouseScreenOffset) {
      return { x: screenX - mouseScreenOffset.x, y: screenY - mouseScreenOffset.y };
    }
    return { x: screenX - window.screenX, y: screenY - window.screenY };
  }

  function handlePointerDown(e) {
    noteScreenOffset(e);
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    triggerMouseButtonDown(e.button);
  }

  function handlePointerUp(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    triggerMouseButtonUp(e.button);
  }

  function handleAuxClick(e) {
    // Fallback for middle/side clicks if autoscroll interfered with pointerdown/mousedown.
    // Skip when pointer/mouse down already handled this click, or the button flashes twice.
    if (!settings.enabled || !settings.showMouse) return;
    if (e.button !== 1 && e.button !== 3 && e.button !== 4) return;
    const last = mouseDownHandledAt.get(e.button) || 0;
    if (performance.now() - last < 800) return;
    if (!heldMouseButtons.has(e.button)) {
      triggerMouseButtonDown(e.button);
      triggerMouseButtonUp(e.button);
    }
  }

  // ===== TOUCHPAD RENDERER & GESTURE VISUALIZER =====
  function mapClientToPad(clientX, clientY) {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const padX = Math.min(TP_W - 14, Math.max(14, (clientX / vw) * TP_W));
    const padY = Math.min(TP_H - 14, Math.max(14, (clientY / vh) * TP_H));
    return { x: padX, y: padY };
  }

  function scheduleTouchpadRender() {
    if (!tpRafId && settings.pointerDevice === 'touchpad') {
      tpRafId = requestAnimationFrame(renderTouchpadFrame);
    }
  }

  function drawFingerDot(ctx, x, y, radius, alpha, accent, label) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Soft outer glow
    const grad = ctx.createRadialGradient(x, y, 1, x, y, radius * 2.2);
    grad.addColorStop(0, accent);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Solid core fingertip
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright center
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - radius - 5);
    }
    ctx.restore();
  }

  function drawTrailPoints(ctx, points, now, maxAge, accent, width) {
    if (points.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const age = now - p1.t;
      const life = Math.max(0, 1 - age / maxAge);
      if (life <= 0) continue;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = life * 0.72;
      ctx.lineWidth = Math.max(1.5, width * life);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderTouchpadFrame(now) {
    tpRafId = null;
    if (!tpCtx || settings.pointerDevice !== 'touchpad') return;

    const accent = settings.accentColor || '#38bdf8';
    const TRAIL_MAX_AGE = 520;
    const RIPPLE_MAX_AGE = 360;

    tpCtx.clearRect(0, 0, TP_W, TP_H);

    // Subtle surface corner guides
    tpCtx.save();
    tpCtx.strokeStyle = settings.borderColor || '#334155';
    tpCtx.globalAlpha = 0.25;
    tpCtx.lineWidth = 1;
    tpCtx.setLineDash([4, 6]);
    tpCtx.beginPath();
    tpCtx.moveTo(TP_W / 2, 12);
    tpCtx.lineTo(TP_W / 2, TP_H - 12);
    tpCtx.moveTo(12, TP_H / 2);
    tpCtx.lineTo(TP_W - 12, TP_H / 2);
    tpCtx.stroke();
    tpCtx.restore();

    let needsMoreFrames = false;

    // Prune & draw single-finger trail
    while (tpTrail.length > 0 && now - tpTrail[0].t > TRAIL_MAX_AGE) {
      tpTrail.shift();
    }
    if (tpTrail.length > 1) {
      drawTrailPoints(tpCtx, tpTrail, now, TRAIL_MAX_AGE, accent, 5.5);
      needsMoreFrames = true;
    }

    // Draw click/tap ripples
    for (let i = tpRipples.length - 1; i >= 0; i--) {
      const r = tpRipples[i];
      const progress = (now - r.t) / RIPPLE_MAX_AGE;
      if (progress >= 1) {
        tpRipples.splice(i, 1);
        continue;
      }
      needsMoreFrames = true;
      tpCtx.save();
      tpCtx.strokeStyle = accent;
      tpCtx.globalAlpha = (1 - progress) * 0.85;
      tpCtx.lineWidth = 2.4;
      tpCtx.beginPath();
      tpCtx.arc(r.x, r.y, 6 + progress * r.maxR, 0, Math.PI * 2);
      tpCtx.stroke();
      tpCtx.restore();
    }

    // Draw real multi-touch fingers (touchscreen support: 1, 2, 3+ fingers)
    if (tpActiveTouches.size > 0) {
      needsMoreFrames = true;
      for (const [, touch] of tpActiveTouches.entries()) {
        while (touch.trail.length > 0 && now - touch.trail[0].t > TRAIL_MAX_AGE) {
          touch.trail.shift();
        }
        drawTrailPoints(tpCtx, touch.trail, now, TRAIL_MAX_AGE, accent, 5);
        drawFingerDot(tpCtx, touch.x, touch.y, 7.5, 0.95, accent);
      }
    }

    // Draw active synthetic touchpad gestures (2-finger scroll, pinch-zoom, 3-finger tap)
    if (tpGesture) {
      const age = now - tpGesture.lastEvent;
      const duration = tpGesture.type === 'three' ? 420 : 380;
      if (age > duration) {
        tpGesture = null;
      } else {
        needsMoreFrames = true;
        const alpha = Math.max(0, 1 - Math.max(0, age - 140) / (duration - 140));

        if (tpGesture.type === 'scroll') {
          // Two parallel fingers gliding in scroll direction
          const cx = TP_W / 2 + tpGesture.ox;
          const cy = TP_H / 2 + tpGesture.oy;
          const sep = 17;
          const f1x = cx - sep;
          const f2x = cx + sep;

          // Twin motion trails behind each finger
          tpCtx.save();
          tpCtx.strokeStyle = accent;
          tpCtx.globalAlpha = alpha * 0.55;
          tpCtx.lineWidth = 4;
          tpCtx.lineCap = 'round';
          tpCtx.beginPath();
          tpCtx.moveTo(f1x, cy);
          tpCtx.lineTo(f1x - tpGesture.vx * 5, cy - tpGesture.vy * 5);
          tpCtx.moveTo(f2x, cy);
          tpCtx.lineTo(f2x - tpGesture.vx * 5, cy - tpGesture.vy * 5);
          tpCtx.stroke();
          tpCtx.restore();

          drawFingerDot(tpCtx, f1x, cy, 7.5, alpha, accent);
          drawFingerDot(tpCtx, f2x, cy, 7.5, alpha, accent);

          // Gentle drift back toward center
          tpGesture.ox *= 0.9;
          tpGesture.oy *= 0.9;
        } else if (tpGesture.type === 'pinch') {
          // Two diagonal fingers pinching in or spreading out
          const cx = TP_W / 2;
          const cy = TP_H / 2;
          const dist = tpGesture.spread; // 16..56
          const dx = dist * 0.82;
          const dy = dist * 0.56;

          const f1x = cx - dx;
          const f1y = cy + dy;
          const f2x = cx + dx;
          const f2y = cy - dy;

          // Dashed pinch axis line
          tpCtx.save();
          tpCtx.strokeStyle = accent;
          tpCtx.globalAlpha = alpha * 0.65;
          tpCtx.lineWidth = 2;
          tpCtx.setLineDash([4, 4]);
          tpCtx.beginPath();
          tpCtx.moveTo(f1x, f1y);
          tpCtx.lineTo(f2x, f2y);
          tpCtx.stroke();
          tpCtx.restore();

          drawFingerDot(tpCtx, f1x, f1y, 7.5, alpha, accent);
          drawFingerDot(tpCtx, f2x, f2y, 7.5, alpha, accent);
        } else if (tpGesture.type === 'three') {
          // Three fingertip dots in a natural ergonomic arc
          const cx = Math.min(TP_W - 44, Math.max(44, tpGesture.x));
          const cy = Math.min(TP_H - 34, Math.max(38, tpGesture.y));
          const pts = [
            { x: cx - 26, y: cy + 5 },
            { x: cx, y: cy - 6 },
            { x: cx + 26, y: cy + 5 }
          ];
          pts.forEach((p) => drawFingerDot(tpCtx, p.x, p.y, 7.5, alpha, accent));
        }
      }
    }

    // Draw primary cursor finger dot when moving recently or holding click
    const cursorAge = now - tpCursor.lastMove;
    if (tpActiveTouches.size === 0 && !tpGesture && (cursorAge < 900 || heldMouseButtons.size > 0)) {
      const alpha =
        heldMouseButtons.size > 0
          ? 0.95
          : Math.max(0, 1 - Math.max(0, cursorAge - 350) / 550);
      if (alpha > 0.02) {
        drawFingerDot(tpCtx, tpCursor.x, tpCursor.y, heldMouseButtons.size > 0 ? 8 : 6.5, alpha, accent);
        needsMoreFrames = true;
      }
    }

    if (needsMoreFrames) {
      tpRafId = requestAnimationFrame(renderTouchpadFrame);
    }
  }

  // ===== DESKTOP MOUSE MOVEMENT VISUALIZER (EDGE GLOW + PALM REST TRACKER) =====
  function scheduleMouseMotionFrame() {
    if (!mouseMotion.rafId && settings.pointerDevice !== 'touchpad') {
      mouseMotion.rafId = requestAnimationFrame(stepMouseMotion);
    }
  }

  function stepMouseMotion(now) {
    mouseMotion.rafId = null;
    if (settings.pointerDevice === 'touchpad') return;

    const style = settings.mouseMotionStyle || 'palm';
    const showEdge = style === 'edge' || style === 'both';
    const showPalm = style === 'palm' || style === 'both';
    let needsMore = false;

    // 1. Directional Edge Glow
    if (showEdge && edgeGlowEl && edgeGradEl) {
      if (mouseMotion.intensity > 0.02) {
        const cx = 37 + Math.cos(mouseMotion.angle) * 31;
        const cy = 57 + Math.sin(mouseMotion.angle) * 51;
        edgeGradEl.setAttribute('cx', cx.toFixed(1));
        edgeGradEl.setAttribute('cy', cy.toFixed(1));
        edgeGlowEl.style.opacity = Math.min(1, mouseMotion.intensity).toFixed(2);
        mouseMotion.intensity *= 0.87;
        mouseMotion.vx *= 0.85;
        mouseMotion.vy *= 0.85;
        needsMore = true;
      } else {
        mouseMotion.intensity = 0;
        edgeGlowEl.style.opacity = '0';
      }
    } else if (edgeGlowEl) {
      edgeGlowEl.style.opacity = '0';
    }

    // 2. Palm Rest Mini-Tracker (like touchpad inside the palm rest)
    if (showPalm && palmTrailEl && palmDotEl && palmHaloEl && palmCoreEl) {
      const TRAIL_AGE = 460;
      while (mouseMotion.palmTrail.length > 0 && now - mouseMotion.palmTrail[0].t > TRAIL_AGE) {
        mouseMotion.palmTrail.shift();
      }

      if (mouseMotion.palmTrail.length >= 2) {
        const d = mouseMotion.palmTrail
          .map((p, idx) => (idx === 0 ? 'M ' : 'L ') + p.x.toFixed(1) + ' ' + p.y.toFixed(1))
          .join(' ');
        palmTrailEl.setAttribute('d', d);
        const newestAge = now - mouseMotion.palmTrail[mouseMotion.palmTrail.length - 1].t;
        const trailAlpha = Math.max(0, 1 - newestAge / TRAIL_AGE) * 0.72;
        palmTrailEl.style.opacity = trailAlpha.toFixed(2);
        needsMore = true;
      } else {
        palmTrailEl.style.opacity = '0';
      }

      const age = now - mouseMotion.palmLastMove;
      const dotAlpha = Math.max(0, 1 - Math.max(0, age - 280) / 520);
      if (dotAlpha > 0.02) {
        const px = mouseMotion.palmX.toFixed(1);
        const py = mouseMotion.palmY.toFixed(1);
        palmHaloEl.setAttribute('cx', px);
        palmHaloEl.setAttribute('cy', py);
        palmDotEl.setAttribute('cx', px);
        palmDotEl.setAttribute('cy', py);
        palmCoreEl.setAttribute('cx', px);
        palmCoreEl.setAttribute('cy', py);

        palmHaloEl.style.opacity = (dotAlpha * 0.25).toFixed(2);
        palmDotEl.style.opacity = (dotAlpha * 0.95).toFixed(2);
        palmCoreEl.style.opacity = (dotAlpha * 0.9).toFixed(2);
        needsMore = true;
      } else {
        palmHaloEl.style.opacity = '0';
        palmDotEl.style.opacity = '0';
        palmCoreEl.style.opacity = '0';
      }
    }

    if (needsMore) {
      mouseMotion.rafId = requestAnimationFrame(stepMouseMotion);
    }
  }

  function handlePointerMove(e) {
    noteScreenOffset(e);
    if (!settings.enabled || !settings.showMouse) return;
    if (e.pointerType === 'touch') return;

    const now = performance.now();

    if (settings.pointerDevice === 'touchpad') {
      const pt = mapClientToPad(e.clientX, e.clientY);

      tpCursor.x = pt.x;
      tpCursor.y = pt.y;
      tpCursor.active = true;
      tpCursor.lastMove = now;

      const last = tpTrail[tpTrail.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 2.5) {
        tpTrail.push({ x: pt.x, y: pt.y, t: now });
        if (tpTrail.length > 48) tpTrail.shift();
      }

      scheduleTouchpadRender();
      return;
    }

    // Desktop Mouse mode: Edge Glow & Palm Rest Tracker
    const style = settings.mouseMotionStyle || 'palm';
    if (style === 'off') return;

    if (mouseMotion.lastX !== null && mouseMotion.lastY !== null) {
      const dx = e.clientX - mouseMotion.lastX;
      const dy = e.clientY - mouseMotion.lastY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.5) {
        mouseMotion.vx = mouseMotion.vx * 0.55 + dx * 0.45;
        mouseMotion.vy = mouseMotion.vy * 0.55 + dy * 0.45;
        mouseMotion.angle = Math.atan2(mouseMotion.vy, mouseMotion.vx);
        mouseMotion.intensity = Math.min(1, Math.max(mouseMotion.intensity, 0.35 + dist / 18));
      }
    }
    mouseMotion.lastX = e.clientX;
    mouseMotion.lastY = e.clientY;

    // Map viewport cursor into the palm rest area (x: 15..59, y: 53..99)
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const px = 15 + (e.clientX / vw) * 44;
    const py = 53 + (e.clientY / vh) * 46;
    mouseMotion.palmX = Math.min(59, Math.max(15, px));
    mouseMotion.palmY = Math.min(99, Math.max(53, py));
    mouseMotion.palmLastMove = now;

    const lastPalm = mouseMotion.palmTrail[mouseMotion.palmTrail.length - 1];
    if (!lastPalm || Math.hypot(mouseMotion.palmX - lastPalm.x, mouseMotion.palmY - lastPalm.y) >= 1.4) {
      mouseMotion.palmTrail.push({ x: mouseMotion.palmX, y: mouseMotion.palmY, t: now });
      if (mouseMotion.palmTrail.length > 28) mouseMotion.palmTrail.shift();
    }

    scheduleMouseMotionFrame();
  }

  function handleTouchUpdate(e) {
    if (!settings.enabled || !settings.showMouse || settings.pointerDevice !== 'touchpad') return;
    const now = performance.now();
    const seen = new Set();

    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      seen.add(t.identifier);
      const pt = mapClientToPad(t.clientX, t.clientY);
      let rec = tpActiveTouches.get(t.identifier);
      if (!rec) {
        rec = { x: pt.x, y: pt.y, trail: [{ x: pt.x, y: pt.y, t: now }] };
        tpActiveTouches.set(t.identifier, rec);
      } else {
        rec.x = pt.x;
        rec.y = pt.y;
        rec.trail.push({ x: pt.x, y: pt.y, t: now });
        if (rec.trail.length > 36) rec.trail.shift();
      }
    }

    for (const id of Array.from(tpActiveTouches.keys())) {
      if (!seen.has(id)) tpActiveTouches.delete(id);
    }

    if (e.touches.length >= 2) {
      showMouseActionText(e.touches.length + '-FINGER TOUCH', true);
    } else if (e.touches.length === 0) {
      updateHeldMouseLabel();
    }

    scheduleTouchpadRender();
  }

  // ===== ANIMATED TURNING SCROLL WHEEL =====
  function stepWheelAnimation() {
    wheelOffset = (wheelOffset + wheelVelocity) % WHEEL_TREAD_STEP;
    if (wheelOffset < 0) wheelOffset += WHEEL_TREAD_STEP;

    if (wheelTreadsGroup) {
      wheelTreadsGroup.setAttribute('transform', `translate(0, ${wheelOffset.toFixed(2)})`);
    }

    // Smooth rotational friction
    wheelVelocity *= 0.86;

    if (Math.abs(wheelVelocity) > 0.08) {
      wheelRafId = requestAnimationFrame(stepWheelAnimation);
    } else {
      wheelVelocity = 0;
      wheelRafId = null;
    }
  }

  function handleWheel(e) {
    if (!settings.enabled || !settings.showMouse) return;

    // Touchpad mode: pinch-to-zoom (ctrlKey + wheel) & 2-finger scroll
    if (settings.pointerDevice === 'touchpad') {
      const now = performance.now();
      if (e.ctrlKey) {
        // Pinch-to-zoom on laptop trackpads fires wheel with ctrlKey=true
        const zoomingIn = e.deltaY < 0;
        const prevSpread = tpGesture && tpGesture.type === 'pinch' ? tpGesture.spread : 34;
        const delta = Math.min(10, Math.max(2.5, Math.abs(e.deltaY) * 0.35)) * (zoomingIn ? 1 : -1);
        const nextSpread = Math.min(58, Math.max(14, prevSpread + delta));

        tpGesture = {
          type: 'pinch',
          spread: nextSpread,
          dir: zoomingIn ? 1 : -1,
          t: now,
          lastEvent: now
        };
        showMouseActionText(zoomingIn ? 'PINCH ZOOM +' : 'PINCH ZOOM −', false);
        scheduleTouchpadRender();
        return;
      }

      const dx = e.deltaX || 0;
      const dy = e.deltaY || 0;
      if (dx === 0 && dy === 0) return;

      const vx = Math.max(-5, Math.min(5, dx / 18));
      const vy = Math.max(-5, Math.min(5, dy / 18));
      const prevOx = tpGesture && tpGesture.type === 'scroll' ? tpGesture.ox : 0;
      const prevOy = tpGesture && tpGesture.type === 'scroll' ? tpGesture.oy : 0;

      tpGesture = {
        type: 'scroll',
        ox: Math.max(-42, Math.min(42, prevOx + vx * 2.2)),
        oy: Math.max(-34, Math.min(34, prevOy + vy * 2.2)),
        vx,
        vy,
        t: now,
        lastEvent: now
      };

      const label =
        Math.abs(dy) >= Math.abs(dx)
          ? dy < 0
            ? '2-FINGER ↑'
            : '2-FINGER ↓'
          : dx < 0
            ? '2-FINGER ←'
            : '2-FINGER →';
      showMouseActionText(label, false);
      scheduleTouchpadRender();
      return;
    }

    const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (rawDelta === 0) return;

    const dir = rawDelta > 0 ? 1 : -1; // 1 = scroll down, -1 = scroll up
    wheelDirection = dir;

    // Impulse proportional to scroll speed, clamped for crisp visual rotation
    const impulse = Math.min(4.8, Math.max(1.6, Math.abs(rawDelta) / 40)) * dir;
    wheelVelocity = Math.max(-7.5, Math.min(7.5, wheelVelocity * 0.4 + impulse));

    if (!wheelRafId) {
      wheelRafId = requestAnimationFrame(stepWheelAnimation);
    }

    // Visual glow + directional chevron
    const wheelGroup = btnEls[1];
    if (wheelGroup) wheelGroup.classList.add('scrolling');
    if (scrollUpArrow) scrollUpArrow.classList.toggle('active', dir < 0);
    if (scrollDownArrow) scrollDownArrow.classList.toggle('active', dir > 0);

    showMouseActionText(dir < 0 ? 'SCROLL ↑' : 'SCROLL ↓', false);

    if (wheelGlowTimer) clearTimeout(wheelGlowTimer);
    wheelGlowTimer = setTimeout(() => {
      if (wheelGroup) wheelGroup.classList.remove('scrolling');
      if (scrollUpArrow) scrollUpArrow.classList.remove('active');
      if (scrollDownArrow) scrollDownArrow.classList.remove('active');
      wheelDirection = 0;
    }, 240);
  }

  function clearAllHeldStates() {
    for (const [, item] of heldKeys.entries()) {
      item.held = false;
      if (item.el) item.el.classList.remove('held');
      scheduleKeyCapRemoval(item);
    }
    heldKeys.clear();

    for (const timer of mouseReleaseTimers.values()) {
      clearTimeout(timer);
    }
    mouseReleaseTimers.clear();
    mouseDownAt.clear();

    for (const btn of Array.from(heldMouseButtons)) {
      setMouseButtonState(btn, false);
    }
    heldMouseButtons.clear();
    if (mouseActionEl) mouseActionEl.classList.remove('visible');
  }

  function handleResizeWindow() {
    applySettingsToDOM();
  }

  function whenReady(handler) {
    return function (event) {
      if (!settingsHydrated) return;
      handler(event);
    };
  }

  function sendRelay(kind, detail) {
    if (!hasChromeStorage || !chrome.runtime || !chrome.runtime.sendMessage) return;
    try {
      chrome.runtime.sendMessage({ type: 'RELAY_INPUT', kind, detail }, () => {
        void chrome.runtime.lastError;
      });
    } catch (_) {}
  }

  let relayMoveQueued = false;
  let pendingRelayMove = null;

  function relayPointerMove(e) {
    if (!e || e.pointerType === 'touch') return;
    pendingRelayMove = {
      screenX: e.screenX,
      screenY: e.screenY,
      pointerType: e.pointerType || 'mouse'
    };
    if (relayMoveQueued) return;
    relayMoveQueued = true;
    requestAnimationFrame(() => {
      relayMoveQueued = false;
      if (pendingRelayMove) sendRelay('pointermove', pendingRelayMove);
      pendingRelayMove = null;
    });
  }

  function relayTouch(e) {
    const touches = [];
    for (let i = 0; i < e.touches.length && i < 5; i++) {
      const t = e.touches[i];
      touches.push({ identifier: t.identifier, screenX: t.screenX, screenY: t.screenY });
    }
    sendRelay('touch', { touches });
  }

  function attachRelayListeners() {
    const listen = { capture: true, passive: true };
    window.addEventListener('keydown', whenReady((e) => {
      if (settings.hideInPasswordFields && isSensitiveField(e.target)) return;
      sendRelay('keydown', { code: e.code || '', key: e.key || '' });
    }), listen);
    window.addEventListener('keyup', whenReady((e) => {
      sendRelay('keyup', { code: e.code || '', key: e.key || '' });
    }), listen);
    window.addEventListener('pointerdown', whenReady((e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      sendRelay('pointerdown', { button: e.button, pointerType: e.pointerType || 'mouse', screenX: e.screenX, screenY: e.screenY });
    }), listen);
    window.addEventListener('pointermove', whenReady(relayPointerMove), listen);
    window.addEventListener('pointerup', whenReady((e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      sendRelay('pointerup', { button: e.button, pointerType: e.pointerType || 'mouse' });
    }), listen);
    window.addEventListener('mousedown', whenReady((e) => {
      sendRelay('mousedown', { button: e.button });
    }), listen);
    window.addEventListener('mouseup', whenReady((e) => {
      sendRelay('mouseup', { button: e.button });
    }), listen);
    window.addEventListener('auxclick', whenReady((e) => {
      sendRelay('auxclick', { button: e.button });
    }), listen);
    window.addEventListener('wheel', whenReady((e) => {
      sendRelay('wheel', { deltaX: e.deltaX, deltaY: e.deltaY, ctrlKey: !!e.ctrlKey });
    }), listen);
    window.addEventListener('touchstart', whenReady(relayTouch), listen);
    window.addEventListener('touchmove', whenReady(relayTouch), listen);
    window.addEventListener('touchend', whenReady(relayTouch), listen);
    window.addEventListener('touchcancel', whenReady(relayTouch), listen);
  }

  function applyRemoteInput(kind, detail) {
    if (!detail || typeof detail !== 'object') return;
    const num = (value) => (typeof value === 'number' && isFinite(value) ? value : 0);
    const point = viewportFromScreen(num(detail.screenX), num(detail.screenY));
    const event = {
      fromFrame: true,
      code: typeof detail.code === 'string' ? detail.code : '',
      key: typeof detail.key === 'string' ? detail.key : '',
      button: num(detail.button),
      pointerType: typeof detail.pointerType === 'string' ? detail.pointerType : 'mouse',
      clientX: point.x,
      clientY: point.y,
      screenX: num(detail.screenX),
      screenY: num(detail.screenY),
      deltaX: num(detail.deltaX),
      deltaY: num(detail.deltaY),
      ctrlKey: !!detail.ctrlKey,
      target: null,
      touches: []
    };
    if (kind === 'touch' && Array.isArray(detail.touches)) {
      event.touches = detail.touches.slice(0, 5).map((touch) => {
        const at = viewportFromScreen(num(touch && touch.screenX), num(touch && touch.screenY));
        return { identifier: num(touch && touch.identifier), clientX: at.x, clientY: at.y };
      });
    }
    const handlers = {
      keydown: handleKeyDown,
      keyup: handleKeyUp,
      pointerdown: handlePointerDown,
      pointerup: handlePointerUp,
      mousedown: handleMouseDown,
      mouseup: handleMouseUp,
      auxclick: handleAuxClick,
      wheel: handleWheel,
      pointermove: handlePointerMove,
      touch: handleTouchUpdate
    };
    const handler = handlers[kind];
    if (handler) handler(event);
  }

  function loadStoredSettings() {
    if (!hasChromeStorage) return;
    try {
      chrome.storage.sync.get(null, (stored) => {
        if (!chrome.runtime.lastError) {
          settings = Defaults.mergeSettings(stored);
        }
        settingsHydrated = true;
        if (isTopFrame) applySettingsToDOM();
      });
    } catch (_) {
      settingsHydrated = true;
      if (isTopFrame) applySettingsToDOM();
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'sync') return;
      const patch = {};
      for (const key of Object.keys(changes)) {
        patch[key] = changes[key].newValue;
      }
      settings = Defaults.mergeSettings(Object.assign({}, settings, patch));
      if (isTopFrame) applySettingsToDOM();
    });
  }

  // ===== INITIALIZE & LISTENERS =====
  function init() {
    if (!isTopFrame) {
      attachRelayListeners();
      loadStoredSettings();
      return;
    }

    createOverlay();

    const listen = { capture: true, passive: true };
    window.addEventListener('keydown', whenReady(handleKeyDown), listen);
    window.addEventListener('keyup', whenReady(handleKeyUp), listen);
    window.addEventListener('pointerdown', whenReady(handlePointerDown), listen);
    window.addEventListener('pointermove', whenReady(handlePointerMove), listen);
    window.addEventListener('pointerup', whenReady(handlePointerUp), listen);
    window.addEventListener('pointercancel', whenReady(handlePointerUp), listen);
    window.addEventListener('touchstart', whenReady(handleTouchUpdate), listen);
    window.addEventListener('touchmove', whenReady(handleTouchUpdate), listen);
    window.addEventListener('touchend', whenReady(handleTouchUpdate), listen);
    window.addEventListener('touchcancel', whenReady(handleTouchUpdate), listen);
    window.addEventListener('mousedown', whenReady(handleMouseDown), listen);
    window.addEventListener('mouseup', whenReady(handleMouseUp), listen);
    window.addEventListener('auxclick', whenReady(handleAuxClick), listen);
    window.addEventListener('wheel', whenReady(handleWheel), listen);
    window.addEventListener('blur', clearAllHeldStates);
    window.addEventListener('resize', handleResizeWindow);

    loadStoredSettings();

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || !sender || sender.id !== chrome.runtime.id) return;
        if (msg.type === 'REMOTE_INPUT') {
          if (settingsHydrated) applyRemoteInput(msg.kind, msg.detail);
          sendResponse({ ok: true });
          return;
        }
        if (msg.type !== 'RESET_POSITION') return;
        const defaultPos = { x: 32, y: Math.max(24, window.innerHeight - 175) };
        persistPartialSettings({ position: defaultPos });
        applySettingsToDOM();
        sendResponse({ ok: true });
      });
    }

    // demo.html loads these files as a normal page and has no chrome.storage.
    if (!hasChromeStorage) {
      window.__INPUT_OVERLAY_API__ = {
        updateSettings(partial) {
          settings = Defaults.mergeSettings(Object.assign({}, settings, partial));
          applySettingsToDOM();
        },
        getSettings() {
          return settings;
        }
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
