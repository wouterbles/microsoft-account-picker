# Microsoft Account Auto-Picker

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/neaeoajchkdlbccamohnnjgkbpfagmia?style=for-the-badge&logo=google-chrome&logoColor=white)](https://chromewebstore.google.com/detail/microsoft-account-auto-pi/neaeoajchkdlbccamohnnjgkbpfagmia)
[![Firefox Add-on](https://img.shields.io/amo/v/microsoft-account-auto-picker?style=for-the-badge&logo=firefox-browser&logoColor=white)](https://addons.mozilla.org/en-US/firefox/addon/microsoft-account-auto-picker/)

Browser extension (Chrome & Firefox) that remembers which Microsoft account you use for each service and auto-selects it next time.

![Extension Popup Screenshot](promo/screenshots/screenshot-1.png)

## Install

The easiest way to install is via the official stores:

*   **Chrome**: [Chrome Web Store](https://chromewebstore.google.com/detail/microsoft-account-auto-pi/neaeoajchkdlbccamohnnjgkbpfagmia)
*   **Firefox**: [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/microsoft-account-auto-picker/)

## How it works

A rule says which account to use on a site, such as `app.example.com → test.user@example.com`.

- When you pick an account in Microsoft's account picker, it becomes the rule for the site you are signing in to.
- Next time, the extension picks that account for you, or "Use another account" if it isn't listed.

The site is where the sign-in came from:

| Sign-in | Site |
| --- | --- |
| OAuth2 / OpenID Connect | host of `redirect_uri` |
| SAML 2.0 | host of the request's `<Issuer>` |
| WS-Federation | host of `wreply`, else `wtrealm` |
| anything else | host of the page you came from |

Click the extension icon to see your rules. You can turn them on or off, change the account, or delete them, and export or import them as JSON.

### Work devices with single sign-on

On a device enrolled with Company Portal / Intune, Microsoft's own **Microsoft Single Sign On** extension marks your work account as signed in. This extension then picks between it and your other accounts.

### Debugging

Run `localStorage.msAccountPickerDebug = '1'` in the console of a `login.microsoftonline.com` page, or add `?msAccountPickerDebug=1` to its URL, and reload. The extension logs what it sees and does under `[Auto-Picker]`.

## Privacy

Everything stays in your browser. No external servers, no tracking.

## License

MIT

---

## Manual Installation / Development

If you cannot use the stores or want to modify the code:

### 1. Get the code

*   **Option A (Stable):** Download and unzip the latest file from [Releases](../../releases).
*   **Option B (Dev):** Clone this repository.

### 2. Test

```bash
npm install
npm test
```

### 3. Load into browser

**Chrome / Edge**
1.  Go to `chrome://extensions`.
2.  Enable "Developer mode" (top right).
3.  Click "Load unpacked" and select the extension folder.

**Firefox**
1.  Go to `about:debugging#/runtime/this-firefox`.
2.  Click "Load Temporary Add-on".
3.  Select the `manifest.json` file in the extension folder.
    > Note: Temporary add-ons are removed when Firefox closes.
