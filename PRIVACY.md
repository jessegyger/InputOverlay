# Privacy Policy — InputOverlay

**Last Updated:** December 8, 2026

InputOverlay draws a live overlay of keyboard, mouse, and touchpad input on web pages. It is meant for tutorials, presentations, livestreams, and screen recordings.

## Data collection and transmission

InputOverlay does not collect personal data and does not send data to the developer. The extension has no account system, no analytics, and no server of its own. Its code does not make network requests.

Keystrokes, clicks, scrolling, and touchpad gestures are handled only in memory on your device so the overlay can be drawn. They are dropped when the animation ends. They are not saved, and the developer cannot see them.

## Preferences saved in Chrome

Settings you choose are stored with Chrome's `chrome.storage.sync` API. That includes whether the overlay is on, its position and size, theme and colors, and any custom key labels you create. A custom label is a display name you assign (for example Space → JUMP). It is not a history of keys you pressed.

If Chrome Sync is on for your Google account, Chrome may copy those preferences to your other signed-in computers. Chrome does that, not InputOverlay. The developer cannot read synced settings. Typed keystrokes, page contents, and browsing history are not stored.

## Sensitive fields

By default, the overlay hides keys while focus is in a password field, a one-time-code or card field (including cardholder name, number, security code, and expiration), or a field whose name or id looks like a password, OTP, PIN, CVV, or card field. The same pause applies to a contenteditable region inside one of those fields. The extension looks only at the control type and those hints. It does not read or store the value in the field.

## Contact

Questions about this policy: jessegyger@gmail.com
