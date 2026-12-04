import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/shared.js';

const { extractEmail, isEmail, sameEmail, siteOf, normalizeRules } = globalThis.AutoPicker;

test('emails', () => {
  assert.equal(extractEmail('User, Test Test.User@example.com Signed in'), 'Test.User@example.com');
  assert.equal(extractEmail('no address'), null);
  assert.ok(isEmail(' test.user@example.com '));
  assert.ok(!isEmail('Use name@example.com'));
  assert.ok(sameEmail('Test.User@example.com', 'test.user@EXAMPLE.com'));
  assert.ok(!sameEmail('a@example.com', null));
});

test('siteOf takes a host or URL and rejects everything else', () => {
  assert.equal(siteOf('https://app.example.com/saml/acs'), 'app.example.com');
  assert.equal(siteOf('App.Example.com'), 'app.example.com');
  assert.equal(siteOf('urn:amazon:webservices'), null);
  assert.equal(siteOf('11111111-1111-4111-8111-111111111111'), null);
  assert.equal(siteOf('SAML App'), null);
  assert.equal(siteOf(undefined), null);
});

test('normalizeRules converts every older format', () => {
  const rules = normalizeRules({
    'app.example.com': { email: 'test.user@example.com', enabled: true, updatedAt: 1 },
    '11111111-1111-4111-8111-111111111111': { email: 'test.user@example.com', label: 'app.example.com', updatedAt: 2 },
    '22222222-2222-4222-8222-222222222222': { email: 'second.user@example.org', label: 'portal.azure.com', enabled: false },
    '33333333-3333-4333-8333-333333333333': { email: 'test.user@example.com', label: 'SAML App' },
    'old.example.com': 'legacy@example.com',
    '44444444-4444-4444-8444-444444444444': { email: 'test.user@example.com', label: 'login.microsoftonline.com' },
    'broken.example.com': { email: 'not an email' }
  });

  assert.deepEqual(rules, {
    'app.example.com': { email: 'test.user@example.com', enabled: true, updatedAt: 2 },
    'portal.azure.com': { email: 'second.user@example.org', enabled: false, updatedAt: 0 },
    'old.example.com': { email: 'legacy@example.com', enabled: true, updatedAt: 0 }
  });
});
