// Shared by the content script, the popup and the tests.
//
// A rule says which account to use on a site: storage.sync maps the site's
// host name to { email, enabled, updatedAt }, e.g.
//   "app.example.com": { "email": "test.user@example.com", "enabled": true, "updatedAt": 1764842682163 }
(function (root) {
  const EMAIL = /[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;
  const HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
  // Microsoft's own sign-in hosts are never the site you are signing in to.
  const SIGN_IN_HOSTS = new Set(['login.microsoftonline.com', 'login.microsoft.com', 'login.windows.net', 'login.live.com']);

  function extractEmail(value) {
    return typeof value === 'string' ? value.match(EMAIL)?.[0] ?? null : null;
  }

  function isEmail(value) {
    return typeof value === 'string' && extractEmail(value) === value.trim();
  }

  function sameEmail(left, right) {
    return Boolean(left && right) && left.trim().toLowerCase() === right.trim().toLowerCase();
  }

  // "app.example.com" or "https://app.example.com/path" -> "app.example.com".
  function siteOf(value) {
    if (typeof value !== 'string') {
      return null;
    }

    const text = value.trim().toLowerCase();
    if (HOST.test(text)) {
      return text;
    }

    try {
      const { hostname } = new URL(text);
      return HOST.test(hostname) ? hostname : null;
    } catch {
      return null;
    }
  }

  function isSignInHost(site) {
    return SIGN_IN_HOSTS.has(site);
  }

  function makeRule(email, enabled = true) {
    return { email: email.trim(), enabled, updatedAt: Date.now() };
  }

  function normalizeRule(value) {
    const entry = typeof value === 'string' ? { email: value } : value;
    if (!entry || typeof entry !== 'object' || !isEmail(entry.email)) {
      return null;
    }

    return {
      email: entry.email.trim(),
      enabled: entry.enabled !== false,
      updatedAt: Number(entry.updatedAt) || 0
    };
  }

  // Turns stored or imported entries from any version into { site: rule }.
  // Before 0.3 rules were keyed by client id or tenant id with the site in
  // `label`; entries without a recognizable site are dropped.
  function normalizeRules(entries) {
    const rules = {};

    for (const [key, value] of Object.entries(entries || {})) {
      const rule = normalizeRule(value);
      const site = siteOf(key) || siteOf(value?.label);
      if (rule && site && !isSignInHost(site) && (!rules[site] || rules[site].updatedAt < rule.updatedAt)) {
        rules[site] = rule;
      }
    }

    return rules;
  }

  function sameRule(stored, rule) {
    return stored?.email === rule.email && stored.enabled === rule.enabled && stored.updatedAt === rule.updatedAt &&
      Object.keys(stored).length === 3;
  }

  // Reads all rules, rewriting older formats in place the first time.
  async function loadRules(storage) {
    const stored = await storage.get(null);
    const rules = normalizeRules(stored);
    const stale = Object.keys(stored).filter(key => !Object.hasOwn(rules, key));
    const changed = Object.keys(rules).filter(site => !sameRule(stored[site], rules[site]));

    if (changed.length > 0) {
      await storage.set(Object.fromEntries(changed.map(site => [site, rules[site]])));
    }
    if (stale.length > 0) {
      await storage.remove(stale);
    }

    return rules;
  }

  root.AutoPicker = { extractEmail, isEmail, sameEmail, siteOf, isSignInHost, makeRule, normalizeRules, loadRules };
})(globalThis);
