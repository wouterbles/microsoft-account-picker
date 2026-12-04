const { isEmail, makeRule, normalizeRules, loadRules } = globalThis.AutoPicker;

const storage = browser.storage.sync;
const ui = {
  list: document.getElementById('list'),
  empty: document.getElementById('empty'),
  clearAll: document.getElementById('clear-all'),
  version: document.getElementById('version'),
  exportButton: document.getElementById('export-btn'),
  importInput: document.getElementById('import-input')
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function iconButton(className, title, text, onClick) {
  const button = element('button', `icon-btn ${className}`, text);
  button.title = title;
  button.addEventListener('click', onClick);
  return button;
}

// Edits the account in place (dialogs would close the popup in Firefox):
// Enter saves a valid address, Escape or clicking away cancels.
function editEmail(site, rule, emailLine) {
  const input = element('input', 'rule-email-input');
  input.type = 'email';
  input.value = rule.email;
  input.setAttribute('aria-label', `Account to use on ${site}`);

  const cancel = () => input.isConnected && input.replaceWith(emailLine);
  input.addEventListener('blur', cancel);
  input.addEventListener('input', () => input.classList.remove('invalid'));
  input.addEventListener('keydown', async event => {
    if (event.key !== 'Escape' && event.key !== 'Enter') {
      return;
    }
    // Escape would otherwise close the whole popup.
    event.preventDefault();
    if (event.key === 'Escape') {
      cancel();
    } else if (!isEmail(input.value)) {
      input.classList.add('invalid');
    } else {
      try {
        await storage.set({ [site]: makeRule(input.value, rule.enabled) });
      } catch (error) {
        input.classList.add('invalid');
        input.title = error.message;
      }
    }
  });

  emailLine.replaceWith(input);
  input.focus();
  input.select();
}

function ruleCard(site, rule) {
  const card = element('div', `rule-card${rule.enabled ? '' : ' disabled'}`);
  const header = element('div', 'rule-header');
  const actions = element('div', 'rule-actions');
  const toggleLabel = element('label', 'toggle');
  const toggle = document.createElement('input');

  toggle.type = 'checkbox';
  toggle.checked = rule.enabled;
  toggleLabel.title = rule.enabled ? 'Turn off' : 'Turn on';
  toggle.addEventListener('change', () => storage.set({ [site]: makeRule(rule.email, toggle.checked) }));
  toggleLabel.append(toggle, element('span', 'toggle-slider'));

  const emailLine = element('div', 'rule-email', rule.email);
  actions.append(
    toggleLabel,
    iconButton('', 'Change account', '✎', () => emailLine.isConnected && editEmail(site, rule, emailLine)),
    iconButton('delete-btn', 'Remove', '×', () => storage.remove(site))
  );
  header.append(element('span', 'rule-site', site), actions);
  card.append(header, emailLine);
  return card;
}

async function draw() {
  const rules = await loadRules(storage);
  const sites = Object.keys(rules).sort();

  ui.list.replaceChildren(...sites.map(site => ruleCard(site, rules[site])));
  ui.empty.hidden = sites.length > 0;
  ui.clearAll.hidden = sites.length === 0;
}

// Storage changes arrive in bursts (e.g. while old rules are converted); draw
// one at a time so a slow draw never overwrites a newer one.
let drawing = Promise.resolve();
function render() {
  drawing = drawing.then(draw).catch(error => console.error('[Auto-Picker]', error));
  return drawing;
}

async function exportRules() {
  const rules = await loadRules(storage);
  const blob = new Blob([JSON.stringify({ version: browser.runtime.getManifest().version, rules }, null, 2)], {
    type: 'application/json'
  });
  const link = document.createElement('a');

  link.href = URL.createObjectURL(blob);
  link.download = `ms-account-picker-rules-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  // Firefox reads the file after click() returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Accepts this version's export ({ version, rules }) and older ones.
async function importRules(event) {
  const [file] = event.target.files;
  ui.importInput.value = '';
  if (!file) {
    return;
  }

  let rules;
  try {
    const data = JSON.parse(await file.text());
    rules = normalizeRules(data?.rules ?? data);
  } catch {
    alert('That file is not valid JSON.');
    return;
  }

  const count = Object.keys(rules).length;
  if (count === 0) {
    alert('No rules found in that file.');
  } else if (window.confirm(`Import ${count} rule${count === 1 ? '' : 's'}? Rules for the same site are replaced.`)) {
    try {
      await storage.set(rules);
    } catch (error) {
      alert(`Import failed: ${error.message}`);
    }
  }
}

async function clearAll() {
  if (window.confirm('Remove all saved rules?')) {
    await storage.clear();
  }
}

ui.version.textContent = browser.runtime.getManifest().version;
ui.exportButton.addEventListener('click', exportRules);
ui.importInput.addEventListener('change', importRules);
ui.clearAll.addEventListener('click', clearAll);
browser.storage.onChanged.addListener((_changes, area) => area === 'sync' && render());
render();
