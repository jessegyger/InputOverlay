<div align="center">

<img src="icons/icon128.png" alt="InputOverlay Logo" width="96" height="96" />

# InputOverlay

### Live Keyboard, Mouse & Laptop Touchpad Screen Overlay for Chrome

[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-38bdf8?style=for-the-badge&logo=googlechrome&logoColor=white)](manifest.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10b981?style=for-the-badge)](manifest.json)
[![100% Local](https://img.shields.io/badge/Privacy-100%25%20Local-6366f1?style=for-the-badge)](PRIVACY.md)

Show every keystroke, hotkey, mouse click, turning scroll wheel, and laptop touchpad gesture live on screen — built for **tutorials, demos, livestreams, and screen recordings**.

</div>

---

## Screenshots

<p align="center">
  <img src="store-assets/screenshot-1-mouse-keys.png" alt="Desktop Mouse and 3D Mechanical Keycaps Overlay" width="100%" />
</p>

<p align="center">
  <img src="store-assets/screenshot-2-touchpad-settings.png" alt="Laptop Touchpad Mode and Settings Popup" width="100%" />
</p>

---

## Features

- **3D Sculpted Keyboard Keycaps**
  - Realistic keycap proportions (wide **Spacebar**, **Shift**, **Enter**, **Backspace**, **Ctrl**, **Alt**, **Win**, **Tab**) and subtle homing bars on `F` and `J`.
  - Snappy **Pop**, **Slide**, or **Bounce** animations, held-key backlight glow, repeat tap badges (`×2`, `×3`), and optional **Single Key Mode** (one key at a time).
- **Animated Virtual Desktop Mouse**
  - Visualizes **Left**, **Right**, **Middle**, and **Side (Back/Forward)** clicks including click-and-hold states.
  - Scroll wheel ridges **physically turn** up and down with smooth momentum physics and directional arrows.
  - **Mouse Movement Visuals**: Built-in **Palm Rest Tracker** (mini live motion pad inside the palm rest), **Directional Edge Glow**, **Both**, or **Off**.
- **Laptop Touchpad Mode**
  - Switch between **Desktop Mouse** and **Laptop Touchpad** anytime.
  - Shows clickable bottom buttons, fading **finger path trails**, **2-finger scrolling** (vertical & horizontal), **pinch-to-zoom**, **3-finger tap**, and real multi-touch support.
- **Drag, Resize & Click-Through**
  - Click and drag anywhere on the overlay to reposition it (saved across tabs and reloads).
  - Resize via popup sliders or by dragging the hover corner handle on the mouse/touchpad.
  - Enable **Lock Position** for 100% click-through mode.
- **Custom Key Labels & Themes**
  - 5 built-in theme presets (*Midnight Neon*, *Matrix Mint*, *Sunset Pulse*, *Cyber Amber*, *Clean Light*) plus full custom color pickers and opacity control.
  - **Key Label Editor**: Capture any key and rename what the overlay displays (e.g., `Space → JUMP`, `MetaLeft → ⌘ Cmd`).
- **Quick Toggle & Privacy First**
  - Toggle on/off from the toolbar popup or press **`Alt+Shift+O`** anywhere.
  - **Hide in Password Fields** is enabled by default — automatically pauses key display inside password, OTP, and payment card inputs.
  - **Zero network requests** and **zero keystroke logging** — see [PRIVACY.md](PRIVACY.md).

---

## Quick Install (Developer Mode)

1. Download or clone this repository:
   ```bash
   git clone https://github.com/jessegyger/InputOverlay.git
   ```
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `InputOverlay` folder.
5. Open any normal webpage and start typing, clicking, or scrolling!

> **Tip:** You can also open [`demo.html`](demo.html) directly in your browser to test the overlay locally.

---

## Keyboard Shortcut

| Action | Default Shortcut |
| --- | --- |
| Toggle Overlay On / Off | `Alt + Shift + O` |

*(You can customize this shortcut anytime at `chrome://extensions/shortcuts`.)*

---

## Project Structure

```text
InputOverlay/
├── manifest.json         # Chrome Extension Manifest V3 config
├── background.js         # Service worker (badge, shortcut, auto-injection)
├── shared/
│   └── defaults.js       # Default settings, themes, and key label resolver
├── content/
│   └── overlay.js        # Shadow DOM overlay (3D keys, mouse, touchpad, drag/resize)
├── popup/
│   ├── popup.html        # Settings popup UI
│   ├── popup.css         # Dark-themed popup & custom scrollbar styling
│   └── popup.js          # Live settings & custom key label editor
├── icons/                # Extension PNG icons (16, 48, 128)
├── store-assets/         # Chrome Web Store screenshots & promo tile
├── demo.html             # Standalone local sandbox page
└── PRIVACY.md            # Privacy policy
```

---

## Privacy

InputOverlay runs **100% locally** in your browser. It never logs, stores, or transmits keystrokes, clicks, or browsing data. Full details are in [PRIVACY.md](PRIVACY.md).
