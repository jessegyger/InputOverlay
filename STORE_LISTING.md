# Chrome Web Store Publishing Guide — InputOverlay

Copy the blocks below into the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

The images in `store-assets/` are **not** ready to upload as store screenshots. `screenshot-1` and `screenshot-2` are marketing pictures. Screenshot 2 shows a settings panel that is not the real popup. The store requires pictures of the real extension. See section 4.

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
- **Summary (126 / 132), from the manifest description:**

  > Show keystrokes, mouse clicks, scroll & touchpad gestures on screen. Live keycaster overlay for tutorials, demos & recordings.

  The overlay only runs on web pages, not on the desktop or on `chrome://` pages. If you want the summary to say that, this fits in 132 characters (129):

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
  > • **Privacy:** Keystrokes stay in memory on the device and are not logged or sent to a server. Password, one-time-code, and card number / security code / expiration fields are hidden by default. Settings are saved with chrome.storage.sync.
  >
  > **Works well for:**
  > • Screen recordings and browser tutorials
  > • Live coding and shortcut demos
  > • Livestreams that need a KeyCastr-style overlay inside Chrome
  >
  > It does not run on chrome:// pages, the New Tab page, the Chrome Web Store, or most PDFs. It does not see keystrokes typed inside cross-origin iframes.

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

Put a real support email in `PRIVACY.md` and in the developer account before you submit, then merge that change to `main` so this URL shows the email. The policy currently points at the store listing email, which is circular until the listing has one.

If a reviewer asks you to disclose user activity anyway, reply that keystrokes and pointer events are processed on the device to draw the overlay, are not stored, and are not sent to the developer.

### Permission warning the user sees at install

`<all_urls>` on the content script shows **"Read and change all your data on all websites."** That warning stays even if `scripting` and `host_permissions` are removed. It matches "draw an overlay on any page the user opens." The `tabs` permission is intentionally not requested.

---

## 4. Images

| Asset | Size | Ready to upload? |
| --- | --- | --- |
| Store icon | 128×128 PNG | Yes. Upload `icons/icon128.png`. |
| Screenshot | 1280×800 or 640×400, JPEG or 24-bit PNG, **no alpha** | **No.** Replace `store-assets/screenshot-*.png` with captures of the real overlay on a normal web page and the real popup. At least one is required. |
| Small promo tile | 440×280, no alpha | Yes. `store-assets/promo-tile-440x280.png` is optional but the right size. |

Do not upload the current screenshots. They are posters, and the settings panel in the second one does not match the popup.

A 1400×560 marquee promo is optional and not in the repo.
