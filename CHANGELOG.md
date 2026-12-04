# Changelog

## 0.3.0
- Rules are now simply "site → account", keyed by the host you sign in to (e.g. `app.example.com`), the same for OAuth, SAML and WS-Federation. SAML apps no longer share one rule per tenant.
- Existing rules are converted automatically; rules without a recognizable site (labelled "SAML App" or "Unknown Service") are dropped
- Only real account tiles are read: form fields and branded hints such as `name@example.com` are no longer mistaken for accounts, and only your own clicks are learned
- If the saved account isn't in the picker, choose "Use another account"
- Popup: change a rule's account in place
- Shared helpers in `src/shared.js`; tests with `npm test`

## 0.2.0
- Add import/export functionality for rules backup and transfer between browsers
- Export saves rules as JSON with version metadata
- Import merges with existing rules, with validation and confirmation

## 0.1.8
- Fix Firefox Add-on validation: `data_collection_permissions.required` must be an array
- Bump minimum Firefox version to 142.0 for data collection permissions support

## 0.1.7
- Add Firefox data collection permissions declaration (no data collected)

## 0.1.6
- Add new icon sizes (48px, 96px) for better browser compatibility
- Refactor popup.js to use DOM methods instead of innerHTML for improved security
- Update manifest with new icon configurations

## 0.1.5
- Clean up manifest.json and remove unnecessary key tag

## 0.1.4
- Fix CRX3 build command parameter flag in release workflow

## 0.1.3
- Fix CRX packaging to use CRX3 format for Chrome Web Store compatibility

## 0.1.2
- Add verified CRX Chrome package to releases
- Add privacy policy document
- Fix text overflow on rule labels and email styles
- Add promo assets and screenshot generation scripts

## 0.1.1
- Add GitHub Actions workflow for automated releases

## 0.1.0
- Initial release
- Firefox support with browser polyfill
- Auto-pick Microsoft accounts based on configurable rules
