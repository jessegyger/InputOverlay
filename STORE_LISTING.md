# Chrome Web Store Publishing Guide — InputOverlay

Copy the blocks below into the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

Upload the 1280×800 screenshots in `store-assets/`. They are captures of the real extension. See section 4. Contact email for the listing and the privacy policy: jessegyger@gmail.com.

---

## 1. Upload package

From the repo root:

```bash
scripts/package.sh
```

Upload `dist/InputOverlay-v1.0.0.zip` (version follows `manifest.json`). The zip does not include `demo.html`, markdown, or `store-assets/`.

---

## 2. Store listing

- **Name (57 / 75):** `InputOverlay — Keystroke, Mouse & Touchpad Screen Overlay`
- **Category:** Productivity
- **Summary (129 / 132), from the manifest description:**

  > Show keystrokes, mouse clicks, scroll & touchpad gestures on web pages. Live keycaster overlay for tutorials, demos & recordings.

- **Detailed description:**

  > Show keystrokes, hotkeys, mouse clicks, scroll wheel motion, and laptop touchpad gestures on web pages inside Chrome. No separate desktop app. InputOverlay is a browser keycaster for tutorials, presentations, livestreams, and screen recordings.
  >
  > **Key features:**
  > • **On-screen keystrokes (3D keycaps):** Wide Space, Shift, Enter, and modifier keys, with Pop, Slide, or Bounce animation, a held-key glow, and an optional Single Key mode.
  > • **Mouse clicks and movement:** Left, right, middle, and side buttons, including click-and-hold. The scroll wheel turns with the scroll. Optional palm-rest tracker and edge glow.
  > • **Laptop touchpad:** Finger trails, 2-finger scroll, pinch-to-zoom, and a 3-finger tap indicator.
  > • **Move, resize, click-through:** Drag the overlay, resize the mouse or touchpad, or lock it so clicks pass through.
  > • **Themes and key labels:** Five themes or custom colors, opacity, fade time, and renamed key legends (Space → JUMP).
  > • **Shortcut:** Toggle from the toolbar popup or with Alt+Shift+O (the default; you can change it at chrome://extensions/shortcuts). The popup shows the shortcut Chrome actually assigned.
  > • **Privacy:** Keystrokes stay in memory on the device and are not logged or sent to a server. Password, OTP, PIN, and card fields (including cardholder name) are hidden by default, including inside embedded frames. Settings are saved with chrome.storage.sync. Questions: jessegyger@gmail.com.
  >
  > **Works well for:**
  > • Screen recordings and browser tutorials
  > • Live coding and shortcut demos
  > • Livestreams that need a KeyCastr-style overlay inside Chrome
  >
  > It also draws input from embedded frames on the page, including cross-origin frames, as one overlay on the top page. It does not run on chrome:// pages, the New Tab page, the Chrome Web Store, or most PDFs.

---

## 3. Privacy practices tab

### Single purpose

> Shows a local on-screen overlay of the user's keyboard, mouse, and touchpad input on web pages, for tutorials, demos, and screen recordings.

### `storage`

> Saves this extension's own settings with chrome.storage.sync: on/off, position, sizes, colors, animation, and custom key labels the user creates. Keystrokes, page contents, and browsing history are not stored.

### `scripting`

> Injects this extension's own packaged overlay script into tabs that are already open when the user installs the extension or turns the overlay back on, so those tabs update without a manual reload. No remote code is loaded.

### Host permission `<all_urls>`

> The overlay has to run on whatever site the user is recording or presenting. The content script only draws that local overlay. It does not collect page contents, does not transmit input, and does not load remote code. A single site cannot be declared in advance because the user picks the page at record time. file:// pages work only if the user also turns on "Allow access to file URLs."

### Remote code

> Select: **No, I am not using remote code.**

### Data use

Leave every data-type checkbox **unchecked**. The developer does not receive user data. Keystrokes are processed in memory and are not stored or transmitted. Preferences saved with `chrome.storage.sync` stay in the user's Chrome data. The developer cannot read them.

Check the three certification statements (not selling or transferring user data, not using it for purposes unrelated to the extension, not using it to determine creditworthiness).

**Privacy policy URL** (repo is public):

`https://github.com/jessegyger/InputOverlay/blob/main/PRIVACY.md`

Support email, also in that policy: jessegyger@gmail.com. Merge to `main` before you submit so this URL shows the email.

If a reviewer asks you to disclose user activity anyway, reply that keystrokes and pointer events are processed on the device to draw the overlay, are not stored, and are not sent to the developer.

### Permission warning the user sees at install

`<all_urls>` on the content script shows **"Read and change all your data on all websites."** That warning stays even if `scripting` and `host_permissions` are removed. It matches "draw an overlay on any page the user opens." The `tabs` permission is intentionally not requested.

---

## 4. Images

| Asset | Size | Ready to upload? |
| --- | --- | --- |
| Store icon | 128×128 PNG | Yes. Upload `icons/icon128.png`. |
| Screenshot | 1280×800, 24-bit PNG, no alpha | Yes. Upload all five files below. They are captures of the real overlay and the real popup. |
| Small promo tile | 440×280, no alpha | Yes. `store-assets/promo-tile-440x280.png` is a crop of the real overlay. |

1. `store-assets/screenshot-1-keystrokes.png`
2. `store-assets/screenshot-2-mouse.png`
3. `store-assets/screenshot-3-popup.png`
4. `store-assets/screenshot-4-touchpad.png`
5. `store-assets/screenshot-5-labels.png`

A 1400×560 marquee promo is optional and not in the repo.
