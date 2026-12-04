import test from 'node:test';
import assert from 'node:assert/strict';
import { TENANT, anotherAccountTile, emailPage, loadPage, samlUrl, tile } from './helpers.js';

const APP = samlUrl('https://app.example.com/saml/acs');
const picker = [
  tile('Test.User@example.com', { signedIn: true }),
  tile('Second.User@example.org', { signedIn: true }),
  anotherAccountTile
].join('');
const appRule = { 'app.example.com': { email: 'test.user@example.com', enabled: true, updatedAt: 1 } };

function clicked(page) {
  return page.clicks.map(target => {
    const owner = target.closest('[data-test-id], [id]');
    return owner?.getAttribute('data-test-id') || owner?.id;
  });
}

async function pickedOn(options) {
  const page = await loadPage({ html: picker, rules: appRule, ...options });
  const result = clicked(page);
  page.close();
  return result;
}

test('SAML: the site is the host of the request issuer', async () => {
  assert.deepEqual(await pickedOn({ url: APP }), ['Test.User@example.com']);
});

test('OAuth: the site is the redirect_uri host', async () => {
  const url = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=1111&redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback';
  assert.deepEqual(await pickedOn({ url }), ['Test.User@example.com']);
});

test('WS-Federation: the site is the wreply host', async () => {
  const url = `https://login.microsoftonline.com/${TENANT}/wsfed?wa=wsignin1.0&wtrealm=urn%3Aapp&wreply=https%3A%2F%2Fapp.example.com%2F`;
  assert.deepEqual(await pickedOn({ url }), ['Test.User@example.com']);
});

test('otherwise the site is the page you came from, never Microsoft itself', async () => {
  const url = `https://login.microsoftonline.com/${TENANT}/saml2`;
  assert.deepEqual(await pickedOn({ url, referrer: 'https://app.example.com/home' }), ['Test.User@example.com']);
  assert.deepEqual(await pickedOn({ url, referrer: 'https://login.microsoftonline.com/common/login' }), []);
});

test('rules from before 0.3 are converted to sites and still used', async () => {
  const page = await loadPage({
    url: APP,
    html: picker,
    rules: {
      [TENANT]: { email: 'test.user@example.com', label: 'app.example.com', enabled: true, updatedAt: 5 },
      'cafe0000-0000-0000-0000-000000000000': { email: 'unused@example.com', label: 'SAML App' }
    }
  });
  assert.deepEqual(clicked(page), ['Test.User@example.com']);
  assert.deepEqual(page.stored, { 'app.example.com': { email: 'test.user@example.com', enabled: true, updatedAt: 5 } });
  page.close();
});

test('a saved account that is not listed leads to "Use another account"', async () => {
  const page = await loadPage({ url: APP, html: picker, rules: { 'app.example.com': { email: 'someone@example.net' } } });
  assert.deepEqual(clicked(page), ['otherTile']);
  page.close();
});

test('form fields and hints with an email are not accounts', async () => {
  const page = await loadPage({
    url: APP,
    html: `<div title="name@example.com" aria-label="Use your name@example.com">hint</div>${emailPage}`,
    rules: { 'app.example.com': { email: 'name@example.com' } }
  });
  assert.deepEqual(page.clicks, []);
  page.close();
});

test('turned-off rules and unknown sites do nothing', async () => {
  assert.deepEqual(await pickedOn({ url: APP, rules: { 'app.example.com': { email: 'test.user@example.com', enabled: false } } }), []);
  assert.deepEqual(await pickedOn({ url: samlUrl('https://other.example.com/saml') }), []);
});

test('tiles without data-test-id are read from their text', async () => {
  const bare = `<div class="row tile"><div class="table" role="button"><div>Test User</div><small>Test.User@example.com</small><div>Signed in</div></div>
    <div class="tile-menu"><div role="button" aria-label="Options">...</div></div></div>`;
  const page = await loadPage({ url: APP, html: bare, rules: appRule });
  assert.equal(page.clicks.length, 1);
  assert.equal(page.clicks[0].getAttribute('aria-label'), null, 'must click the account, not its menu');
  page.close();
});

test('"Use another account" is found by id in any language', async () => {
  const dutch = `${tile('Second.User@example.org')}<div class="row tile"><div id="otherTile" class="table" role="button">Een ander account gebruiken</div></div>`;
  const page = await loadPage({ url: APP, html: dutch, rules: appRule });
  assert.deepEqual(clicked(page), ['otherTile']);
  page.close();
});

test('"Use another account" waits until accounts are listed', async () => {
  const page = await loadPage({ url: APP, html: anotherAccountTile, rules: appRule });
  assert.deepEqual(page.clicks, []);
  page.close();
});

test('SAML apps with a URN issuer use the AssertionConsumerServiceURL', async () => {
  assert.deepEqual(await pickedOn({ url: samlUrl('urn:example:app', 'https://app.example.com/saml/acs') }), ['Test.User@example.com']);
});
