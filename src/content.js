// Runs on Microsoft's sign-in pages. Works out which site you are signing in
// to, picks the account you used there last time, and remembers the account
// you pick yourself.
(() => {
  const { extractEmail, sameEmail, siteOf, isSignInHost, makeRule, loadRules } = globalThis.AutoPicker;

  // Account tiles are list items or rows. Other things that show an email (form
  // fields, a branded hint like "name@example.com", a tile's "..." menu) are not.
  const TILE = '[role="listitem"], .row.tile';
  const TILE_MENU = '.tile-menu, [data-test-id$="-menu-dots"]';
  const NOT_A_TILE = `input, textarea, label, #displayName, .identityBanner, ${TILE_MENU}`;
  const TAGGED_EMAIL = '[data-test-id*="@"]:not([data-test-id$="-menu-dots"])';
  const ANOTHER_ACCOUNT = /use another account|sign in to another account|different account|other account/i;
  const RETRY_MS = 250;
  const RETRIES = 40;

  const debug = readDebugFlag();
  const log = (...args) => debug && console.log('[Auto-Picker]', ...args);

  function readDebugFlag() {
    try {
      return new URLSearchParams(location.search).get('msAccountPickerDebug') === '1' ||
        localStorage.getItem('msAccountPickerDebug') === '1';
    } catch {
      return false;
    }
  }

  // A redirect-binding SAMLRequest is base64 of raw-deflated XML. Its <Issuer>
  // names the app (e.g. https://app.example.com/saml); some apps use a URN
  // there, so the AssertionConsumerServiceURL is the second choice.
  async function samlSites(request) {
    if (!request) {
      return [];
    }

    try {
      const bytes = Uint8Array.from(atob(request.replace(/ /g, '+')), char => char.charCodeAt(0));
      const inflated = new Response(bytes).body.pipeThrough(new DecompressionStream('deflate-raw'));
      const xml = await new Response(inflated).text();
      return [
        xml.match(/<(?:[\w-]+:)?Issuer\b[^>]*>\s*([^<\s]+)/)?.[1],
        xml.match(/\bAssertionConsumerServiceURL=["']([^"']+)["']/)?.[1]
      ];
    } catch (error) {
      log('Could not read SAMLRequest', error);
      return [];
    }
  }

  // The site you are signing in to: where the sign-in returns to (OAuth,
  // WS-Fed), who asked for it (SAML), or the page you came from.
  async function currentSite() {
    const params = new URLSearchParams(location.search);
    const candidates = [
      params.get('redirect_uri'),
      ...await samlSites(params.get('SAMLRequest')),
      params.get('wreply'),
      params.get('wtrealm'),
      document.referrer
    ];

    return candidates.map(siteOf).find(site => site && !isSignInHost(site)) ?? null;
  }

  function isVisible(element) {
    return typeof element.checkVisibility === 'function' ? element.checkVisibility() : true;
  }

  function tiles() {
    return [...document.querySelectorAll(TILE)].filter(tile => !tile.closest(NOT_A_TILE) && isVisible(tile));
  }

  // Text of each node separately: textContent would glue "Name" and
  // "name@example.com" together into one bogus address.
  function words(element) {
    const parts = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      parts.push(walker.currentNode.nodeValue);
    }
    return parts.join(' ');
  }

  function tileEmail(tile) {
    // Entra puts the bare address in data-test-id; the visible text is the fallback.
    const tagged = tile.matches(TAGGED_EMAIL) ? tile : tile.querySelector(TAGGED_EMAIL);
    return extractEmail(tagged?.getAttribute('data-test-id')) || extractEmail(words(tile));
  }

  function isAnotherAccount(tile) {
    return tile.id === 'otherTile' || tile.querySelector('#otherTile') !== null || ANOTHER_ACCOUNT.test(words(tile));
  }

  function clickTarget(tile) {
    if (tile.matches('[role="button"]')) {
      return tile;
    }
    return [...tile.querySelectorAll('[role="button"]')].find(button => !button.closest(TILE_MENU)) ?? tile;
  }

  // Clicks the saved account, or "Use another account" once the list has
  // loaded without it.
  function pick(email) {
    const all = tiles();
    const accounts = all.filter(tile => !isAnotherAccount(tile) && tileEmail(tile));
    const saved = accounts.find(tile => sameEmail(tileEmail(tile), email));
    const target = saved ?? (accounts.length > 0 ? all.find(isAnotherAccount) : undefined);
    if (!target) {
      return false;
    }

    log(saved ? `Picking ${email}` : `${email} is not listed, using another account`);
    clickTarget(target).click();
    return true;
  }

  function learnFromClicks(site, rule) {
    document.addEventListener('click', event => {
      // Our own clicks are not trusted events, so only yours teach.
      if (!event.isTrusted || !(event.target instanceof Element) || event.target.closest(TILE_MENU)) {
        return;
      }

      const tile = tiles().find(candidate => candidate.contains(event.target));
      const email = tile && !isAnotherAccount(tile) && tileEmail(tile);
      if (email) {
        log(`Remembering ${email} for ${site}`);
        // A rule you turned off stays off.
        browser.storage.sync.set({ [site]: makeRule(email, rule?.enabled ?? true) });
      }
    }, true);
  }

  async function main() {
    const site = await currentSite();
    log('Site', site);
    if (!site) {
      return;
    }

    const rule = (await loadRules(browser.storage.sync))[site];
    log('Rule', rule);
    learnFromClicks(site, rule);
    if (!rule?.enabled) {
      return;
    }

    // The picker may render a moment after the page loads.
    for (let attempt = 0; attempt < RETRIES && !pick(rule.email); attempt++) {
      await new Promise(resolve => setTimeout(resolve, RETRY_MS));
    }
  }

  main().catch(error => log('Failed', error));
})();
