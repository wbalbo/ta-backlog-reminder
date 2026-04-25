(function () {
  'use strict';

  // Guard against double injection (SPA re-entry, accidental reloads)
  if (document.getElementById('ta-backlog-reminder-host')) return;

  console.log('[TA Backlog Reminder] content script loaded on', location.href);

  const STORAGE_DATA_KEY = 'taBacklogReminder.data';
  const STORAGE_UI_KEY = 'taBacklogReminder.ui';
  const SAVE_DEBOUNCE_MS = 400;

  const FIELDS = [
    { key: 'thisWeek',  label: 'Games to play or complete this week' },
    { key: 'fortnight', label: 'Game Pass — focus until next fortnight' },
    { key: 'boosts',    label: 'Online boosts to do' }
  ];

  // ---- DOM scaffold (Shadow DOM isolates us from TA's CSS) ----
  const host = document.createElement('div');
  host.id = 'ta-backlog-reminder-host';
  // Order matters: `all: initial` wipes every property to defaults, so it must
  // come FIRST. The properties after it are the ones that actually take effect.
  // pointer-events: none on the host means clicks pass through any "empty" area
  // of the host's layout box to the underlying page; the visible panel inside
  // the shadow root re-enables pointer-events on itself.
  host.style.cssText = [
    'all: initial',
    'position: fixed',
    'top: 96px',
    'right: 0',
    'z-index: 2147483647',
    'display: block',
    'width: auto',
    'height: auto',
    'pointer-events: none'
  ].join(';');
  const shadow = host.attachShadow({ mode: 'open' });
  document.documentElement.appendChild(host);

  shadow.innerHTML = `
    <style>
      :host, * { box-sizing: border-box; }

      .root {
        font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 13px;
        color: #e4e2dd;
        line-height: 1.4;
        transition: transform 240ms cubic-bezier(0.22, 0.61, 0.36, 1);
      }

      /* Expanded panel */
      .panel {
        width: 320px;
        background: #1a1a1e;
        border: 1px solid #2a2a2f;
        border-right: none;
        border-left: 2px solid #f59e0b;
        border-top-left-radius: 6px;
        border-bottom-left-radius: 6px;
        box-shadow: -8px 8px 24px rgba(0, 0, 0, 0.45);
        overflow: hidden;
        /* Re-enable pointer events here; the host has pointer-events: none so
           empty regions of the host's layout box stay click-through to the page. */
        pointer-events: auto;
      }

      .root.collapsed .panel {
        transform: translateX(calc(100% - 28px));
      }

      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        border-bottom: 1px solid #2a2a2f;
        background: linear-gradient(180deg, #1e1e23 0%, #1a1a1e 100%);
        cursor: pointer;
        user-select: none;
      }

      .title {
        font-size: 10.5px;
        font-weight: 600;
        letter-spacing: 1.6px;
        text-transform: uppercase;
        color: #f59e0b;
      }

      .toggle {
        background: transparent;
        border: none;
        color: #7a7a82;
        cursor: pointer;
        padding: 2px 4px;
        border-radius: 3px;
        display: flex;
        align-items: center;
        transition: color 120ms ease, background 120ms ease;
      }
      .toggle:hover { color: #e4e2dd; background: #2a2a2f; }
      .toggle svg { display: block; }

      .body {
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .field label {
        display: block;
        font-size: 10.5px;
        font-weight: 500;
        letter-spacing: 0.3px;
        color: #9a9a9f;
        margin-bottom: 5px;
      }

      .field input {
        width: 100%;
        background: #101013;
        color: #e4e2dd;
        border: 1px solid #2a2a2f;
        border-radius: 4px;
        padding: 7px 9px;
        font-size: 13px;
        font-family: inherit;
        transition: border-color 120ms ease, background 120ms ease;
      }
      .field input::placeholder { color: #5a5a60; }
      .field input:hover { border-color: #3a3a40; }
      .field input:focus {
        outline: none;
        border-color: #f59e0b;
        background: #141418;
      }

      .status {
        font-size: 10.5px;
        color: #6a6a70;
        min-height: 14px;
        letter-spacing: 0.2px;
      }

      /* Collapsed tab handle — the sliver that stays visible */
      .tab-handle {
        position: absolute;
        top: 0;
        left: 0;
        width: 28px;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        pointer-events: none;
      }
      .tab-handle-label {
        writing-mode: vertical-rl;
        transform: rotate(180deg);
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: #f59e0b;
        opacity: 0;
        transition: opacity 180ms ease 60ms;
      }
      .root.collapsed .tab-handle-label { opacity: 1; }
    </style>

    <div class="root" id="root">
      <div class="panel" id="panel">
        <div class="header" id="header">
          <span class="title">Backlog Focus</span>
          <button class="toggle" id="toggle" title="Collapse" aria-label="Collapse panel">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path id="toggle-icon" d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
        <div class="body">
          ${FIELDS.map(f => `
            <div class="field">
              <label for="${f.key}">${f.label}</label>
              <input type="text" id="${f.key}" data-key="${f.key}" autocomplete="off" spellcheck="false" placeholder="—" />
            </div>
          `).join('')}
          <div class="status" id="status"></div>
        </div>
        <div class="tab-handle">
          <span class="tab-handle-label">Focus</span>
        </div>
      </div>
    </div>
  `;

  const root = shadow.getElementById('root');
  const header = shadow.getElementById('header');
  const toggleBtn = shadow.getElementById('toggle');
  const toggleIcon = shadow.getElementById('toggle-icon');
  const statusEl = shadow.getElementById('status');
  const inputs = FIELDS.map(f => shadow.getElementById(f.key));

  // ---- Load saved data ----
  chrome.storage.sync.get([STORAGE_DATA_KEY, STORAGE_UI_KEY], (result) => {
    const data = result[STORAGE_DATA_KEY] || {};
    FIELDS.forEach((f, i) => {
      inputs[i].value = data[f.key] || '';
    });

    const ui = result[STORAGE_UI_KEY] || {};
    if (ui.collapsed) {
      root.classList.add('collapsed');
      // Chevron points left when collapsed (indicating "click to expand")
      toggleIcon.setAttribute('d', 'M7.5 3L4.5 6L7.5 9');
      toggleBtn.setAttribute('aria-label', 'Expand panel');
      toggleBtn.setAttribute('title', 'Expand');
    }
  });

  // ---- Collapse / expand ----
  function toggleCollapsed(e) {
    if (e) e.stopPropagation();
    const isCollapsed = root.classList.toggle('collapsed');
    if (isCollapsed) {
      toggleIcon.setAttribute('d', 'M7.5 3L4.5 6L7.5 9');
      toggleBtn.setAttribute('aria-label', 'Expand panel');
      toggleBtn.setAttribute('title', 'Expand');
    } else {
      toggleIcon.setAttribute('d', 'M3 4.5L6 7.5L9 4.5');
      toggleBtn.setAttribute('aria-label', 'Collapse panel');
      toggleBtn.setAttribute('title', 'Collapse');
    }
    chrome.storage.sync.set({ [STORAGE_UI_KEY]: { collapsed: isCollapsed } });
  }

  toggleBtn.addEventListener('click', toggleCollapsed);
  header.addEventListener('click', (e) => {
    // Clicks on the chevron button itself bubble are stopped by toggleCollapsed;
    // header click expands when collapsed, toggles when expanded.
    toggleCollapsed(e);
  });

  // ---- Debounced auto-save ----
  let saveTimer = null;
  let statusTimer = null;

  function scheduleSave() {
    clearTimeout(saveTimer);
    clearTimeout(statusTimer);
    statusEl.textContent = 'Editing…';
    saveTimer = setTimeout(persist, SAVE_DEBOUNCE_MS);
  }

  function persist() {
    const data = {};
    FIELDS.forEach((f, i) => {
      data[f.key] = inputs[i].value;
    });
    chrome.storage.sync.set({ [STORAGE_DATA_KEY]: data }, () => {
      if (chrome.runtime.lastError) {
        statusEl.textContent = 'Save failed: ' + chrome.runtime.lastError.message;
        return;
      }
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      statusEl.textContent = `Saved at ${hh}:${mm}`;
      // Fade the status after a while so it doesn't nag
      statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 4000);
    });
  }

  inputs.forEach(input => {
    input.addEventListener('input', scheduleSave);
    // Stop click events from bubbling up to header (which would collapse the panel)
    input.addEventListener('click', (e) => e.stopPropagation());
  });

  // Stop body-level clicks from toggling the panel
  shadow.querySelector('.body').addEventListener('click', (e) => e.stopPropagation());

  // ---- Live sync across tabs / devices ----
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes[STORAGE_DATA_KEY]) {
      const newData = changes[STORAGE_DATA_KEY].newValue || {};
      FIELDS.forEach((f, i) => {
        // Don't overwrite while the user is actively editing that field
        if (document.activeElement !== host || shadow.activeElement !== inputs[i]) {
          inputs[i].value = newData[f.key] || '';
        }
      });
    }
  });
})();
