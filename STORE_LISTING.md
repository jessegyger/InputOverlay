# Chrome Web Store Publishing Guide — InputOverlay

Everything below is ready to copy and paste into the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 1. Upload Package
Upload the generated ZIP file:
- `InputOverlay-v1.0.0.zip` (excludes `demo.html` and markdown docs automatically)

---

## 2. Store Listing Details
- **Name (57 / 75 chars):** `InputOverlay — Keystroke, Mouse & Touchpad Screen Overlay`
- **Category:** `Productivity` (or `Accessibility` / `Developer Tools`)
- **Summary (126 / 132 chars):**
  > Show keystrokes, mouse clicks, scroll & touchpad gestures on screen. Live keycaster overlay for tutorials, demos & recordings.

- **Detailed Description:**
  > Show keystrokes, hotkeys, mouse clicks, scroll wheel motion, and laptop touchpad gestures live on screen right inside Chrome — no desktop software required. InputOverlay works as a lightweight, browser-based keycaster and input visualizer built for tutorials, presentations, livestreams, and screen recordings.
  >
  > **Key Features:**
  > • **On-Screen Keystroke Visualizer (3D Keycaps)**: Realistic sculpted keyboard key proportions (wide Space, Shift, Enter, Ctrl) with snappy Pop, Slide, or Bounce animations, held-key glow, and optional Single Key Mode (show one key at a time).
  > • **Mouse Click & Movement Visualizer**: Highlights Left, Right, Middle, and Side clicks (including click-and-hold), a scroll wheel that physically turns with momentum, plus a built-in Palm Rest movement tracker and optional Directional Edge Glow.
  > • **Laptop Touchpad & Trackpad Gesture Overlay**: Switch to a virtual touchpad with clickable bottom buttons, fading finger path trails, 2-finger scrolling, pinch-to-zoom, and 3-finger tap indicators.
  > • **Draggable, Resizable & Click-Through**: Click and drag the overlay anywhere on screen, resize the mouse or touchpad via slider or corner handle, or enable Lock Position for click-through mode.
  > • **Custom Key Labels & Themes**: Choose from 5 built-in themes or custom colors, adjust opacity and fade delay, and rename any keycap legend (e.g., Space → JUMP, Meta → ⌘) with a 1-click key capture editor.
  > • **Instant On/Off Shortcut**: Toggle visibility anytime from the toolbar popup or press `Alt+Shift+O`.
  > • **Privacy First**: 100% local in-memory rendering with zero network requests, zero keystroke logging, and automatic password-field protection enabled by default.
  >
  > **Perfect For:**
  > • Screen recordings, Loom walkthroughs, and YouTube software tutorials
  > • Live coding, shortcut/hotkey demos, and classroom presentations
  > • Livestreams and browser-based demos needing a KeyCastr, Carnac, or OBS Input Overlay alternative directly in Chrome

---

## 3. Privacy Tab — Permission Justifications

### Single Purpose Description
> Visualizes live keyboard, mouse, and touchpad inputs as a customizable on-screen overlay on webpages for tutorials, demos, and screen recordings.

### `storage` Justification
> Used exclusively with `chrome.storage.sync` to save the user's overlay preferences (on/off state, screen position, mouse/touchpad size, key size, theme colors, animation style, and user-defined custom key labels). No typed keystrokes or page data are ever stored.

### `scripting` Justification
> Used to inject the overlay content script into already-open webpages when the user installs, reloads, or enables the extension so they do not have to manually refresh open tabs.

### Host Permissions (`<all_urls>`) Justification
> Required so the user can display the live keyboard, mouse, and touchpad overlay on any webpage they are recording, presenting, or demonstrating. All input events are handled strictly in memory locally to render the visual widget and are never logged or transmitted.

### Remote Code
> Select: **No, I am not using remote code.**

### Data Usage Disclosures
> - Leave all personal data collection checkboxes **unchecked**.
> - Certify all three compliance checkboxes (do not sell data, do not use data for unrelated purposes, do not use for creditworthiness).
> - **Privacy Policy URL**: `https://github.com/jessegyger/InputOverlay/blob/main/PRIVACY.md`

---

## 4. Required Store Assets (Before Clicking Submit)
Chrome Web Store requires at least:
1. **Store Icon**: `128×128` PNG (you can upload `icons/icon128.png`).
2. **At least 1 Screenshot**: `1280×800` or `640×400` PNG/JPEG showing the overlay active on a webpage (tip: take a screenshot of the mouse + sculpted keys and another of the laptop touchpad mode + popup settings!).
3. **Small Promo Tile** *(optional but recommended)*: `440×280` PNG.
