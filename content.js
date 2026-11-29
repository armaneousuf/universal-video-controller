// ==========================================
// 0. IFRAME GUARD — only run in top-level document
// ==========================================
(function () {
  if (window.self !== window.top) {
    // If it's an iframe, check if it's actually the YouTube embedded player
    const isYouTubeEmbed =
      window.location.hostname.includes("youtube.com") &&
      window.location.pathname.includes("/embed/");

    if (!isYouTubeEmbed) {
      // Random ad / Instagram embed iframes: bail out quietly
      return;
    }
  }

  // Never inject twice into the same page
  if (window.__vcxControllerLoaded) return;
  window.__vcxControllerLoaded = true;

  // ==========================================
  // 1. STYLES (live inside a Shadow DOM, so the host page's CSS can never
  //    touch them and ours can never leak out — no more icon-size conflicts)
  // ==========================================
  const CSS = `
  :host { all: initial; }

  *, *::before, *::after { box-sizing: border-box; }

  .vcx-scope {
    /* ---- Design tokens ---- */
    --vcx-surface: rgba(24, 25, 29, 0.88);
    --vcx-surface-solid: #18191d;
    --vcx-raised: rgba(255, 255, 255, 0.05);
    --vcx-raised-hover: rgba(255, 255, 255, 0.10);
    --vcx-border: rgba(255, 255, 255, 0.08);
    --vcx-text: #e9e9ec;
    --vcx-muted: #9a9ca4;
    --vcx-faint: #666870;
    --vcx-accent: #a9b6c6;
    --vcx-accent-soft: rgba(169, 182, 198, 0.13);
    --vcx-accent-soft-hover: rgba(169, 182, 198, 0.22);
    --vcx-accent-ink: #15171b;
    --vcx-danger: #d98a8a;
    --vcx-danger-soft: rgba(217, 138, 138, 0.10);
    --vcx-ease: cubic-bezier(0.4, 0, 0.2, 1);

    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: normal;
    text-transform: none;
    text-align: left;
    direction: ltr;
    color: var(--vcx-text);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    -webkit-user-select: none;
    user-select: none;
  }

  /* ---- Hard resets so nothing is inherited from the page ---- */
  .vcx-scope button {
    appearance: none;
    -webkit-appearance: none;
    background: none;
    border: 0;
    margin: 0;
    padding: 0;
    font: inherit;
    color: inherit;
    line-height: 1;
    cursor: pointer;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }
  .vcx-scope button:focus-visible,
  .vcx-scope input:focus-visible + .vcx-switch__track {
    outline: 2px solid var(--vcx-accent);
    outline-offset: 1px;
  }

  /* ---- Icons: fixed pixel size, can never be resized by page CSS ---- */
  .vcx-icon {
    display: block;
    flex: none;
    width: 16px;
    height: 16px;
    min-width: 16px;
    max-width: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    pointer-events: none;
  }
  .vcx-bar .vcx-icon { width: 14px; height: 14px; min-width: 14px; max-width: 14px; }
  .vcx-icon--sm { width: 14px; height: 14px; min-width: 14px; max-width: 14px; }
  .vcx-icon--xs { width: 12px; height: 12px; min-width: 12px; max-width: 12px; }

  /* ==========================================
   * FLOATING BAR
   * ========================================== */
  .vcx-bar {
    position: fixed;
    top: 16px;
    left: 16px;
    z-index: 1;
    display: none;
    align-items: center;
    gap: 1px;
    height: 30px;
    padding: 2px;
    border-radius: 999px;
    background: var(--vcx-surface);
    -webkit-backdrop-filter: blur(18px) saturate(1.5);
    backdrop-filter: blur(18px) saturate(1.5);
    border: 1px solid var(--vcx-border);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.34), 0 0 0 1px rgba(0, 0, 0, 0.25);
    cursor: grab;
    transition: box-shadow 0.2s var(--vcx-ease), border-color 0.2s var(--vcx-ease);
  }
  .vcx-bar:hover {
    border-color: rgba(255, 255, 255, 0.18);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.25);
  }
  .vcx-bar:active { cursor: grabbing; }
  .vcx-bar.is-panel-open { cursor: default; }

  .vcx-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    color: var(--vcx-muted);
    transition: background-color 0.15s var(--vcx-ease), color 0.15s var(--vcx-ease);
  }
  .vcx-btn:hover { background: var(--vcx-raised-hover); color: var(--vcx-text); }
  .vcx-btn:active { background: rgba(255, 255, 255, 0.16); }
  .vcx-btn.is-active { background: var(--vcx-accent-soft); color: var(--vcx-accent); }

  .vcx-speed {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    height: 22px;
    width: 40px;
    padding: 0;
    border-radius: 999px;
    background: var(--vcx-accent-soft);
    color: var(--vcx-accent);
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    transition: background-color 0.15s var(--vcx-ease);
  }
  .vcx-speed:hover { background: var(--vcx-accent-soft-hover); }
  .vcx-speed:active { background: rgba(169, 182, 198, 0.3); }

  .vcx-time {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    column-gap: 4px;
    height: 22px;
    min-width: 70px;
    padding: 0 6px;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 600;
    line-height: 22px;
    font-variant-numeric: tabular-nums;
  }
  .vcx-time__cur { text-align: right; color: var(--vcx-text); }
  .vcx-time__sep { text-align: center; color: var(--vcx-faint); }
  .vcx-time__total { text-align: left; color: var(--vcx-muted); }
  .vcx-time__idle { display: none; color: var(--vcx-muted); }
  .vcx-time.is-idle .vcx-time__cur,
  .vcx-time.is-idle .vcx-time__sep,
  .vcx-time.is-idle .vcx-time__total { display: none; }
  .vcx-time.is-idle { display: flex; justify-content: center; }
  .vcx-time.is-idle .vcx-time__idle { display: inline; }

  .vcx-divider {
    flex: none;
    width: 1px;
    height: 12px;
    margin: 0 2px;
    background: var(--vcx-border);
  }

  /* Collapsed: a single round handle */
  .vcx-bar.is-collapsed {
    width: 30px;
    padding: 0;
    justify-content: center;
    gap: 0;
  }
  .vcx-bar.is-collapsed > *:not(.vcx-btn--collapse) { display: none !important; }
  .vcx-bar.is-collapsed .vcx-btn--collapse { width: 28px; height: 28px; color: var(--vcx-accent); }

  /* ==========================================
   * SETTINGS PANEL
   * ========================================== */
  .vcx-panel {
    position: fixed;
    z-index: 2;
    display: none;
    flex-direction: column;
    width: 244px;
    max-height: 420px;
    overflow: hidden;
    border-radius: 12px;
    background: rgba(24, 25, 29, 0.96);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
    border: 1px solid var(--vcx-border);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(0, 0, 0, 0.3);
    cursor: default;
  }
  .vcx-panel.is-open { display: flex; animation: vcx-pop 0.16s var(--vcx-ease); }

  @keyframes vcx-pop {
    from { opacity: 0; transform: translateY(-4px) scale(0.985); }
    to   { opacity: 1; transform: none; }
  }

  .vcx-panel__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: none;
    padding: 6px 6px 6px 12px;
    border-bottom: 1px solid var(--vcx-border);
  }
  .vcx-panel__title {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 600;
  }
  .vcx-panel__title .vcx-icon { color: var(--vcx-muted); }
  .vcx-panel__close { width: 22px; height: 22px; }

  .vcx-panel__body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1 1 auto;
    min-height: 0;
    padding: 10px 12px 12px;
    overflow-y: auto;
    scrollbar-width: none;
  }
  .vcx-panel__body::-webkit-scrollbar { display: none; }

  .vcx-scroll-hint {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: none;
    align-items: flex-end;
    justify-content: center;
    height: 30px;
    padding-bottom: 3px;
    color: var(--vcx-muted);
    background: linear-gradient(to bottom, rgba(24, 25, 29, 0) 0%, rgba(24, 25, 29, 0.92) 70%, rgba(24, 25, 29, 0.98) 100%);
    pointer-events: none;
  }
  .vcx-panel.has-more .vcx-scroll-hint { display: flex; }
  .vcx-scroll-hint .vcx-icon { animation: vcx-bob 1.5s ease-in-out infinite; }
  @keyframes vcx-bob {
    0%, 100% { transform: translateY(0); opacity: 0.55; }
    50%      { transform: translateY(3px); opacity: 1; }
  }

  .vcx-section { display: flex; flex-direction: column; gap: 7px; }
  .vcx-section__title {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--vcx-faint);
    font-size: 9.5px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .vcx-section__title::after {
    content: "";
    flex: 1;
    height: 1px;
    background: var(--vcx-border);
  }

  .vcx-field { display: flex; flex-direction: column; gap: 4px; }
  .vcx-field__label { color: var(--vcx-muted); font-size: 10.5px; font-weight: 500; }
  .vcx-field__note { color: var(--vcx-faint); font-size: 9.5px; line-height: 1.3; }

  .vcx-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 22px;
    font-size: 11.5px;
    color: var(--vcx-text);
    cursor: pointer;
  }
  .vcx-row--static { cursor: default; }

  /* Segmented control */
  .vcx-seg {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 2px;
    padding: 2px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.045);
  }
  .vcx-seg__btn {
    height: 20px;
    border-radius: 6px;
    color: var(--vcx-muted);
    font-size: 10px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    text-align: center;
    transition: background-color 0.12s var(--vcx-ease), color 0.12s var(--vcx-ease);
  }
  .vcx-seg__btn:hover { color: var(--vcx-text); background: rgba(255, 255, 255, 0.06); }
  .vcx-seg__btn.is-active {
    background: var(--vcx-accent);
    color: var(--vcx-accent-ink);
    font-weight: 600;
  }

  /* Toggle switch */
  .vcx-switch { position: relative; flex: none; width: 28px; height: 16px; }
  .vcx-switch__input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .vcx-switch__track {
    position: absolute;
    inset: 0;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
    transition: background-color 0.18s var(--vcx-ease);
    pointer-events: none;
  }
  .vcx-switch__track::before {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
    transition: transform 0.18s var(--vcx-ease);
  }
  .vcx-switch__input:checked + .vcx-switch__track { background: var(--vcx-accent); }
  .vcx-switch__input:checked + .vcx-switch__track::before { transform: translateX(12px); }

  /* Chip + reset buttons */
  .vcx-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex: none;
    height: 22px;
    padding: 0 8px;
    border-radius: 7px;
    background: var(--vcx-raised);
    border: 1px solid var(--vcx-border);
    color: var(--vcx-text);
    font-size: 11px;
    font-weight: 600;
    transition: background-color 0.15s var(--vcx-ease), color 0.15s var(--vcx-ease), border-color 0.15s var(--vcx-ease);
  }
  .vcx-chip:hover { background: var(--vcx-accent-soft); border-color: rgba(255, 255, 255, 0.16); color: var(--vcx-text); }
  .vcx-chip:active { background: rgba(255, 255, 255, 0.14); }

  .vcx-reset {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    height: 26px;
    border-radius: 8px;
    border: 1px solid var(--vcx-border);
    color: var(--vcx-muted);
    font-size: 11px;
    font-weight: 500;
    transition: background-color 0.15s var(--vcx-ease), color 0.15s var(--vcx-ease), border-color 0.15s var(--vcx-ease);
  }
  .vcx-reset:hover {
    background: var(--vcx-danger-soft);
    border-color: rgba(217, 138, 138, 0.28);
    color: var(--vcx-danger);
  }
  .vcx-reset:active { background: rgba(217, 138, 138, 0.18); }

  @media (prefers-reduced-motion: reduce) {
    .vcx-panel.is-open,
    .vcx-scroll-hint .vcx-icon { animation: none; }
    .vcx-bar, .vcx-btn, .vcx-speed, .vcx-switch__track, .vcx-switch__track::before { transition: none; }
  }
  `;

  // ==========================================
  // 2. ICONS (Lucide-style, 24x24 grid, consistent 2px stroke)
  // ==========================================
  const svg = (inner, cls = "") =>
    `<svg class="vcx-icon ${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${inner}</svg>`;

  const ICON = {
    back: svg('<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>'),
    forward: svg('<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>'),
    settings: svg(
      '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    ),
    collapse: svg(
      '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
    ),
    expand: svg(
      '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
    ),
    close: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', "vcx-icon--sm"),
    pip: svg(
      '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
      "vcx-icon--sm",
    ),
    reset: svg(
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
      "vcx-icon--sm",
    ),
    chevronDown: svg('<path d="m6 9 6 6 6-6"/>', "vcx-icon--sm"),
    play: svg('<polygon points="6 3 20 12 6 21 6 3"/>', "vcx-icon--xs"),
    zap: svg(
      '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
      "vcx-icon--xs",
    ),
    fx: svg(
      '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
      "vcx-icon--xs",
    ),
    logo: svg(
      '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/>',
      "vcx-icon--sm",
    ),
  };

  // ==========================================
  // 3. BUILD THE UI (Shadow DOM)
  // ==========================================
  const seg = (id, label, options, note = "") => `
    <div class="vcx-field">
      <div class="vcx-field__label">${label}</div>
      <div class="vcx-seg" id="${id}" role="group" aria-label="${label}">
        ${options
          .map(
            ([v, t]) =>
              `<button type="button" class="vcx-seg__btn" data-val="${v}">${t}</button>`,
          )
          .join("")}
      </div>
      ${note ? `<div class="vcx-field__note">${note}</div>` : ""}
    </div>`;

  const toggle = (id, label) => `
    <label class="vcx-row">
      <span>${label}</span>
      <span class="vcx-switch">
        <input type="checkbox" class="vcx-switch__input" id="${id}">
        <span class="vcx-switch__track"></span>
      </span>
    </label>`;

  const section = (title, icon, content) => `
    <div class="vcx-section">
      <div class="vcx-section__title"><span>${title}</span></div>
      ${content}
    </div>`;

  const TEMPLATE = `
  <div class="vcx-scope">
    <div class="vcx-bar" id="vcx-bar">
      <button type="button" class="vcx-btn" id="vcx-btn-back" title="Jump backwards" aria-label="Jump backwards">${ICON.back}</button>
      <div class="vcx-time" id="vcx-time">
        <span class="vcx-time__cur" id="vcx-time-cur">0:00</span>
        <span class="vcx-time__sep">/</span>
        <span class="vcx-time__total" id="vcx-time-total">0:00</span>
        <span class="vcx-time__idle">No active video</span>
      </div>
      <button type="button" class="vcx-btn" id="vcx-btn-forward" title="Jump forwards" aria-label="Jump forwards">${ICON.forward}</button>
      <button type="button" class="vcx-speed" id="vcx-btn-speed" title="Cycle playback speed">1x</button>
      <span class="vcx-divider"></span>
      <button type="button" class="vcx-btn" id="vcx-btn-settings" title="Controller preferences" aria-label="Controller preferences">${ICON.settings}</button>
      <button type="button" class="vcx-btn vcx-btn--collapse" id="vcx-btn-collapse" title="Collapse controller" aria-label="Collapse controller">${ICON.collapse}</button>
    </div>

    <div class="vcx-panel" id="vcx-panel" role="dialog" aria-label="Video controller settings">
      <div class="vcx-panel__header">
        <div class="vcx-panel__title">${ICON.logo}<span>Settings</span></div>
        <button type="button" class="vcx-btn vcx-panel__close" id="vcx-btn-close" title="Close" aria-label="Close settings">${ICON.close}</button>
      </div>

      <div class="vcx-panel__body" id="vcx-panel-body">
        ${section(
          "Playback",
          ICON.play,
          `
          ${seg("vcx-seg-speed", "Speed", [
            ["0.5", "0.5x"],
            ["1", "1x"],
            ["1.25", "1.25x"],
            ["1.5", "1.5x"],
            ["2", "2x"],
            ["3", "3x"],
            ["4", "4x"],
          ])}
          ${toggle("vcx-toggle-speedlock", "Keep speed across videos")}
          ${toggle("vcx-toggle-repeat", "Repeat video (loop)")}
          ${seg("vcx-seg-skip", "Skip interval", [
            ["2", "2s"],
            ["5", "5s"],
            ["10", "10s"],
            ["30", "30s"],
            ["60", "60s"],
          ])}
          ${seg("vcx-seg-timeformat", "Time display", [
            ["auto", "Auto"],
            ["hms", "H:M:S"],
            ["minutes", "Minutes"],
          ])}
          <div class="vcx-row vcx-row--static">
            <span>Picture-in-picture</span>
            <button type="button" class="vcx-chip" id="vcx-btn-pip">${ICON.pip}<span>Open</span></button>
          </div>`,
        )}

        ${section(
          "Automation",
          ICON.zap,
          `
          ${toggle("vcx-toggle-adskip", "Auto-skip ads")}
          ${toggle("vcx-toggle-autoscroll", "Auto-scroll video feeds")}`,
        )}

        ${section(
          "Audio & video",
          ICON.fx,
          `
          ${seg(
            "vcx-seg-boost",
            "Audio booster",
            [
              ["1", "100%"],
              ["1.5", "150%"],
              ["2", "200%"],
              ["3", "300%"],
              ["4", "400%"],
            ],
            "May be silent on some cross-origin media.",
          )}
          ${seg("vcx-seg-bright", "Brightness", [
            ["50", "50%"],
            ["100", "100%"],
            ["150", "150%"],
            ["200", "200%"],
          ])}
          ${seg("vcx-seg-contrast", "Contrast", [
            ["50", "50%"],
            ["100", "100%"],
            ["150", "150%"],
            ["200", "200%"],
          ])}
          ${seg("vcx-seg-grayscale", "Grayscale", [
            ["0", "0%"],
            ["25", "25%"],
            ["50", "50%"],
            ["100", "100%"],
          ])}
          ${toggle("vcx-toggle-invert", "Invert colors")}
          ${seg("vcx-seg-blur", "Blur strength", [
            ["0", "0%"],
            ["25", "25%"],
            ["50", "50%"],
            ["75", "75%"],
            ["100", "100%"],
          ])}
          ${toggle("vcx-toggle-blur", "Blur video")}
          ${toggle("vcx-toggle-visible", "Always show controller")}`,
        )}

        <button type="button" class="vcx-reset" id="vcx-btn-reset">${ICON.reset}<span>Reset to defaults</span></button>
      </div>

      <div class="vcx-scroll-hint" aria-hidden="true">${ICON.chevronDown}</div>
    </div>
  </div>`;

  // Host element: unusual tag name + inline !important reset so the page's
  // own stylesheets cannot restyle it. Everything inside is shadow-isolated.
  const host = document.createElement("vcx-video-controller-7f3a9c");
  host.style.cssText = [
    "all: initial !important",
    "position: fixed !important",
    "top: 0 !important",
    "left: 0 !important",
    "width: 0 !important",
    "height: 0 !important",
    "z-index: 2147483647 !important",
    "display: block !important",
    "pointer-events: auto !important",
  ].join(";");

  const root = host.attachShadow({ mode: "closed" });
  const styleEl = document.createElement("style");
  styleEl.textContent = CSS;
  root.appendChild(styleEl);

  const wrapper = document.createElement("div");
  wrapper.innerHTML = TEMPLATE;
  root.appendChild(wrapper.firstElementChild);

  // documentElement (not body) so transformed <body> pages can't break position:fixed
  (document.documentElement || document.body).appendChild(host);

  const $ = (id) => root.getElementById(id);

  const bar = $("vcx-bar");
  const panel = $("vcx-panel");
  const panelBody = $("vcx-panel-body");
  const backBtn = $("vcx-btn-back");
  const forwardBtn = $("vcx-btn-forward");
  const speedBtn = $("vcx-btn-speed");
  const settingsBtn = $("vcx-btn-settings");
  const collapseBtn = $("vcx-btn-collapse");
  const closeBtn = $("vcx-btn-close");
  const timeBox = $("vcx-time");
  const timeCur = $("vcx-time-cur");
  const timeTotal = $("vcx-time-total");

  // ==========================================
  // 4. MASTER CONFIGURATION DEFAULT BOUNDS
  // ==========================================
  const defaultSettings = {
    skipInterval: 5,
    speedLock: false,
    lockedSpeed: 1.0,
    audioBoost: 1.0,
    videoBrightness: 100,
    videoContrast: 100,
    videoGrayscale: 0,
    videoInvert: false,
    videoBlur: false,
    videoBlurStrength: 0,
    repeatVideo: false,
    adSkipperEnabled: true,
    autoScrollEnabled: false,
    stayVisible: false,
    isCollapsed: false,
    timeFormat: "auto",
  };

  let uvcSettings = { ...defaultSettings };
  const audioCtxs = new WeakMap();

  // ==========================================
  // 5. SMALL UI HELPERS
  // ==========================================
  function setText(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }

  function setTime(current, total) {
    timeBox.classList.remove("is-idle");
    setText(timeCur, current);
    setText(timeTotal, total);
  }

  function setTimeIdle() {
    timeBox.classList.add("is-idle");
  }

  function updateScrollHint() {
    const remaining =
      panelBody.scrollHeight - panelBody.scrollTop - panelBody.clientHeight;
    panel.classList.toggle("has-more", remaining > 4);
  }

  panelBody.addEventListener("scroll", updateScrollHint, { passive: true });

  function clampBarIntoView() {
    const maxLeft = Math.max(0, window.innerWidth - bar.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - bar.offsetHeight);
    const left = parseFloat(bar.style.left);
    const top = parseFloat(bar.style.top);
    if (!isNaN(left))
      bar.style.left = `${Math.min(Math.max(0, left), maxLeft)}px`;
    if (!isNaN(top)) bar.style.top = `${Math.min(Math.max(0, top), maxTop)}px`;
  }

  function positionPanel() {
    const margin = 10;
    const gap = 8;
    const barRect = bar.getBoundingClientRect();
    const maxHeight = Math.min(420, window.innerHeight - margin * 2);
    panel.style.maxHeight = `${maxHeight}px`;

    const panelHeight = panel.offsetHeight;
    const panelWidth = panel.offsetWidth || 244;
    const spaceBelow = window.innerHeight - barRect.bottom - gap - margin;
    const spaceAbove = barRect.top - gap - margin;

    let top;
    if (panelHeight <= spaceBelow || spaceBelow >= spaceAbove) {
      top = barRect.bottom + gap;
    } else {
      top = barRect.top - gap - panelHeight;
    }
    top = Math.max(
      margin,
      Math.min(top, window.innerHeight - panelHeight - margin),
    );

    const left = Math.max(
      margin,
      Math.min(barRect.left, window.innerWidth - panelWidth - margin),
    );

    panel.style.top = `${top}px`;
    panel.style.left = `${left}px`;
    requestAnimationFrame(updateScrollHint);
  }

  function openPanel() {
    panel.classList.add("is-open");
    bar.classList.add("is-panel-open");
    settingsBtn.classList.add("is-active");
    positionPanel();
  }

  function closePanel() {
    panel.classList.remove("is-open");
    bar.classList.remove("is-panel-open");
    settingsBtn.classList.remove("is-active");
  }

  window.addEventListener("resize", () => {
    clampBarIntoView();
    if (panel.classList.contains("is-open")) positionPanel();
  });

  // ==========================================
  // 6. PRESERVATION LOGIC (CHROME STORAGE)
  // ==========================================
  function saveSettings() {
    chrome.storage.local.set({ uvcSettings });
  }

  function selectSegmentActive(containerId, value) {
    const container = $(containerId);
    if (!container) return;
    const buttons = container.querySelectorAll(".vcx-seg__btn");
    // Numeric settings compare as numbers; string settings by exact text.
    const numeric = value !== "" && value !== null && !isNaN(value);
    buttons.forEach((btn) => {
      const attr = btn.getAttribute("data-val");
      const match = numeric
        ? parseFloat(attr) === parseFloat(value)
        : attr === String(value);
      btn.classList.toggle("is-active", match);
    });
  }

  function applyCollapseState() {
    if (uvcSettings.isCollapsed) {
      bar.classList.add("is-collapsed");
      collapseBtn.innerHTML = ICON.expand;
      collapseBtn.title = "Expand controller";
      collapseBtn.setAttribute("aria-label", "Expand controller");
      closePanel();
    } else {
      bar.classList.remove("is-collapsed");
      collapseBtn.innerHTML = ICON.collapse;
      collapseBtn.title = "Collapse controller";
      collapseBtn.setAttribute("aria-label", "Collapse controller");
    }
    requestAnimationFrame(clampBarIntoView);
  }

  function loadSettings() {
    chrome.storage.local.get(["uvcSettings"], (result) => {
      if (result.uvcSettings) {
        uvcSettings = { ...uvcSettings, ...result.uvcSettings };
      }

      selectSegmentActive("vcx-seg-speed", uvcSettings.lockedSpeed);
      setText(speedBtn, `${uvcSettings.lockedSpeed}x`);

      selectSegmentActive("vcx-seg-skip", uvcSettings.skipInterval);
      selectSegmentActive("vcx-seg-timeformat", uvcSettings.timeFormat);
      selectSegmentActive("vcx-seg-boost", uvcSettings.audioBoost);
      selectSegmentActive("vcx-seg-bright", uvcSettings.videoBrightness);
      selectSegmentActive("vcx-seg-contrast", uvcSettings.videoContrast);
      selectSegmentActive("vcx-seg-grayscale", uvcSettings.videoGrayscale);
      selectSegmentActive("vcx-seg-blur", uvcSettings.videoBlurStrength);

      $("vcx-toggle-speedlock").checked = uvcSettings.speedLock;
      $("vcx-toggle-adskip").checked = uvcSettings.adSkipperEnabled;
      $("vcx-toggle-autoscroll").checked = uvcSettings.autoScrollEnabled;
      $("vcx-toggle-invert").checked = uvcSettings.videoInvert;
      $("vcx-toggle-blur").checked = uvcSettings.videoBlur;
      $("vcx-toggle-visible").checked = uvcSettings.stayVisible;

      updateRepeatUI();
      applyCollapseState();
    });
  }

  loadSettings();

  // ==========================================
  // 7. VIDEO ENHANCEMENT & SCROLL ENGINES
  // ==========================================
  function getActiveVideo() {
    const videos = Array.from(document.querySelectorAll("video"));
    return videos.find(
      (vid) => (!vid.paused || vid.seeking) && vid.readyState > 0,
    );
  }

  function findScrollableAncestor(el) {
    let node = el.parentElement;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      const overflow = style.overflowY;
      if (
        (overflow === "scroll" || overflow === "auto") &&
        node.scrollHeight > node.clientHeight
      ) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function applyVideoFilters(vid) {
    if (!vid) return;
    vid.style.filter = `
   brightness(${uvcSettings.videoBrightness}%)
   contrast(${uvcSettings.videoContrast}%)
   invert(${uvcSettings.videoInvert ? 1 : 0})
   grayscale(${uvcSettings.videoGrayscale}%)
   blur(${uvcSettings.videoBlur ? uvcSettings.videoBlurStrength / 5 : 0}px)
   `;
  }

  // Remember each video's own loop state so disabling Repeat restores it
  // instead of forcing looping off on players that loop by themselves.
  const repeatOriginals = new WeakMap();

  function applyRepeat(vid) {
    if (!vid) return;
    if (!repeatOriginals.has(vid)) {
      repeatOriginals.set(vid, vid.loop);
    }
    const desired = uvcSettings.repeatVideo || repeatOriginals.get(vid);
    if (vid.loop !== desired) {
      vid.loop = desired;
    }
  }

  function applyAudioBoost(vid, multiplier) {
    if (multiplier === 1.0 && !audioCtxs.has(vid)) return;

    try {
      let data = audioCtxs.get(vid);
      if (!data) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContext();
        const source = ctx.createMediaElementSource(vid);
        const gainNode = ctx.createGain();

        source.connect(gainNode);
        gainNode.connect(ctx.destination);

        data = { ctx, gainNode, source };
        audioCtxs.set(vid, data);
      }

      if (data.ctx.state === "suspended") {
        data.ctx.resume();
      }

      data.gainNode.gain.value = multiplier;
    } catch (err) {
      if (!vid.__uvc_audio_error) {
        console.warn("UVC Audio Booster configuration rejected:", err);
        vid.__uvc_audio_error = true;
      }
    }
  }

  function togglePiP() {
    const vid = getActiveVideo();
    if (!vid) return;

    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(console.error);
    } else {
      vid.requestPictureInPicture().catch(console.error);
    }
  }

  let scrollCooldown = false;
  function triggerFeedScroll() {
    if (scrollCooldown) return;
    scrollCooldown = true;

    setTimeout(() => {
      scrollCooldown = false;
    }, 3000);

    console.log(
      "Universal Video Controller: Video ended or looped, auto-advancing...",
    );

    const nextButtons = [
      document.querySelector('[aria-label="Next video"]'),
      document.querySelector('[data-e2e="arrow-right"]'),
      document.querySelector(".navigation-arrow.next"),
    ];
    for (let btn of nextButtons) {
      if (btn) {
        btn.click();
        return;
      }
    }

    const isInstagram = location.hostname.includes("instagram.com");
    const vid = getActiveVideo();
    if (vid) {
      const scrollTarget = findScrollableAncestor(vid);

      if (scrollTarget) {
        scrollTarget.scrollBy({
          top: scrollTarget.clientHeight,
          behavior: "smooth",
        });
        return;
      }

      if (isInstagram) {
        const rect = vid.getBoundingClientRect();
        const touchStartY = rect.top + rect.height * 0.7;
        const touchEndY = rect.top + rect.height * 0.1;
        const touchX = rect.left + rect.width / 2;

        const touchOpts = (y) => ({
          bubbles: true,
          cancelable: true,
          touches: [
            new Touch({
              identifier: Date.now(),
              target: vid,
              clientX: touchX,
              clientY: y,
              radiusX: 2,
              radiusY: 2,
              rotationAngle: 0,
              force: 1,
            }),
          ],
          changedTouches: [
            new Touch({
              identifier: Date.now(),
              target: vid,
              clientX: touchX,
              clientY: y,
              radiusX: 2,
              radiusY: 2,
              rotationAngle: 0,
              force: 1,
            }),
          ],
        });

        vid.dispatchEvent(new TouchEvent("touchstart", touchOpts(touchStartY)));
        setTimeout(() => {
          vid.dispatchEvent(new TouchEvent("touchmove", touchOpts(touchEndY)));
          setTimeout(() => {
            vid.dispatchEvent(new TouchEvent("touchend", touchOpts(touchEndY)));
          }, 80);
        }, 80);
        return;
      }
    }

    const arrowEvent = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      code: "ArrowDown",
      keyCode: 40,
      which: 40,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(arrowEvent);
    window.scrollBy({ top: window.innerHeight, behavior: "smooth" });
  }

  function formatTime(seconds) {
    const mode = uvcSettings.timeFormat || "auto";

    if (isNaN(seconds) || seconds === Infinity || seconds < 0) {
      return mode === "hms" ? "0:00:00" : "0:00";
    }

    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const ss = secs < 10 ? `0${secs}` : `${secs}`;

    // "hms" always shows hours; "auto" only adds them once the video
    // passes the one-hour mark. Everything else counts in minutes.
    if (mode === "hms" || (mode === "auto" && hours > 0)) {
      const mm = minutes < 10 ? `0${minutes}` : `${minutes}`;
      return `${hours}:${mm}:${ss}`;
    }

    const totalMinutes = Math.floor(total / 60);
    return `${totalMinutes}:${ss}`;
  }

  // ==========================================
  // 8. CONTROL OPERATIONS (CLICK, VELOCITY CYCLE)
  // ==========================================
  backBtn.addEventListener("click", () => {
    const vid = getActiveVideo();
    if (vid)
      vid.currentTime = Math.max(0, vid.currentTime - uvcSettings.skipInterval);
  });

  forwardBtn.addEventListener("click", () => {
    const vid = getActiveVideo();
    if (vid)
      vid.currentTime = Math.min(
        vid.duration,
        vid.currentTime + uvcSettings.skipInterval,
      );
  });

  const speeds = [1, 1.25, 1.5, 2, 3, 4, 0.5];
  let speedIndex = 0;
  speedBtn.addEventListener("click", () => {
    const vid = getActiveVideo();
    if (vid) {
      speedIndex = (speedIndex + 1) % speeds.length;
      const newSpeed = speeds[speedIndex];
      vid.playbackRate = newSpeed;

      uvcSettings.lockedSpeed = newSpeed;
      selectSegmentActive("vcx-seg-speed", newSpeed);
      setText(speedBtn, `${newSpeed}x`);
      saveSettings();
    }
  });

  function updateRepeatUI() {
    const toggleEl = $("vcx-toggle-repeat");
    if (toggleEl) toggleEl.checked = !!uvcSettings.repeatVideo;
  }

  function setRepeat(enabled) {
    uvcSettings.repeatVideo = enabled;
    updateRepeatUI();
    // Apply immediately, even if the video is paused right now.
    applyRepeat(getActiveVideo() || document.querySelector("video"));
    saveSettings();
  }

  // ==========================================
  // 9. DRAG, DROP, AND LOCK ACTION TRIGGERS
  // ==========================================
  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let offsetX = 0;
  let offsetY = 0;

  chrome.storage.local.get(["uvc_position"], (result) => {
    if (result.uvc_position) {
      bar.style.left = result.uvc_position.left;
      bar.style.top = result.uvc_position.top;
      requestAnimationFrame(clampBarIntoView);
    }
  });

  // Collapse button is a click target normally, but doubles as a drag handle
  // when the controller is collapsed into its round form.
  collapseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (dragMoved) return;
    uvcSettings.isCollapsed = !uvcSettings.isCollapsed;
    applyCollapseState();
    saveSettings();
  });

  bar.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    if (panel.classList.contains("is-open")) return;

    const onButton = e.target.closest("button");
    const isCollapsedHandle =
      onButton === collapseBtn && uvcSettings.isCollapsed;
    if (onButton && !isCollapsedHandle) return;

    e.preventDefault();
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const rect = bar.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDragging) return;

    if (
      !dragMoved &&
      Math.abs(e.clientX - dragStartX) < 4 &&
      Math.abs(e.clientY - dragStartY) < 4
    ) {
      return;
    }
    dragMoved = true;

    const newLeft = Math.max(
      0,
      Math.min(window.innerWidth - bar.offsetWidth, e.clientX - offsetX),
    );
    const newTop = Math.max(
      0,
      Math.min(window.innerHeight - bar.offsetHeight, e.clientY - offsetY),
    );

    bar.style.left = `${newLeft}px`;
    bar.style.top = `${newTop}px`;
  });

  document.addEventListener("mouseup", () => {
    if (!isDragging) return;
    isDragging = false;
    if (dragMoved) {
      chrome.storage.local.set({
        uvc_position: { left: bar.style.left, top: bar.style.top },
      });
      // Let the trailing click event see dragMoved before clearing it
      setTimeout(() => {
        dragMoved = false;
      }, 0);
    }
  });

  // Keep clicks / keys inside our UI from reaching the host page
  ["mousedown", "mouseup", "click", "dblclick", "keydown"].forEach((evt) => {
    panel.addEventListener(evt, (e) => e.stopPropagation());
  });
  bar.addEventListener("click", (e) => e.stopPropagation());
  bar.addEventListener("dblclick", (e) => e.stopPropagation());

  // ==========================================
  // 10. SETTINGS PREFERENCE GROUP LISTENERS
  // ==========================================
  settingsBtn.addEventListener("click", () => {
    if (panel.classList.contains("is-open")) {
      closePanel();
    } else {
      openPanel();
    }
  });

  closeBtn.addEventListener("click", closePanel);

  function setupSegmentListener(containerId, settingsKey, onChangeCallback) {
    const container = $(containerId);
    if (!container) return;
    container.addEventListener("click", (e) => {
      const btn = e.target.closest(".vcx-seg__btn");
      if (!btn) return;
      const raw = btn.getAttribute("data-val");
      const val = raw !== "" && !isNaN(raw) ? parseFloat(raw) : raw;
      uvcSettings[settingsKey] = val;
      selectSegmentActive(containerId, val);
      if (onChangeCallback) onChangeCallback(val);
      saveSettings();
    });
  }

  setupSegmentListener("vcx-seg-speed", "lockedSpeed", (val) => {
    setText(speedBtn, `${val}x`);
    const vid = getActiveVideo();
    if (vid) vid.playbackRate = val;
  });

  setupSegmentListener("vcx-seg-skip", "skipInterval");
  setupSegmentListener("vcx-seg-timeformat", "timeFormat");
  setupSegmentListener("vcx-seg-boost", "audioBoost");

  setupSegmentListener("vcx-seg-bright", "videoBrightness", () => {
    const vid = getActiveVideo();
    if (vid) applyVideoFilters(vid);
  });

  setupSegmentListener("vcx-seg-contrast", "videoContrast", () => {
    const vid = getActiveVideo();
    if (vid) applyVideoFilters(vid);
  });

  setupSegmentListener("vcx-seg-grayscale", "videoGrayscale", () => {
    const vid = getActiveVideo();
    if (vid) applyVideoFilters(vid);
  });

  setupSegmentListener("vcx-seg-blur", "videoBlurStrength", () => {
    document.querySelectorAll("video").forEach(applyVideoFilters);
  });

  $("vcx-toggle-speedlock").addEventListener("change", (e) => {
    uvcSettings.speedLock = e.target.checked;
    saveSettings();
  });

  $("vcx-toggle-repeat").addEventListener("change", (e) => {
    setRepeat(e.target.checked);
  });

  $("vcx-btn-pip").addEventListener("click", () => {
    togglePiP();
  });

  $("vcx-toggle-adskip").addEventListener("change", (e) => {
    uvcSettings.adSkipperEnabled = e.target.checked;
    saveSettings();
  });

  $("vcx-toggle-autoscroll").addEventListener("change", (e) => {
    uvcSettings.autoScrollEnabled = e.target.checked;
    saveSettings();
  });

  $("vcx-toggle-invert").addEventListener("change", (e) => {
    uvcSettings.videoInvert = e.target.checked;
    saveSettings();
  });

  $("vcx-toggle-blur").addEventListener("change", (e) => {
    uvcSettings.videoBlur = e.target.checked;
    uvcSettings.videoBlurStrength = e.target.checked ? 100 : 0;
    selectSegmentActive("vcx-seg-blur", uvcSettings.videoBlurStrength);
    const videos = document.querySelectorAll("video");
    videos.forEach(applyVideoFilters);
    saveSettings();
  });

  $("vcx-toggle-visible").addEventListener("change", (e) => {
    uvcSettings.stayVisible = e.target.checked;
    saveSettings();
  });

  $("vcx-btn-reset").addEventListener("click", () => {
    uvcSettings = { ...defaultSettings };
    const activeVideo = getActiveVideo();
    if (activeVideo) {
      applyVideoFilters(activeVideo);
      applyRepeat(activeVideo);
      applyAudioBoost(activeVideo, 1.0);
      activeVideo.playbackRate = 1.0;
    }
    updateRepeatUI();
    saveSettings();
    loadSettings();
  });

  // ==========================================
  // 11. RECURSIVE POLLING & LOOP END DETECTION
  // ==========================================
  let hideTimeout = null;
  let lastTime = 0;
  let lastVideo = null;

  setInterval(() => {
    const activeVideo = getActiveVideo();

    if (activeVideo || uvcSettings.stayVisible) {
      if (hideTimeout) {
        clearTimeout(hideTimeout);
        hideTimeout = null;
      }

      if (activeVideo) {
        setTime(
          formatTime(activeVideo.currentTime),
          formatTime(activeVideo.duration),
        );

        if (uvcSettings.autoScrollEnabled) {
          if (lastVideo !== activeVideo) {
            lastVideo = activeVideo;
            lastTime = activeVideo.currentTime;
          }

          const currTime = activeVideo.currentTime;
          const duration = activeVideo.duration;

          // While repeating, let the video loop instead of advancing the feed.
          if (duration > 0 && !uvcSettings.repeatVideo) {
            const nearEnd = duration - currTime < 0.4;
            const justLooped = currTime < lastTime && duration - lastTime < 1.2;

            if (nearEnd || justLooped) {
              triggerFeedScroll();
            }
          }
          lastTime = currTime;
        } else {
          lastTime = 0;
          lastVideo = null;
        }

        if (
          !uvcSettings.speedLock &&
          activeVideo.playbackRate !== speeds[speedIndex]
        ) {
          const actualIndex = speeds.indexOf(activeVideo.playbackRate);
          speedIndex = actualIndex >= 0 ? actualIndex : 0;
          setText(speedBtn, `${activeVideo.playbackRate}x`);
          selectSegmentActive("vcx-seg-speed", activeVideo.playbackRate);
        }

        if (
          uvcSettings.speedLock &&
          activeVideo.playbackRate !== uvcSettings.lockedSpeed
        ) {
          activeVideo.playbackRate = uvcSettings.lockedSpeed;
        }

        applyVideoFilters(activeVideo);
        applyRepeat(activeVideo);
        applyAudioBoost(activeVideo, uvcSettings.audioBoost);
      } else {
        setTimeIdle();
        lastTime = 0;
        lastVideo = null;
      }

      if (bar.style.display !== "flex") {
        bar.style.display = "flex";
        requestAnimationFrame(clampBarIntoView);
      }
    } else {
      lastTime = 0;
      lastVideo = null;
      if (!hideTimeout && bar.style.display !== "none") {
        hideTimeout = setTimeout(() => {
          bar.style.display = "none";
          closePanel();
          hideTimeout = null;
        }, 1000);
      }
    }
  }, 300);

  // ==========================================
  // 12. KEYBOARD EVENT SCRUBBING
  // ==========================================
  document.addEventListener("keydown", (event) => {
    const activeElement = document.activeElement;
    if (
      activeElement &&
      (activeElement.tagName === "INPUT" ||
        activeElement.tagName === "TEXTAREA" ||
        activeElement.isContentEditable)
    )
      return;

    const vid = getActiveVideo();
    if (!vid) return;

    if (event.key === "ArrowLeft") {
      vid.currentTime = Math.max(0, vid.currentTime - uvcSettings.skipInterval);
    }
    if (event.key === "ArrowRight") {
      vid.currentTime = Math.min(
        vid.duration,
        vid.currentTime + uvcSettings.skipInterval,
      );
    }
  });

  // ==========================================
  // 13. FEED AD DETECTION LOGIC
  // ==========================================
  setInterval(() => {
    if (!uvcSettings.adSkipperEnabled) return;

    const activeVideo = getActiveVideo();
    // Ignore ad-skipping logic if no video is actively playing, so it
    // doesn't scroll past Facebook text/image posts.
    if (!activeVideo) return;

    let isAdVisible = false;
    const vidRect = activeVideo.getBoundingClientRect();

    // Prevent skipping a genuine video just because a sidebar/footer ad
    // exists: the "Sponsored" label must be spatially near the video.
    const isAdRelatedToVideo = (adRect) => {
      const verticallyClose =
        Math.abs(adRect.top - vidRect.top) < vidRect.height + 400;
      const horizontallyClose =
        Math.abs(adRect.left - vidRect.left) < vidRect.width + 400;
      return verticallyClose && horizontallyClose;
    };

    const ariaElements = document.querySelectorAll(
      '[aria-label="Sponsored"], [aria-label="Ad"], [aria-label="Promoted"]',
    );
    for (let el of ariaElements) {
      const rect = el.getBoundingClientRect();
      if (
        rect.top >= 0 &&
        rect.bottom <= window.innerHeight &&
        rect.height > 0
      ) {
        if (isAdRelatedToVideo(rect)) {
          isAdVisible = true;
          break;
        }
      }
    }

    if (!isAdVisible) {
      const textElements = document.querySelectorAll("span, div, a");
      for (let el of textElements) {
        if (el.childElementCount < 2 && el.innerText) {
          const cleanText = el.innerText
            .replace(/[\u200B-\u200D\uFEFF\s\n]/g, "")
            .toLowerCase();
          if (
            cleanText === "sponsored" ||
            cleanText === "ad" ||
            cleanText === "promoted"
          ) {
            const rect = el.getBoundingClientRect();
            if (
              rect.top >= 0 &&
              rect.bottom <= window.innerHeight &&
              rect.height > 0
            ) {
              if (isAdRelatedToVideo(rect)) {
                isAdVisible = true;
                break;
              }
            }
          }
        }
      }
    }

    if (isAdVisible) {
      console.log("Universal Video Controller: Ad detected! Skipping...");

      const nextButtons = [
        document.querySelector('[aria-label="Next video"]'),
        document.querySelector('[data-e2e="arrow-right"]'),
      ];
      for (let btn of nextButtons) {
        if (btn) {
          btn.click();
          return;
        }
      }

      const arrowEvent = new KeyboardEvent("keydown", {
        key: "ArrowDown",
        code: "ArrowDown",
        keyCode: 40,
        which: 40,
        bubbles: true,
        cancelable: true,
      });

      document.dispatchEvent(arrowEvent);
      if (activeVideo) {
        activeVideo.dispatchEvent(arrowEvent);
      }

      window.scrollBy({ top: window.innerHeight, behavior: "smooth" });

      const scrollContainers = document.querySelectorAll(
        'div[style*="overflow-y: scroll"], div[style*="overflow-y: auto"], div[style*="overflow: auto"]',
      );
      scrollContainers.forEach((container) => {
        container.scrollBy({ top: window.innerHeight, behavior: "smooth" });
      });
    }
  }, 500);
})();
