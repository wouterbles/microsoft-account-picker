import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { JSDOM, VirtualConsole } from 'jsdom';

const root = new URL('..', import.meta.url);
const shared = readFileSync(new URL('src/shared.js', root), 'utf8');
const content = readFileSync(new URL('src/content.js', root), 'utf8');

export const TENANT = '11111111-1111-4111-8111-111111111111';

export function samlUrl(issuer, acs = issuer) {
  const xml = `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" AssertionConsumerServiceURL="${acs}"><saml:Issuer>${issuer}</saml:Issuer></samlp:AuthnRequest>`;
  const request = encodeURIComponent(deflateRawSync(Buffer.from(xml)).toString('base64'));
  return `https://login.microsoftonline.com/${TENANT}/saml2?SAMLRequest=${request}&RelayState=x`;
}

export function tile(email, { signedIn = false } = {}) {
  return `<div class="table" role="listitem" data-test-id="${email}">
    <div class="table-row" role="button" tabindex="0">
      <div class="table-cell"><div>${email.split('@')[0]}</div><small>${email}</small>${signedIn ? '<div>Signed in</div>' : ''}</div>
      <div class="tile-menu"><button data-test-id="${email}-menu-dots" aria-label="Options for ${email}">...</button></div>
    </div>
  </div>`;
}

export const anotherAccountTile =
  '<div id="otherTile" class="table" role="listitem"><div class="table-row" role="button">Use another account</div></div>';

export const emailPage = `<form>
  <input type="email" name="loginfmt" id="i0116" placeholder="name@example.com" aria-label="Enter your email, name@example.com">
  <input type="submit" id="idSIButton9" value="Next">
</form>`;

// Loads a fake Entra page with the extension's scripts and records clicks.
export async function loadPage({ url, html, rules = {}, referrer }) {
  // Hide jsdom's "not implemented" noise (e.g. form submission).
  const virtualConsole = new VirtualConsole().sendTo(console, { omitJSDOMErrors: true });
  const dom = new JSDOM(`<!DOCTYPE html><body>${html}</body>`, { url, referrer, runScripts: 'outside-only', virtualConsole });
  const { window } = dom;
  const stored = { ...rules };
  const clicks = [];

  Object.assign(window, { Response, DecompressionStream });
  window.browser = {
    storage: {
      sync: {
        async get() {
          return structuredClone(stored);
        },
        async set(items) {
          Object.assign(stored, structuredClone(items));
        },
        async remove(keys) {
          for (const key of [].concat(keys)) {
            delete stored[key];
          }
        }
      }
    }
  };
  window.document.addEventListener('click', event => clicks.push(event.target), true);

  window.eval(shared);
  window.eval(content);
  await settle();

  return {
    window,
    document: window.document,
    clicks,
    stored,
    close: () => window.close()
  };
}

function settle(ms = 300) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
