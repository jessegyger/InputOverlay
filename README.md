<div align="center">

<img src="icons/icon128.png" alt="InputOverlay Logo" width="96" height="96" />

# InputOverlay

### Live Keyboard, Mouse & Laptop Touchpad Screen Overlay for Chrome

[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-38bdf8?style=for-the-badge&logo=googlechrome&logoColor=white)](manifest.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10b981?style=for-the-badge)](manifest.json)
[![No keystroke logging](https://img.shields.io/badge/Privacy-No%20keystroke%20logging-6366f1?style=for-the-badge)](PRIVACY.md)

Show every keystroke, hotkey, mouse click, turning scroll wheel, and laptop touchpad gesture live on screen — built for **tutorials, demos, livestreams, and screen recordings**.

</div>

---

## Screenshots

<p align="center">
  <img src="store-assets/screenshot-1-keystrokes.png" alt="Real overlay showing Ctrl, Shift, and K on a web page" width="100%" />
</p>

<p align="center">
  <img src="store-assets/screenshot-2-mouse.png" alt="Real mouse click and scroll overlay" width="100%" />
</p>

<p align="center">
  <img src="store-assets/screenshot-3-popup.png" alt="Real InputOverlay settings popup" width="100%" />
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
  - **Hide in Password Fields** is enabled by default. It pauses keys in password, OTP, PIN, and card fields (including cardholder name), and in a contenteditable region inside those fields. Ordinary text fields still show what you type.
  - **Embedded frames.** Keystrokes and pointer input inside iframes on the page are drawn once, on the top page, including cross-origin frames. Password fields inside a frame stay hidden.
  - **No keystroke logging and no developer server.** Preferences are saved with `chrome.storage.sync` (Chrome may sync those settings if Chrome Sync is on). See [PRIVACY.md](PRIVACY.md).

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
├── icons/                # Extension PNG icons (16, 32, 48, 128)
├── store-assets/         # README images and a 440×280 promo tile
├── scripts/
│   └── package.sh        # Builds the Chrome Web Store zip
├── demo.html             # Standalone local sandbox page (not in the store zip)
├── PRIVACY.md            # Privacy policy
├── LICENSE               # MIT License, copyright Jesse Gyger
└── STORE_LISTING.md      # Dashboard copy for the Chrome Web Store
```

---

## Package for the Chrome Web Store

```bash
scripts/package.sh
```

This writes `dist/InputOverlay-v<version>.zip` with the manifest at the zip root. The demo page, docs, and `store-assets/` are left out. Upload that zip in the developer dashboard. Listing text and the privacy notes are in [STORE_LISTING.md](STORE_LISTING.md).

---

## Privacy

InputOverlay does not log keystrokes or send them to a server. It keeps what you type in memory only long enough to draw the overlay, and it saves your settings with Chrome sync storage. Full details are in [PRIVACY.md](PRIVACY.md). Questions: jessegyger@gmail.com.

This project is licensed under the [MIT License](LICENSE). Copyright Jesse Gyger.
