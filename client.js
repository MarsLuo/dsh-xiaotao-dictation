window.__ModuleLoader__.load({
  id: 'dsh-xiaotao-dictation',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'dictation-review'
    const API = '/api/dictation-review'
    // Keep in sync with package.json so the page itself can show which client is loaded.
    const PLUGIN_VERSION = '1.8.0'
    const SUBJECTS = ['en', 'zh']
    const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
    const MAX_ENTRIES = 300
    const MAX_IMAGE_BYTES = 20 * 1024 * 1024
    const MIME_BY_EXT = {
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
      bmp: 'image/bmp', gif: 'image/gif', tif: 'image/tiff', tiff: 'image/tiff',
    }
    const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/bmp', 'image/gif', 'image/tiff'])

    // Styling is embedded so the single-file web bundle has no separate asset request.
    const STYLE_TEXT = String.raw`/* 小桃听写 · 独立样式，全部作用域限定在 dr- 前缀内 */

.dr-app,
.dr-modal-layer,
.dr-toast-layer {
  --dr-paper: #f5f0e5;
  --dr-surface: #fffdf8;
  --dr-surface-2: #faf6ed;
  --dr-tabs-bg: #eee7da;
  --dr-frame-bg: #e8dfce;
  --dr-ink: #27343c;
  --dr-ink-2: #586672;
  --dr-ink-3: #8a918e;
  --dr-line: #e8dfcf;
  --dr-line-2: #d2c5ae;
  --dr-brand: #b14831;
  --dr-brand-bright: #de674d;
  --dr-brand-soft: #fcebe4;
  --dr-blue: #2f6483;
  --dr-blue-soft: #e8f1f7;
  --dr-amber: #956019;
  --dr-amber-soft: #faedd3;
  --dr-green: #266f58;
  --dr-green-soft: #e3f2ea;
  --dr-violet: #63508a;
  --dr-violet-soft: #ede8f6;
  --dr-gray-soft: #edf0ee;
  --dr-danger: #b13f34;
  --dr-danger-soft: #fae8e2;
  --dr-wrong-bg: #fdf6ef;
  --dr-wrong-line: #f0dfd1;
  --dr-success-bg: #f3faf6;
  --dr-success-line: #d3e9de;
  --dr-danger-bg: #fdf4f1;
  --dr-danger-line: #f2d9d2;
  --dr-overlay: rgba(18, 28, 33, 0.58);
  --dr-selected-bg: linear-gradient(155deg, #29444c, #3b6062);
  --dr-shadow: 0 14px 32px -24px rgba(62, 44, 20, 0.32), 0 2px 6px rgba(62, 44, 20, 0.04);
  --dr-shadow-pop: 0 30px 70px -24px rgba(15, 25, 30, 0.58);
  --dr-font: "Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Segoe UI", system-ui, sans-serif;
  --dr-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STZhongsong", "SimSun", Georgia, serif;
  --dr-mono: ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace;
  color-scheme: light;
}

.dr-app {
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--dr-line-2) transparent;
  padding: 22px clamp(14px, 2.2vw, 32px) 26px;
  color: var(--dr-ink);
  font-family: var(--dr-font);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  background:
    radial-gradient(1100px 440px at 92% -10%, rgba(221, 155, 108, 0.14), transparent 62%),
    radial-gradient(900px 460px at -8% 108%, rgba(92, 139, 139, 0.12), transparent 60%),
    var(--dr-paper);
}

.dr-app *,
.dr-app *::before,
.dr-app *::after,
.dr-modal-layer *,
.dr-modal-layer *::before,
.dr-modal-layer *::after,
.dr-toast-layer *,
.dr-toast-layer *::before,
.dr-toast-layer *::after {
  box-sizing: border-box;
}

.dr-app button,
.dr-app input,
.dr-app textarea,
.dr-app select,
.dr-modal-layer button,
.dr-modal-layer input,
.dr-modal-layer textarea,
.dr-modal-layer select,
.dr-toast-layer button {
  font-family: inherit;
}

.dr-shell {
  width: 100%;
  max-width: 1380px;
  margin: 0 auto;
}

.dr-visually-hidden {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}

/* ---------- Hero ---------- */

.dr-hero {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  padding: 25px 30px;
  color: #fffaf0;
  overflow: hidden;
  border-radius: 28px;
  background:
    linear-gradient(112deg, #263a44 0%, #2d4a52 54%, #3a5c57 100%);
  box-shadow:
    0 26px 44px -30px rgba(25, 47, 52, 0.72),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.dr-hero::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(280px 240px at 93% 8%, rgba(250, 205, 146, 0.22), transparent 70%),
    radial-gradient(340px 220px at 66% 118%, rgba(102, 164, 157, 0.22), transparent 72%),
    repeating-linear-gradient(0deg, transparent 0 27px, rgba(255, 248, 232, 0.035) 27px 28px);
  opacity: 0.95;
}

.dr-hero::after {
  content: "";
  position: absolute;
  left: 30px;
  right: 30px;
  bottom: 0;
  height: 1px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 231, 195, 0.36), transparent);
}

.dr-brand {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  flex: 1 1 340px;
}

.dr-brand-mark-wrap {
  flex: none;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 18px;
  background: rgba(255, 249, 238, 0.96);
  box-shadow:
    0 12px 22px -12px rgba(10, 24, 27, 0.55),
    inset 0 -2px 0 rgba(124, 85, 42, 0.12);
  transform: rotate(-3deg);
}

.dr-brand-mark {
  display: block;
  overflow: visible;
  filter: drop-shadow(0 2px 2px rgba(90, 54, 24, 0.14));
}

.dr-brand-copy {
  min-width: 0;
}

.dr-eyebrow {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.dr-hero .dr-eyebrow {
  color: #f2cea1;
  font-size: 11px;
}

.dr-hero h1 {
  margin: 3px 0 4px;
  color: #fffaf0;
  font-family: var(--dr-serif);
  font-size: clamp(26px, 2.5vw, 35px);
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 0 rgba(0, 0, 0, 0.15);
}

.dr-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 9px;
  margin: 3px 0 4px;
}

.dr-hero .dr-title-line h1 {
  margin: 0;
}

.dr-version-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid rgba(255, 232, 190, 0.34);
  border-radius: 999px;
  background: rgba(255, 248, 232, 0.1);
  color: #ffe2b0;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 0.03em;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.dr-sub {
  margin: 0;
  color: rgba(255, 247, 233, 0.76);
  font-size: 13px;
  line-height: 1.6;
  letter-spacing: 0.03em;
}

.dr-hero-side {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 14px;
  min-width: 0;
}

.dr-hero-stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 7px;
}

.dr-hero-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.085);
  color: rgba(255, 249, 237, 0.91);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.3;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(4px);
}

.dr-hero-chip svg {
  flex: none;
  opacity: 0.95;
}

.dr-hero-chip.is-date {
  color: #fffaf0;
  background: rgba(255, 255, 255, 0.14);
}

.dr-hero-chip.is-danger {
  color: #ffe6db;
  background: rgba(232, 108, 78, 0.25);
  border-color: rgba(255, 177, 150, 0.3);
}

.dr-hero-chip.is-blue {
  color: #e3f3fa;
  background: rgba(94, 158, 190, 0.25);
  border-color: rgba(166, 215, 238, 0.25);
}

.dr-hero-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 9px;
}

.dr-hero .dr-button-ghost {
  color: #fff8e9;
  border-color: rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.09);
}

.dr-hero .dr-button-ghost:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.26);
}

.dr-add-button {
  border-color: #f48c71;
  background: linear-gradient(180deg, #e77659, #db5f45);
  color: #fffaf5 !important;
  box-shadow:
    0 10px 20px -9px rgba(15, 16, 13, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.25);
}

/* ---------- Buttons & generic controls ---------- */

.dr-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 8px 15px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: var(--dr-ink);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.dr-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.dr-button:active:not(:disabled) {
  transform: translateY(0);
}

.dr-button:disabled {
  opacity: 0.52;
  cursor: not-allowed;
  pointer-events: none;
  box-shadow: none;
}

.dr-button svg {
  flex: none;
}

.dr-button-sm {
  min-height: 30px;
  padding: 6px 11px;
  border-radius: 9px;
  font-size: 12px;
  gap: 5px;
}

.dr-button-primary {
  border-color: var(--dr-brand-bright);
  background: linear-gradient(180deg, #e27156, var(--dr-brand-bright));
  color: #fffaf6;
  box-shadow: 0 8px 16px -11px rgba(155, 55, 35, 0.6);
}

.dr-button-primary:hover:not(:disabled) {
  background: linear-gradient(180deg, #e67d62, #d85e44);
  box-shadow: 0 11px 19px -11px rgba(155, 55, 35, 0.65);
}

.dr-button-ghost {
  border-color: var(--dr-line);
  background: var(--dr-surface);
  color: var(--dr-ink);
}

.dr-button-ghost:hover:not(:disabled) {
  border-color: var(--dr-line-2);
  background: var(--dr-surface-2);
}

.dr-button-quiet {
  border-color: transparent;
  background: transparent;
  color: var(--dr-ink-2);
}

.dr-button-quiet:hover:not(:disabled) {
  background: var(--dr-gray-soft);
  color: var(--dr-ink);
}

.dr-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--dr-ink-2);
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.dr-icon-button:hover:not(:disabled) {
  border-color: var(--dr-line);
  background: var(--dr-surface-2);
  color: var(--dr-ink);
}

.dr-icon-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dr-icon-button-sm {
  width: 28px;
  height: 28px;
  border-radius: 8px;
}

.dr-link-button {
  display: inline-flex;
  align-items: center;
  padding: 2px 3px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dr-brand);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: rgba(177, 72, 49, 0.35);
  text-underline-offset: 3px;
}

.dr-link-button:hover {
  color: var(--dr-brand-bright);
  text-decoration-color: currentColor;
}

.dr-app button:focus-visible,
.dr-app a:focus-visible,
.dr-app input:focus-visible,
.dr-app select:focus-visible,
.dr-app textarea:focus-visible,
.dr-modal-layer button:focus-visible,
.dr-modal-layer input:focus-visible,
.dr-modal-layer select:focus-visible,
.dr-modal-layer textarea:focus-visible {
  outline: 2px solid var(--dr-brand-bright);
  outline-offset: 2px;
}

.dr-app .dr-button:focus-visible,
.dr-hero .dr-button:focus-visible {
  outline-offset: 3px;
}

/* ---------- Cards & layout ---------- */

.dr-card {
  position: relative;
  min-width: 0;
  border: 1px solid var(--dr-line);
  border-radius: 24px;
  background: var(--dr-surface);
  box-shadow: var(--dr-shadow);
}

.dr-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.46fr) minmax(350px, 0.92fr);
  align-items: start;
  gap: 22px;
  margin-top: 22px;
}

.dr-col-main,
.dr-col-side {
  display: flex;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
}

.dr-col-side {
  position: sticky;
  top: 16px;
}

.dr-refresh-banner {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  padding: 8px 12px;
  border: 1px solid rgba(149, 96, 25, 0.16);
  border-radius: 12px;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
  font-size: 12.3px;
  line-height: 1.5;
}

.dr-refresh-banner > span {
  flex: 1;
  min-width: 0;
}

.dr-refresh-banner .dr-link-button {
  color: var(--dr-amber);
}

.dr-footnote {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 5px;
  margin: 16px 0 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  line-height: 1.5;
  text-align: center;
}

.dr-version-foot {
  flex: none;
  margin-left: 3px;
  padding-left: 9px;
  border-left: 1px solid var(--dr-line-2);
  color: var(--dr-ink-2);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}

/* ---------- Calendar ---------- */

.dr-calendar {
  padding: 21px 24px 17px;
}

.dr-cal-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dr-cal-heading {
  min-width: 0;
}

.dr-cal-heading h2 {
  margin: 3px 0 0;
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 23px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.03em;
}

.dr-cal-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.dr-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-top: 13px;
  padding: 0 1px;
}

.dr-weekday {
  padding: 3px 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: center;
}

.dr-weekday.is-weekend {
  color: var(--dr-brand);
}

.dr-cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-top: 3px;
}

.dr-day-blank {
  min-height: 82px;
}

.dr-day-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 4px;
  min-width: 0;
  min-height: 82px;
  padding: 8px 8px 7px;
  overflow: hidden;
  border: 1px solid var(--dr-line);
  border-radius: 14px;
  background: var(--dr-surface);
  color: var(--dr-ink);
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease;
}

.dr-day-cell:hover {
  border-color: var(--dr-line-2);
  background: var(--dr-surface-2);
  box-shadow: 0 6px 14px -10px rgba(54, 42, 21, 0.42);
  transform: translateY(-1px);
}

.dr-day-cell.has-wrong:not(.is-selected) {
  background:
    linear-gradient(180deg, rgba(222, 103, 77, 0.075), transparent 76%),
    var(--dr-surface);
}

.dr-day-cell.has-tasks:not(.is-selected):not(.has-wrong) {
  background:
    linear-gradient(180deg, rgba(63, 124, 158, 0.06), transparent 76%),
    var(--dr-surface);
}

.dr-day-cell.is-today:not(.is-selected) {
  border-color: var(--dr-brand-bright);
  box-shadow:
    inset 0 0 0 1px var(--dr-brand-bright),
    0 6px 15px -11px rgba(163, 64, 43, 0.5);
}

.dr-day-cell.is-selected {
  border-color: #2b4750;
  background: var(--dr-selected-bg);
  color: #fffaf0;
  box-shadow:
    0 12px 23px -13px rgba(26, 49, 55, 0.68),
    inset 0 1px 0 rgba(255, 255, 255, 0.13);
}

.dr-day-cell.is-selected:hover {
  border-color: #2b4750;
  background: var(--dr-selected-bg);
}

.dr-day-number {
  color: var(--dr-ink);
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  letter-spacing: 0.01em;
}

.dr-day-cell.is-weekend .dr-day-number {
  color: var(--dr-brand);
}

.dr-day-cell.is-weekend.is-selected .dr-day-number,
.dr-day-cell.is-selected .dr-day-number {
  color: #fffaf0;
}

.dr-day-cell.is-today:not(.is-selected) .dr-day-number {
  color: var(--dr-brand);
}

.dr-today-dot {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dr-brand-bright);
  box-shadow: 0 0 0 3px rgba(222, 103, 77, 0.15);
}

.dr-day-cell.is-today:not(.is-selected) .dr-today-dot {
  box-shadow: 0 0 0 3px rgba(222, 103, 77, 0.18);
}

.dr-day-cell.is-selected .dr-today-dot {
  background: #ffd29b;
  box-shadow: 0 0 0 3px rgba(255, 210, 155, 0.18);
}

.dr-day-chips {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  width: 100%;
  margin-top: auto;
}

.dr-day-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  padding: 2px 5px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dr-day-chip svg {
  flex: none;
}

.dr-day-chip.is-wrong {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-day-chip.is-tasks {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-day-chip.is-done {
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-day-chip.is-missed {
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-chip-dot {
  flex: none;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.82;
}

.dr-day-cell.is-selected .dr-day-chip {
  border: 1px solid transparent;
}

.dr-day-cell.is-selected .dr-day-chip.is-wrong {
  background: rgba(255, 173, 149, 0.23);
  border-color: rgba(255, 185, 163, 0.15);
  color: #ffe1d7;
}

.dr-day-cell.is-selected .dr-day-chip.is-tasks {
  background: rgba(156, 211, 232, 0.21);
  border-color: rgba(178, 225, 241, 0.15);
  color: #dff4fc;
}

.dr-day-cell.is-selected .dr-day-chip.is-done {
  background: rgba(151, 223, 193, 0.21);
  border-color: rgba(174, 233, 208, 0.15);
  color: #d8f5e6;
}

.dr-day-cell.is-selected .dr-day-chip.is-missed {
  background: rgba(247, 203, 135, 0.22);
  border-color: rgba(255, 218, 165, 0.15);
  color: #ffe9c2;
}

.dr-cal-foot {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 13px;
  padding-top: 11px;
  border-top: 1px dashed var(--dr-line);
}

.dr-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 14px;
}

.dr-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.4;
}

.dr-legend-swatch {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 3px;
  background: var(--dr-gray-soft);
}

.dr-legend-swatch.is-wrong {
  background: var(--dr-danger-soft);
  box-shadow: inset 0 0 0 1px rgba(177, 63, 52, 0.32);
}

.dr-legend-swatch.is-tasks {
  background: var(--dr-blue-soft);
  box-shadow: inset 0 0 0 1px rgba(47, 100, 131, 0.3);
}

.dr-legend-swatch.is-done {
  background: var(--dr-green-soft);
  box-shadow: inset 0 0 0 1px rgba(38, 111, 88, 0.3);
}

.dr-legend-swatch.is-missed {
  background: var(--dr-amber-soft);
  box-shadow: inset 0 0 0 1px rgba(149, 96, 25, 0.3);
}

.dr-cal-tip {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-cal-tip svg {
  flex: none;
  margin-top: 1px;
}

/* ---------- Selected day ---------- */

.dr-day {
  padding: 20px 24px 18px;
}

.dr-day-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 9px 12px;
}

.dr-day-date-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}

.dr-day-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  margin: 0 2px;
  min-width: 0;
}

.dr-day-heading h2 {
  margin: 0;
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.dr-today-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
}

.dr-day-add {
  margin-left: auto;
}

.dr-day-body {
  display: flex;
  flex-direction: column;
  margin-top: 13px;
}

.dr-day-section {
  min-width: 0;
}

.dr-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 7px 9px;
  margin-bottom: 9px;
}

.dr-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dr-section-title h3 {
  margin: 0;
  color: var(--dr-ink);
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.02em;
}

.dr-section-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-section-icon.is-wrong {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-section-icon.is-tasks {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 25px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
}

.dr-count-pill.is-wrong {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-count-pill.is-tasks {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-day-divider {
  height: 1px;
  margin: 15px 0 13px;
  background: linear-gradient(90deg, var(--dr-line), transparent);
}

.dr-day-section + .dr-day-divider + .dr-day-section {
  padding-top: 0;
}

.dr-wrong-list,
.dr-task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dr-wrong-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  align-items: stretch;
  gap: 7px;
}

.dr-wrong-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 8px 9px;
  border: 1px solid var(--dr-wrong-line);
  border-radius: 12px;
  background: var(--dr-wrong-bg);
}

.dr-wrong-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dr-wrong-delete {
  width: 26px;
  height: 26px;
  margin: -2px -2px 0 0;
  color: var(--dr-ink-3);
}

.dr-wrong-delete:hover:not(:disabled) {
  border-color: var(--dr-danger-line);
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-wrong-wordline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
}

.dr-wrong-word {
  color: var(--dr-ink);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.dr-inline-high {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.45;
  white-space: nowrap;
}

.dr-wrong-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 4px;
  color: var(--dr-ink-2);
  font-size: 10.8px;
  line-height: 1.45;
}

.dr-wrong-time {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-variant-numeric: tabular-nums;
}

.dr-meta-sep {
  color: var(--dr-ink-3);
}

.dr-photo-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--dr-blue);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.4;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
  text-decoration-color: rgba(47, 100, 131, 0.4);
}

.dr-photo-link:hover {
  color: var(--dr-brand);
  text-decoration-color: currentColor;
}

.dr-task-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dr-progress-label {
  color: var(--dr-ink-2);
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dr-task-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
  padding: 10px 12px;
  border: 1px solid var(--dr-line);
  border-radius: 14px;
  background: var(--dr-surface);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease,
    opacity 0.16s ease;
}

.dr-task-row.is-pending {
  border-color: var(--dr-line-2);
  background: linear-gradient(180deg, var(--dr-surface), var(--dr-surface-2));
  box-shadow: 0 5px 13px -10px rgba(56, 42, 20, 0.35);
}

.dr-task-row.is-correct {
  border-color: var(--dr-success-line);
  background: var(--dr-success-bg);
}

.dr-task-row.is-wrong {
  border-color: var(--dr-danger-line);
  background: var(--dr-danger-bg);
}

.dr-task-row.is-projected {
  border-style: dashed;
  background: var(--dr-surface-2);
}

.dr-task-row.is-missed {
  background: var(--dr-surface-2);
  opacity: 0.78;
}

.dr-task-index {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--dr-line);
  border-radius: 50%;
  background: var(--dr-surface);
  color: var(--dr-ink-2);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.dr-task-index.is-pending {
  border-color: rgba(222, 103, 77, 0.28);
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
}

.dr-task-index.is-projected {
  border-style: dashed;
  background: var(--dr-surface-2);
  color: var(--dr-ink-3);
}

.dr-task-index.is-missed {
  border-color: rgba(149, 96, 25, 0.25);
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-task-index.is-correct {
  border-color: rgba(38, 111, 88, 0.24);
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-task-index.is-wrong {
  border-color: rgba(177, 63, 52, 0.22);
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-task-main {
  flex: 1 1 160px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dr-task-wordline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 7px;
  min-width: 0;
}

.dr-task-word {
  color: var(--dr-ink);
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.dr-task-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 7px;
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.dr-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.55;
  white-space: nowrap;
}

.dr-pill.is-neutral {
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-pill.is-success {
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-pill.is-danger {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-pill.is-missed {
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-pill.is-overdue {
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
}

.dr-task-next {
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.dr-task-next.is-success {
  color: var(--dr-green);
}

.dr-task-next.is-danger {
  color: var(--dr-brand);
}

.dr-task-actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.dr-result-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 64px;
  height: 33px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-family: inherit;
  font-size: 12.3px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.dr-result-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.dr-result-button:disabled {
  opacity: 0.55;
  cursor: wait;
}

.dr-result-button.is-correct {
  border-color: rgba(38, 111, 88, 0.18);
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-result-button.is-correct:hover:not(:disabled) {
  border-color: rgba(38, 111, 88, 0.34);
  background: rgba(38, 111, 88, 0.15);
  box-shadow: 0 5px 12px -8px rgba(38, 111, 88, 0.5);
}

.dr-result-button.is-wrong {
  border-color: rgba(177, 63, 52, 0.16);
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-result-button.is-wrong:hover:not(:disabled) {
  border-color: rgba(177, 63, 52, 0.32);
  background: rgba(177, 63, 52, 0.14);
  box-shadow: 0 5px 12px -8px rgba(177, 63, 52, 0.45);
}

.dr-complete-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid var(--dr-success-line);
  border-radius: 12px;
  background: var(--dr-green-soft);
  color: var(--dr-green);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.55;
}

.dr-complete-banner.has-wrong {
  border-color: rgba(149, 96, 25, 0.24);
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-complete-banner p {
  margin: 0;
}

.dr-complete-icon {
  flex: none;
  display: inline-flex;
}

.dr-day-note {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 10px 0 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-day-note svg {
  flex: none;
  margin-top: 1px;
}

.dr-backfill-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid rgba(149, 96, 25, 0.24);
  border-radius: 12px;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
  font-size: 12px;
  line-height: 1.6;
}

.dr-backfill-banner > svg {
  flex: none;
  margin-top: 2px;
}

.dr-backfill-copy {
  min-width: 0;
}

.dr-backfill-copy strong {
  display: block;
  font-size: 12.5px;
  font-weight: 800;
  line-height: 1.5;
}

.dr-backfill-copy p {
  margin: 2px 0 0;
}

.dr-backfill-banner.is-closed {
  border-color: var(--dr-line);
  background: var(--dr-surface-2);
  color: var(--dr-ink-2);
}

.dr-task-row.is-missed.is-backfillable {
  border-color: var(--dr-line-2);
  border-style: dashed;
  background: var(--dr-surface);
  opacity: 1;
}

.dr-task-actions.dr-backfill-actions .dr-result-button {
  border-style: dashed;
}

/* ---------- Badges, marks, pills ---------- */

.dr-subject-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 10.5px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.01em;
}

.dr-subject-badge.is-en {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-subject-badge.is-zh {
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
  font-size: 12px;
  letter-spacing: 0;
}

.dr-subject-badge.is-small {
  width: 23px;
  height: 23px;
  border-radius: 7px;
  font-size: 9.5px;
}

.dr-subject-badge.is-zh.is-small {
  font-size: 11px;
}

.dr-mark {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.35;
  white-space: nowrap;
}

.dr-mark.is-recent {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-mark.is-high {
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-mark.is-mastered {
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

/* ---------- Word notebook ---------- */

.dr-vocab {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 48px);
  overflow: hidden;
}

.dr-vocab-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 20px 21px 0;
}

.dr-vocab-head > div {
  min-width: 0;
}

.dr-vocab-title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 5px 9px;
  margin-top: 4px;
}

.dr-vocab-title-line h2 {
  margin: 0;
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 23px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.03em;
}

.dr-vocab-count {
  color: var(--dr-ink-3);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.dr-vocab-add {
  flex: none;
}

.dr-vocab-rule {
  margin: 7px 21px 0;
  color: var(--dr-ink-2);
  font-size: 11.8px;
  line-height: 1.6;
}

.dr-vocab-controls {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 21px 12px;
}

.dr-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  border-radius: 12px;
  background: var(--dr-tabs-bg);
}

.dr-tab {
  flex: 1 1 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 6px 6px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--dr-ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.dr-tab:hover {
  color: var(--dr-ink);
}

.dr-tab.is-active {
  background: var(--dr-surface);
  color: var(--dr-ink);
  box-shadow:
    0 2px 6px rgba(58, 42, 20, 0.10),
    inset 0 0 0 1px rgba(220, 205, 180, 0.28);
}

.dr-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: rgba(88, 102, 114, 0.09);
  color: var(--dr-ink-2);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.55;
  font-variant-numeric: tabular-nums;
}

.dr-tab.is-active .dr-tab-count {
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
}

.dr-vocab-tools {
  display: flex;
  align-items: center;
  gap: 7px;
}

.dr-search {
  flex: 1 1 110px;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 34px;
  padding: 0 7px 0 9px;
  border: 1px solid var(--dr-line);
  border-radius: 10px;
  background: var(--dr-surface-2);
  color: var(--dr-ink-3);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease;
}

.dr-search:focus-within {
  border-color: var(--dr-brand-bright);
  background: var(--dr-surface);
  box-shadow: 0 0 0 3px rgba(222, 103, 77, 0.11);
}

.dr-search > svg {
  flex: none;
}

.dr-search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--dr-ink);
  font-size: 12.3px;
  line-height: 1.4;
}

.dr-search input::placeholder {
  color: var(--dr-ink-3);
  opacity: 0.9;
}

.dr-search input::-webkit-search-cancel-button {
  display: none;
}

.dr-search-clear {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 21px;
  height: 21px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--dr-ink-2);
  cursor: pointer;
}

.dr-search-clear:hover {
  background: var(--dr-gray-soft);
  color: var(--dr-ink);
}

.dr-sort {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  color: var(--dr-ink-2);
}

.dr-sort select {
  appearance: none;
  -webkit-appearance: none;
  height: 34px;
  max-width: 112px;
  padding: 0 26px 0 9px;
  border: 1px solid var(--dr-line);
  border-radius: 10px;
  outline: none;
  background: var(--dr-surface-2);
  color: var(--dr-ink-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
}

.dr-sort select:hover {
  border-color: var(--dr-line-2);
  color: var(--dr-ink);
}

.dr-sort > svg {
  position: absolute;
  right: 7px;
  pointer-events: none;
  color: var(--dr-ink-3);
}

.dr-vocab-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 0 10px 11px;
  overflow-y: auto;
  border-top: 1px solid var(--dr-line);
  background: linear-gradient(180deg, var(--dr-surface-2), var(--dr-surface) 34%);
  scrollbar-width: thin;
  scrollbar-color: var(--dr-line-2) transparent;
}

.dr-vocab-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
  align-items: stretch;
  gap: 8px;
  margin: 0;
  padding: 10px 0 2px;
  list-style: none;
}

.dr-vocab-item {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--dr-line);
  border-radius: 14px;
  background: var(--dr-surface);
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}

.dr-vocab-item:hover {
  border-color: var(--dr-line-2);
  box-shadow: 0 6px 14px -12px rgba(56, 42, 20, 0.3);
}

.dr-vocab-item.is-open {
  grid-column: 1 / -1;
  border-color: var(--dr-line-2);
  background: var(--dr-surface);
  box-shadow:
    inset 0 0 0 1px var(--dr-line),
    0 5px 14px -10px rgba(56, 42, 20, 0.28);
}

.dr-vocab-row {
  position: relative;
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 7px 8px;
  width: 100%;
  padding: 9px 10px 8px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--dr-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.dr-vocab-row:hover {
  background: rgba(214, 194, 155, 0.14);
}

.dr-vocab-item.is-open .dr-vocab-row {
  border-radius: 14px 14px 0 0;
}

.dr-vocab-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dr-vocab-wordline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 5px;
  min-width: 0;
  padding-right: 16px;
}

.dr-vocab-word {
  color: var(--dr-ink);
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.01em;
  overflow-wrap: anywhere;
}

.dr-vocab-item.is-mastered .dr-vocab-word {
  color: var(--dr-ink-2);
}

.dr-vocab-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 7px;
  color: var(--dr-ink-2);
  font-size: 10.8px;
  line-height: 1.45;
  font-variant-numeric: tabular-nums;
}

.dr-vocab-wrong-count {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  color: var(--dr-danger);
  font-weight: 700;
}

.dr-vocab-side {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 5px 5px;
  width: 100%;
  min-width: 0;
  padding-top: 7px;
  border-top: 1px dashed var(--dr-line);
  white-space: nowrap;
}

.dr-vocab-next {
  flex: 0 1 auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  justify-content: center;
  min-width: 0;
  max-width: 100%;
  padding: 2px 6px;
  border: 1px solid var(--dr-line);
  border-radius: 999px;
  background: var(--dr-surface-2);
  color: var(--dr-ink-2);
  font-size: 10.4px;
  font-weight: 600;
  line-height: 1.45;
  font-variant-numeric: tabular-nums;
}

.dr-vocab-next svg {
  flex: none;
}

.dr-vocab-next.is-due {
  border-color: rgba(222, 103, 77, 0.25);
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
  font-weight: 700;
}

.dr-vocab-next.is-mastered {
  border-color: rgba(38, 111, 88, 0.2);
  background: var(--dr-green-soft);
  color: var(--dr-green);
  font-weight: 700;
}

.dr-vocab-progress {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  color: var(--dr-ink-3);
  font-size: 10px;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}

.dr-progress-track {
  display: block;
  flex: none;
  width: 28px;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dr-tabs-bg);
}

.dr-progress-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--dr-brand-bright), #e5a45e);
  transition: width 0.3s ease;
}

.dr-vocab-item.is-mastered .dr-progress-fill {
  background: linear-gradient(90deg, #47947a, #7fc3a8);
}

.dr-progress-text {
  min-width: 24px;
  text-align: right;
}

.dr-vocab-chevron {
  position: absolute;
  top: 9px;
  right: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--dr-ink-3);
  line-height: 0;
}

.dr-vocab-history {
  min-width: 0;
  margin: 0 10px 10px;
  padding: 9px 0 2px;
  border-top: 1px dashed var(--dr-line);
}

.dr-history-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 3px 10px;
  margin-bottom: 7px;
}

.dr-history-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dr-ink);
  font-size: 11.8px;
  font-weight: 700;
}

.dr-history-count {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dr-history-head > p {
  margin: 0;
  color: var(--dr-ink-3);
  font-size: 10.8px;
  line-height: 1.5;
}

.dr-history-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dr-history-event {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.dr-history-dot {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 19px;
  height: 19px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-history-event.is-wrong .dr-history-dot {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-history-event-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  min-width: 0;
}

.dr-history-event-label {
  color: var(--dr-ink);
  font-size: 11.8px;
  font-weight: 700;
  line-height: 1.5;
}

.dr-history-event-time {
  color: var(--dr-ink-2);
  font-size: 11px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.dr-show-more-wrap {
  display: flex;
  justify-content: center;
  padding: 10px 4px 3px;
}

/* ---------- Empty & loading states ---------- */

.dr-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 21px 16px;
  border: 1px dashed var(--dr-line);
  border-radius: 14px;
  background: var(--dr-surface-2);
  color: var(--dr-ink-2);
  text-align: center;
}

.dr-empty-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin-bottom: 1px;
  border-radius: 14px;
  background: var(--dr-surface);
  color: var(--dr-ink-3);
  box-shadow: inset 0 0 0 1px var(--dr-line);
}

.dr-empty-title {
  margin: 0;
  color: var(--dr-ink);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
}

.dr-empty-text {
  max-width: 40ch;
  margin: 0;
  color: var(--dr-ink-2);
  font-size: 12px;
  line-height: 1.65;
}

.dr-empty .dr-button {
  margin-top: 4px;
}

.dr-vocab-body > .dr-empty {
  margin: 10px 4px 6px;
}

.dr-state-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 160px);
  padding: 30px 10px;
}

.dr-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: min(460px, 100%);
  padding: 34px 26px;
  border: 1px solid var(--dr-line);
  border-radius: 24px;
  background: var(--dr-surface);
  box-shadow: var(--dr-shadow);
  text-align: center;
}

.dr-state-mark {
  display: grid;
  place-items: center;
  width: 78px;
  height: 78px;
  border-radius: 22px;
  background: var(--dr-surface-2);
}

.dr-state-card h2 {
  margin: 3px 0 0;
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 20px;
  line-height: 1.4;
}

.dr-state-text {
  max-width: 42ch;
  margin: 0;
  color: var(--dr-ink-2);
  font-size: 13px;
  line-height: 1.65;
}

.dr-state-version {
  margin: 0;
  color: var(--dr-ink-3);
  font-size: 12px;
  line-height: 1.5;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.dr-state-error-icon {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-spinner {
  display: inline-block;
  flex: none;
  width: 18px;
  height: 18px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  opacity: 0.78;
  animation: dr-spin 0.8s linear infinite;
}

.dr-spinner.is-small {
  width: 13px;
  height: 13px;
  border-width: 1.8px;
}

/* ---------- Modal shell ---------- */

.dr-modal-layer {
  position: fixed;
  inset: 0;
  z-index: 2200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  color: var(--dr-ink);
  font-family: var(--dr-font);
  font-size: 14px;
  line-height: 1.5;
  background: var(--dr-overlay);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  animation: dr-fade-in 0.18s ease-out;
}

.dr-modal {
  display: flex;
  flex-direction: column;
  width: min(680px, 100%);
  max-height: calc(100vh - 40px);
  max-height: calc(100dvh - 40px);
  overflow: hidden;
  border: 1px solid var(--dr-line);
  border-radius: 24px;
  outline: none;
  background: var(--dr-surface);
  color: var(--dr-ink);
  box-shadow: var(--dr-shadow-pop);
  animation: dr-rise 0.22s ease-out;
}

.dr-entry-modal {
  width: min(720px, 100%);
}

.dr-settings-modal {
  width: min(760px, 100%);
}

.dr-photo-modal {
  width: min(980px, 100%);
}

.dr-modal-head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 19px 24px 15px;
  border-bottom: 1px solid var(--dr-line);
  background: linear-gradient(180deg, var(--dr-surface-2), var(--dr-surface));
}

.dr-modal-heading {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  min-width: 0;
}

.dr-modal-heading > div {
  min-width: 0;
}

.dr-modal-head-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-modal-head-icon.is-brand {
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
}

.dr-modal-head-icon.is-settings {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-modal-heading h2 {
  margin: 0;
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 21px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0.025em;
}

.dr-modal-heading p {
  margin: 3px 0 0;
  color: var(--dr-ink-2);
  font-size: 12.3px;
  line-height: 1.55;
}

.dr-modal-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 13px;
  min-height: 0;
  padding: 17px 24px 19px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--dr-line-2) transparent;
}

.dr-settings-body {
  gap: 16px;
}

.dr-modal-foot {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 12px 24px;
  border-top: 1px solid var(--dr-line);
  background: var(--dr-surface-2);
}

.dr-foot-note {
  flex: 1 1 200px;
  display: inline-flex;
  align-items: flex-start;
  gap: 5px;
  min-width: 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-foot-note svg {
  flex: none;
  margin-top: 1px;
}

.dr-modal-foot-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* ---------- Entry dialog ---------- */

.dr-entry-subject-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.dr-field-label {
  color: var(--dr-ink);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.5;
}

.dr-segmented {
  display: inline-flex;
  gap: 3px;
  padding: 3px;
  border-radius: 11px;
  background: var(--dr-tabs-bg);
}

.dr-segment {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dr-ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.dr-segment:hover:not(:disabled) {
  color: var(--dr-ink);
}

.dr-segment.is-active {
  background: var(--dr-surface);
  color: var(--dr-ink);
  box-shadow: 0 2px 5px rgba(55, 39, 17, 0.1);
}

.dr-segment.is-active.is-en {
  color: var(--dr-blue);
}

.dr-segment.is-active.is-zh {
  color: var(--dr-brand);
}

.dr-segment:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dr-entry-mode-tabs {
  display: flex;
  gap: 2px;
  border-bottom: 1px solid var(--dr-line);
}

.dr-mode-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: -1px;
  padding: 8px 13px 9px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--dr-ink-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.dr-mode-tab:hover {
  color: var(--dr-ink);
}

.dr-mode-tab.is-active {
  border-bottom-color: var(--dr-brand-bright);
  color: var(--dr-brand);
}

.dr-entry-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.dr-textarea {
  display: block;
  width: 100%;
  min-height: 132px;
  padding: 11px 12px;
  resize: vertical;
  border: 1px solid var(--dr-line-2);
  border-radius: 13px;
  outline: none;
  background: var(--dr-surface-2);
  color: var(--dr-ink);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.7;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease;
}

.dr-textarea::placeholder {
  color: var(--dr-ink-3);
  opacity: 0.85;
}

.dr-textarea:focus {
  border-color: var(--dr-brand-bright);
  background: var(--dr-surface);
  box-shadow: 0 0 0 3px rgba(222, 103, 77, 0.1);
}

.dr-field-hint {
  margin: 0;
  color: var(--dr-ink-2);
  font-size: 12px;
  line-height: 1.6;
}

.dr-form-message {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 11px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
  font-size: 12.5px;
  line-height: 1.55;
}

.dr-form-message > svg {
  flex: none;
  margin-top: 1px;
}

.dr-form-message.is-error {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-form-message.is-notice {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-manual-preview {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 11px;
  border: 1px dashed var(--dr-line-2);
  border-radius: 12px;
  background: var(--dr-surface-2);
}

.dr-preview-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 9px;
}

.dr-preview-count {
  color: var(--dr-ink);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
}

.dr-limit-warning {
  color: var(--dr-danger);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.45;
}

.dr-preview-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.dr-preview-chip {
  max-width: 100%;
  padding: 3px 8px;
  border: 1px solid var(--dr-line);
  border-radius: 8px;
  background: var(--dr-surface);
  color: var(--dr-ink);
  font-size: 12.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.dr-preview-more {
  align-self: center;
  color: var(--dr-ink-2);
  font-size: 11.5px;
}

.dr-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  min-height: 196px;
  padding: 22px;
  border: 1.5px dashed var(--dr-line-2);
  border-radius: 16px;
  background: var(--dr-surface-2);
  color: var(--dr-ink);
  font-family: inherit;
  text-align: center;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.dr-dropzone:hover,
.dr-dropzone.is-dragover {
  border-color: var(--dr-brand-bright);
  background: var(--dr-brand-soft);
}

.dr-dropzone-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-bottom: 2px;
  border-radius: 15px;
  background: var(--dr-surface);
  color: var(--dr-blue);
  box-shadow: 0 5px 13px -7px rgba(54, 39, 19, 0.36);
}

.dr-dropzone-title {
  color: var(--dr-ink);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
}

.dr-dropzone-sub {
  max-width: 42ch;
  color: var(--dr-ink-2);
  font-size: 12px;
  line-height: 1.6;
}

.dr-dropzone-button {
  margin-top: 8px;
  pointer-events: none;
}

.dr-photo-stage {
  display: grid;
  grid-template-columns: minmax(0, 215px) minmax(0, 1fr);
  align-items: stretch;
  gap: 13px;
  padding: 10px;
  border: 1px solid var(--dr-line);
  border-radius: 16px;
  background: var(--dr-surface-2);
}

.dr-photo-stage.is-dragover {
  border-color: var(--dr-brand-bright);
  background: var(--dr-brand-soft);
}

.dr-photo-frame {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border: 1px solid var(--dr-line);
  border-radius: 11px;
  background: var(--dr-frame-bg);
}

.dr-photo-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.dr-photo-placeholder {
  display: grid;
  place-items: center;
  color: var(--dr-ink-3);
}

.dr-photo-info {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 3px 3px 3px 0;
}

.dr-photo-file {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dr-photo-file-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 31px;
  height: 31px;
  border-radius: 9px;
  background: var(--dr-surface);
  color: var(--dr-blue);
  box-shadow: inset 0 0 0 1px var(--dr-line);
}

.dr-photo-file-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.dr-photo-file-name {
  overflow: hidden;
  color: var(--dr-ink);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dr-photo-file-meta {
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.dr-photo-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.dr-ocr-thinking {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
}

.dr-ocr-result {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border: 1px solid var(--dr-line);
  border-radius: 15px;
  background: var(--dr-surface);
}

.dr-ocr-result-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 7px 10px;
}

.dr-ocr-result-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dr-ocr-spark {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-ocr-result-title h3 {
  margin: 0;
  color: var(--dr-ink);
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.45;
}

.dr-ocr-result-title p {
  margin: 1px 0 0;
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.dr-engine-badge {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

.dr-engine-badge.is-online {
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
}

.dr-engine-badge.is-none {
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-ocr-warnings {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
  font-size: 11.5px;
  line-height: 1.55;
  list-style: none;
}

.dr-ocr-warnings li {
  display: flex;
  align-items: flex-start;
  gap: 5px;
}

.dr-ocr-warnings svg {
  flex: none;
  margin-top: 1px;
}

.dr-ocr-hint {
  margin: 0;
  color: var(--dr-ink-2);
  font-size: 12px;
  line-height: 1.55;
}

.dr-ocr-rows {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 220px;
  padding: 2px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--dr-line-2) transparent;
}

.dr-ocr-row {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 5px 4px 7px;
  border: 1px solid var(--dr-line);
  border-radius: 10px;
  background: var(--dr-surface-2);
  transition:
    opacity 0.15s ease,
    border-color 0.15s ease;
}

.dr-ocr-row:focus-within {
  border-color: var(--dr-line-2);
  background: var(--dr-surface);
}

.dr-ocr-row.is-off {
  opacity: 0.55;
}

.dr-row-check {
  position: relative;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 21px;
  height: 21px;
  cursor: pointer;
}

.dr-row-check input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.dr-checkbox-visual {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1.5px solid var(--dr-line-2);
  border-radius: 5px;
  background: var(--dr-surface);
  color: #fffaf5;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.dr-row-check input:checked + .dr-checkbox-visual {
  border-color: var(--dr-brand-bright);
  background: var(--dr-brand-bright);
}

.dr-row-check input:focus-visible + .dr-checkbox-visual {
  outline: 2px solid var(--dr-brand-bright);
  outline-offset: 2px;
}

.dr-row-input {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 7px;
  outline: none;
  background: transparent;
  color: var(--dr-ink);
  font-family: inherit;
  font-size: 13.5px;
  line-height: 1.4;
}

.dr-row-input::placeholder {
  color: var(--dr-ink-3);
}

.dr-row-input:focus {
  border-color: var(--dr-line-2);
  background: var(--dr-surface);
}

.dr-row-remove {
  color: var(--dr-ink-3);
}

.dr-ocr-result-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 9px;
}

.dr-ocr-selected-count {
  color: var(--dr-ink-2);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.dr-photo-hint {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 0;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-photo-hint svg {
  flex: none;
  margin-top: 1px;
}

/* ---------- Settings & backup ---------- */

.dr-settings-section {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding-bottom: 14px;
  border-bottom: 1px dashed var(--dr-line);
}

.dr-settings-section:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.dr-settings-section-head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
}

.dr-settings-section-head > div {
  min-width: 0;
}

.dr-settings-section-head h3 {
  margin: 0;
  color: var(--dr-ink);
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.5;
}

.dr-settings-section-head p {
  margin: 2px 0 0;
  color: var(--dr-ink-2);
  font-size: 11.8px;
  line-height: 1.55;
}

.dr-settings-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-settings-icon.is-blue {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-settings-icon.is-amber {
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-settings-icon.is-violet {
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
}

.dr-settings-icon.is-green {
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-settings-icon.is-gray {
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-settings-fields {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-left: 41px;
}

.dr-settings-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}

.dr-number-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 6px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--dr-line);
  border-radius: 12px;
  background: var(--dr-surface-2);
  color: var(--dr-ink);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
}

.dr-number-field > span:first-child {
  flex: 1 1 auto;
  min-width: 72px;
}

.dr-number-field input {
  flex: none;
  width: 76px;
  height: 30px;
  padding: 0 7px;
  border: 1px solid var(--dr-line-2);
  border-radius: 8px;
  outline: none;
  background: var(--dr-surface);
  color: var(--dr-ink);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.dr-number-field input:focus {
  border-color: var(--dr-brand-bright);
  box-shadow: 0 0 0 3px rgba(222, 103, 77, 0.1);
}

.dr-unit {
  flex: none;
  color: var(--dr-ink-2);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.5;
}

.dr-field-small {
  flex: 1 1 100%;
  color: var(--dr-ink-3);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.5;
}

.dr-radio-cards {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-left: 41px;
}

.dr-radio-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--dr-line);
  border-radius: 12px;
  background: var(--dr-surface-2);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.dr-radio-card:hover:not(.is-disabled) {
  border-color: var(--dr-line-2);
}

.dr-radio-card.is-active {
  border-color: var(--dr-brand-bright);
  background: var(--dr-brand-soft);
}

.dr-radio-card.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dr-radio-card input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.dr-radio-mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border: 1.5px solid var(--dr-line-2);
  border-radius: 50%;
  background: var(--dr-surface);
}

.dr-radio-card.is-active .dr-radio-mark {
  border-color: var(--dr-brand-bright);
}

.dr-radio-mark span {
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--dr-brand-bright);
}

.dr-radio-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.dr-radio-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dr-ink);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.5;
}

.dr-radio-desc {
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-settings-note {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 0 0 0 41px;
  color: var(--dr-ink-3);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-settings-note svg {
  flex: none;
  margin-top: 1px;
}

.dr-backup-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-left: 41px;
}

.dr-data-path {
  display: block;
  margin-top: 4px;
  padding: 5px 8px;
  border: 1px solid var(--dr-line);
  border-radius: 7px;
  background: var(--dr-surface-2);
  color: var(--dr-ink-2);
  font-family: var(--dr-mono);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.55;
  overflow-wrap: anywhere;
  word-break: break-all;
}

/* ---------- Photo lightbox ---------- */

.dr-photo-modal-body {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 14px 18px 18px;
  overflow: auto;
  background: var(--dr-surface-2);
}

.dr-photo-modal-body img {
  display: block;
  max-width: 100%;
  max-height: calc(100vh - 190px);
  max-height: calc(100dvh - 190px);
  border-radius: 12px;
  object-fit: contain;
  box-shadow: 0 12px 30px -18px rgba(31, 24, 15, 0.46);
}

.dr-photo-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 38px 20px;
  color: var(--dr-ink-2);
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}

.dr-photo-missing p {
  margin: 0;
}

/* ---------- Toast ---------- */

.dr-toast-layer {
  position: fixed;
  left: 50%;
  bottom: 22px;
  z-index: 2600;
  display: flex;
  justify-content: center;
  width: min(540px, calc(100vw - 28px));
  pointer-events: none;
  transform: translateX(-50%);
  font-family: var(--dr-font);
}

.dr-toast {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding: 10px 11px 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 14px;
  background: #253a41;
  color: #fffaf0;
  box-shadow: 0 16px 36px -12px rgba(0, 0, 0, 0.48);
  font-size: 13px;
  line-height: 1.5;
  pointer-events: auto;
  animation: dr-toast-in 0.24s ease-out;
}

.dr-toast-icon {
  flex: none;
  display: inline-flex;
  color: #ffd28f;
}

.dr-toast.is-success .dr-toast-icon {
  color: #8fd8b8;
}

.dr-toast.is-error .dr-toast-icon {
  color: #ffab97;
}

.dr-toast-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.dr-toast-close {
  flex: none;
  display: grid;
  place-items: center;
  padding: 3px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgba(255, 255, 255, 0.66);
  cursor: pointer;
}

.dr-toast-close:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fffaf0;
}

/* ---------- Scrollbars ---------- */

.dr-vocab-body::-webkit-scrollbar,
.dr-modal-body::-webkit-scrollbar,
.dr-ocr-rows::-webkit-scrollbar,
.dr-photo-modal-body::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}

.dr-vocab-body::-webkit-scrollbar-thumb,
.dr-modal-body::-webkit-scrollbar-thumb,
.dr-ocr-rows::-webkit-scrollbar-thumb,
.dr-photo-modal-body::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: var(--dr-line-2);
  background-clip: content-box;
}

.dr-vocab-body::-webkit-scrollbar-track,
.dr-modal-body::-webkit-scrollbar-track,
.dr-ocr-rows::-webkit-scrollbar-track,
.dr-photo-modal-body::-webkit-scrollbar-track {
  background: transparent;
}

/* ---------- Animations ---------- */

@keyframes dr-spin {
  to { transform: rotate(360deg); }
}

@keyframes dr-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes dr-rise {
  from { opacity: 0; transform: translateY(12px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes dr-toast-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* ---------- Responsive ---------- */

@media (max-width: 1120px) {
  .dr-hero {
    align-items: flex-start;
  }

  .dr-hero-side {
    align-items: flex-start;
    flex: 1 1 100%;
  }

  .dr-hero-stats,
  .dr-hero-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 1020px) {
  .dr-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .dr-col-side {
    position: static;
  }

  .dr-vocab {
    max-height: none;
  }

  .dr-vocab-body {
    overflow-y: visible;
  }

}

@media (max-width: 760px) {
  .dr-app {
    padding: 12px 11px 20px;
  }

  .dr-hero {
    gap: 15px;
    padding: 20px 18px;
    border-radius: 22px;
  }

  .dr-hero::after {
    left: 18px;
    right: 18px;
  }

  .dr-brand {
    flex-basis: 100%;
    gap: 12px;
  }

  .dr-brand-mark-wrap {
    width: 53px;
    height: 53px;
    border-radius: 15px;
  }

  .dr-brand-mark {
    width: 46px;
    height: 46px;
  }

  .dr-hero h1 {
    font-size: 26px;
  }

  .dr-sub {
    font-size: 12px;
  }

  .dr-hero-chip {
    padding: 5px 8px;
    font-size: 11.3px;
  }

  .dr-hero-actions {
    width: 100%;
  }

  .dr-hero-actions .dr-button {
    flex: 1;
  }

  .dr-layout {
    gap: 14px;
    margin-top: 14px;
  }

  .dr-col-main,
  .dr-col-side {
    gap: 14px;
  }

  .dr-card {
    border-radius: 18px;
  }

  .dr-calendar {
    padding: 17px 15px 14px;
  }

  .dr-cal-heading h2 {
    font-size: 21px;
  }

  .dr-weekdays,
  .dr-cal-grid {
    gap: 4px;
  }

  .dr-weekdays {
    margin-top: 11px;
  }

  .dr-weekday {
    font-size: 10.8px;
  }

  .dr-day-cell,
  .dr-day-blank {
    min-height: 70px;
  }

  .dr-day-cell {
    gap: 3px;
    padding: 6px 5px 5px;
    border-radius: 11px;
  }

  .dr-day-number {
    font-size: 12.5px;
  }

  .dr-today-dot {
    top: 6px;
    right: 6px;
    width: 5px;
    height: 5px;
  }

  .dr-day-chips {
    gap: 2px;
  }

  .dr-day-chip {
    gap: 2px;
    padding: 2px 4px;
    border-radius: 5px;
    font-size: 9.5px;
  }

  .dr-day-chip svg {
    width: 10px;
    height: 10px;
  }

  .dr-day {
    padding: 17px 15px 15px;
  }

  .dr-day-heading h2 {
    font-size: 18px;
  }

  .dr-vocab-head {
    padding: 17px 15px 0;
  }

  .dr-vocab-rule {
    margin-left: 15px;
    margin-right: 15px;
  }

  .dr-vocab-controls {
    padding-left: 15px;
    padding-right: 15px;
  }

  .dr-vocab-list {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 7px;
  }

  .dr-vocab-body {
    padding-left: 7px;
    padding-right: 7px;
  }

  .dr-tabs {
    gap: 1px;
  }

  .dr-tab {
    padding: 6px 4px;
    font-size: 11.3px;
  }

  .dr-modal-layer {
    align-items: flex-end;
    padding: 0;
  }

  .dr-modal,
  .dr-entry-modal,
  .dr-settings-modal,
  .dr-photo-modal {
    width: 100%;
    max-height: calc(100vh - 12px);
    max-height: calc(100dvh - 12px);
    border-right: 0;
    border-bottom: 0;
    border-left: 0;
    border-radius: 22px 22px 0 0;
  }

  .dr-modal-head {
    padding: 16px 16px 12px;
  }

  .dr-modal-head-icon {
    width: 36px;
    height: 36px;
    border-radius: 11px;
  }

  .dr-modal-heading h2 {
    font-size: 19px;
  }

  .dr-modal-body {
    padding: 14px 16px 16px;
  }

  .dr-modal-foot {
    padding: 11px 16px;
  }

  .dr-photo-stage {
    grid-template-columns: minmax(0, 1fr);
  }

  .dr-photo-frame {
    max-height: 190px;
  }

  .dr-photo-info {
    padding: 0 2px 2px;
  }

  .dr-settings-two {
    grid-template-columns: minmax(0, 1fr);
  }

  .dr-settings-fields,
  .dr-radio-cards,
  .dr-settings-note,
  .dr-backup-actions {
    margin-left: 0;
  }

  .dr-photo-modal-body img {
    max-height: calc(100vh - 130px);
    max-height: calc(100dvh - 130px);
  }
}

@media (max-width: 460px) {
  .dr-app {
    padding-left: 8px;
    padding-right: 8px;
  }

  .dr-calendar {
    padding-left: 11px;
    padding-right: 11px;
  }

  .dr-day {
    padding-left: 12px;
    padding-right: 12px;
  }

  .dr-day-cell {
    min-height: 64px;
    padding: 5px 4px;
  }

  .dr-day-chip svg {
    display: none;
  }

  .dr-day-cell.is-today:not(.is-selected) .dr-today-dot {
    box-shadow: none;
  }

  .dr-cal-tip {
    font-size: 11px;
  }

  .dr-task-actions {
    width: 100%;
    padding-left: 37px;
    margin-left: 0;
  }

  .dr-task-actions .dr-result-button {
    flex: 1;
  }

  .dr-vocab-tab-flex,
  .dr-vocab-tools {
    width: 100%;
  }

  .dr-vocab-side {
    min-width: 68px;
  }

  .dr-vocab-list {
    grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  }

  .dr-vocab-next {
    max-width: 112px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dr-vocab-progress .dr-progress-track {
    width: 28px;
  }

  .dr-modal-foot-actions {
    width: 100%;
  }

  .dr-modal-foot-actions .dr-button {
    flex: 1;
  }

  .dr-toast {
    font-size: 12.3px;
  }
}

@media (prefers-color-scheme: dark) {
  .dr-app,
  .dr-modal-layer,
  .dr-toast-layer {
    color-scheme: dark;
    --dr-paper: #151b1f;
    --dr-surface: #1e262b;
    --dr-surface-2: #252e34;
    --dr-tabs-bg: #2a3339;
    --dr-frame-bg: #2a3236;
    --dr-ink: #f2ecdf;
    --dr-ink-2: #bdc6c8;
    --dr-ink-3: #8e999d;
    --dr-line: #344148;
    --dr-line-2: #4a5a62;
    --dr-brand: #f1a38f;
    --dr-brand-bright: #e67358;
    --dr-brand-soft: #3c2925;
    --dr-blue: #93c9e4;
    --dr-blue-soft: #21343f;
    --dr-amber: #e5bf7a;
    --dr-amber-soft: #3b3020;
    --dr-green: #93d5ba;
    --dr-green-soft: #20362f;
    --dr-violet: #c0b0e5;
    --dr-violet-soft: #302b41;
    --dr-gray-soft: #2c363b;
    --dr-danger: #f1a394;
    --dr-danger-soft: #3c2724;
    --dr-wrong-bg: #2a2521;
    --dr-wrong-line: #45362e;
    --dr-success-bg: #1e2d28;
    --dr-success-line: #2d4c40;
    --dr-danger-bg: #2b2422;
    --dr-danger-line: #4a332f;
    --dr-overlay: rgba(4, 9, 12, 0.7);
    --dr-selected-bg: linear-gradient(155deg, #365860, #457a77);
    --dr-shadow: 0 16px 34px -22px rgba(0, 0, 0, 0.72), 0 2px 6px rgba(0, 0, 0, 0.16);
    --dr-shadow-pop: 0 30px 70px -24px rgba(0, 0, 0, 0.82);
  }

  .dr-day-cell:hover {
    box-shadow: 0 8px 16px -10px rgba(0, 0, 0, 0.6);
  }

  .dr-day-cell.is-selected {
    border-color: #5a8d88;
  }

  .dr-tab.is-active {
    box-shadow:
      0 2px 6px rgba(0, 0, 0, 0.24),
      inset 0 0 0 1px rgba(255, 255, 255, 0.05);
  }

  .dr-vocab-row:hover {
    background: rgba(255, 255, 255, 0.045);
  }

  .dr-hero {
    background: linear-gradient(112deg, #1d3038 0%, #244249 54%, #2e514c 100%);
  }

  .dr-toast {
    background: #31474e;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dr-app *,
  .dr-app *::before,
  .dr-app *::after,
  .dr-modal-layer *,
  .dr-modal-layer *::before,
  .dr-modal-layer *::after,
  .dr-toast-layer *,
  .dr-toast-layer *::before,
  .dr-toast-layer *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
  }
}

/* ---------- Children switcher ---------- */

.dr-children-bar {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-top: 14px;
  padding: 11px 14px 11px 16px;
  border: 1px solid var(--dr-line);
  border-radius: 20px;
  background: linear-gradient(105deg, var(--dr-surface) 0%, var(--dr-surface-2) 100%);
  box-shadow: 0 12px 28px -25px rgba(62, 44, 20, 0.38), 0 1px 2px rgba(62, 44, 20, 0.03);
}

.dr-children-bar::before {
  content: "";
  position: absolute;
  top: 15px;
  bottom: 15px;
  left: -1px;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: linear-gradient(180deg, var(--dr-brand-bright), var(--dr-amber));
  opacity: 0.78;
}

.dr-children-bar-intro {
  flex: 0 1 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.dr-children-bar-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
}

.dr-children-bar-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}

.dr-children-bar-copy strong {
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.025em;
}

.dr-children-bar-copy span {
  margin-top: 2px;
  color: var(--dr-ink-3);
  font-size: 11px;
  line-height: 1.45;
}

.dr-children-chips {
  flex: 1 1 270px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-width: 0;
  transition: opacity 0.16s ease;
}

.dr-children-bar[aria-busy="true"] .dr-children-chips {
  opacity: 0.62;
}

.dr-child-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  max-width: 100%;
  padding: 4px 10px 4px 5px;
  border: 1px solid var(--dr-line);
  border-radius: 999px;
  background: var(--dr-surface);
  color: var(--dr-ink-2);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.3;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease, opacity 0.16s ease;
}

.dr-child-chip:hover:not(:disabled) {
  border-color: var(--dr-line-2);
  background: var(--dr-surface-2);
  color: var(--dr-ink);
  transform: translateY(-1px);
}

.dr-child-chip:disabled {
  cursor: default;
}

.dr-child-chip.is-active {
  border-color: transparent;
  background: linear-gradient(135deg, #2f4d55, #3e6862);
  color: #fffaf0;
  box-shadow: 0 10px 20px -12px rgba(31, 65, 68, 0.66);
}

.dr-child-chip-avatar {
  flex: none;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
  font-family: var(--dr-serif);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1;
}

.dr-child-chip.is-test .dr-child-chip-avatar {
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
}

.dr-child-chip.is-active .dr-child-chip-avatar {
  background: rgba(255, 248, 233, 0.18);
  color: #fff7e8;
}

.dr-child-chip-name {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dr-child-chip-test {
  flex: none;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: 0.04em;
}

.dr-child-chip.is-active .dr-child-chip-test {
  background: rgba(255, 247, 232, 0.13);
  color: #fff7e8;
}

.dr-child-chip-count {
  flex: none;
  color: var(--dr-ink-3);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
}

.dr-child-chip.is-active .dr-child-chip-count {
  color: rgba(255, 247, 232, 0.72);
}

.dr-children-manage {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  margin-left: auto;
  padding: 6px 11px;
  border: 1px solid var(--dr-line);
  border-radius: 11px;
  background: transparent;
  color: var(--dr-ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.dr-children-manage:hover:not(:disabled) {
  border-color: var(--dr-line-2);
  background: var(--dr-surface);
  color: var(--dr-ink);
}

.dr-children-manage:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.dr-children-bar + .dr-layout {
  margin-top: 18px;
}

/* ---------- Children dialog ---------- */

.dr-children-modal {
  width: min(700px, 100%);
}

.dr-modal-head-icon.is-children {
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-children-body {
  gap: 14px;
}

.dr-children-test-note {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px 14px;
  border: 1px solid var(--dr-line);
  border-radius: 16px;
  background: linear-gradient(135deg, var(--dr-violet-soft), var(--dr-surface) 86%);
}

.dr-children-test-note-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: var(--dr-surface);
  color: var(--dr-violet);
  box-shadow: inset 0 0 0 1px var(--dr-line);
}

.dr-children-test-note strong {
  display: block;
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: 0.02em;
}

.dr-children-test-note p {
  margin: 3px 0 0;
  color: var(--dr-ink-2);
  font-size: 12px;
  line-height: 1.65;
}

.dr-children-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dr-child-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px 12px;
  padding: 10px 12px;
  border: 1px solid var(--dr-line);
  border-radius: 16px;
  background: var(--dr-surface);
  transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.dr-child-row.is-active {
  border-color: var(--dr-line-2);
  background: var(--dr-surface-2);
  box-shadow: inset 3px 0 0 var(--dr-brand-bright);
}

.dr-child-row.is-test.is-active {
  box-shadow: inset 3px 0 0 var(--dr-violet);
}

.dr-child-row.is-editing {
  border-color: var(--dr-line-2);
  background: var(--dr-surface-2);
}

.dr-child-avatar {
  flex: none;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 13px;
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
  font-family: var(--dr-serif);
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
}

.dr-child-avatar.is-test {
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
}

.dr-child-row.is-active .dr-child-avatar {
  background: linear-gradient(145deg, #34595f, #3e6a63);
  color: #fffaf0;
}

.dr-child-row.is-test.is-active .dr-child-avatar {
  background: linear-gradient(145deg, #5c4d84, #7563a1);
  color: #fffaf0;
}

.dr-child-row-copy {
  flex: 1 1 180px;
  min-width: 0;
}

.dr-child-row-name-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 7px;
}

.dr-child-row-name {
  color: var(--dr-ink);
  font-family: var(--dr-serif);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.015em;
  overflow-wrap: anywhere;
}

.dr-child-row-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 9.8px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: 0.025em;
  white-space: nowrap;
}

.dr-child-row-badge.is-current {
  background: var(--dr-green-soft);
  color: var(--dr-green);
}

.dr-child-row-badge.is-test {
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
}

.dr-child-row-badge.is-base {
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-child-row-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 9px;
  margin-top: 2px;
  color: var(--dr-ink-3);
  font-size: 11.2px;
  line-height: 1.55;
}

.dr-child-row-hint {
  color: var(--dr-violet);
  opacity: 0.9;
}

.dr-child-row-actions {
  flex: 0 1 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  margin-left: auto;
}

.dr-child-row-actions .dr-button-sm {
  padding-right: 8px;
  padding-left: 8px;
}

.dr-child-reset {
  color: var(--dr-violet);
}

.dr-child-reset:hover:not(:disabled) {
  background: var(--dr-violet-soft);
  color: var(--dr-violet);
}

.dr-child-delete {
  color: var(--dr-danger);
}

.dr-child-delete:hover:not(:disabled) {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-child-rename {
  flex: 1 1 280px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.dr-child-rename-main {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.dr-child-rename-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.dr-child-input {
  width: 100%;
  min-width: 0;
  height: 38px;
  padding: 8px 11px;
  border: 1px solid var(--dr-line-2);
  border-radius: 11px;
  outline: none;
  background: var(--dr-surface);
  color: var(--dr-ink);
  font-size: 13px;
  line-height: 1.4;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.dr-child-input::placeholder {
  color: var(--dr-ink-3);
  opacity: 0.8;
}

.dr-child-input:focus {
  border-color: var(--dr-brand-bright);
  box-shadow: 0 0 0 3px var(--dr-brand-soft);
}

.dr-child-input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dr-child-create {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 13px 14px 12px;
  border: 1px dashed var(--dr-line-2);
  border-radius: 18px;
  background: var(--dr-surface-2);
}

.dr-child-create .dr-field-label {
  color: var(--dr-ink);
  font-size: 12.5px;
  font-weight: 700;
}

.dr-child-create-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.dr-child-create-input {
  flex: 1 1 180px;
  width: auto;
}

.dr-child-create-btn {
  flex: none;
  min-height: 38px;
}

.dr-child-create-hint {
  display: block;
  margin: 0;
  color: var(--dr-ink-3);
  line-height: 1.6;
}

.dr-children-foot {
  background: var(--dr-surface-2);
}

@media (max-width: 900px) {
  .dr-children-bar {
    gap: 10px 12px;
  }

  .dr-children-bar-intro {
    flex: 1 1 100%;
  }

  .dr-children-manage {
    margin-left: 0;
  }
}

@media (max-width: 760px) {
  .dr-children-modal {
    width: 100%;
    max-height: calc(100vh - 12px);
    max-height: calc(100dvh - 12px);
    border-right: 0;
    border-bottom: 0;
    border-left: 0;
    border-radius: 22px 22px 0 0;
  }
}

@media (max-width: 620px) {
  .dr-child-row-actions {
    flex: 1 1 100%;
    justify-content: flex-start;
    margin-left: 0;
    padding-left: 50px;
  }
}

@media (max-width: 460px) {
  .dr-children-bar {
    margin-top: 12px;
    padding: 10px 10px 10px 12px;
    border-radius: 16px;
  }

  .dr-children-bar-copy span {
    white-space: normal;
  }

  .dr-child-chip {
    min-height: 34px;
    padding-right: 8px;
    font-size: 12px;
  }

  .dr-child-chip-name {
    max-width: 108px;
  }

  .dr-children-manage {
    flex: 1 1 100%;
  }

  .dr-child-row {
    align-items: flex-start;
    padding: 10px;
    border-radius: 15px;
  }

  .dr-child-row-actions {
    padding-left: 0;
  }

  .dr-child-avatar {
    width: 34px;
    height: 34px;
    border-radius: 11px;
    font-size: 16px;
  }

  .dr-child-row-copy {
    flex-basis: 140px;
  }

  .dr-child-create-row {
    align-items: stretch;
  }

  .dr-child-create-btn {
    flex: 1 1 auto;
  }

  .dr-children-foot .dr-foot-note {
    flex-basis: 100%;
  }
}

/* ---------- Compact dictation cards & printable sheet ---------- */

.dr-dictation-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.dr-dictation-heading {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.dr-dictation-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dr-dictation-copy h3 {
  margin: 0;
  color: var(--dr-ink);
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.02em;
}

.dr-dictation-date {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin: 0;
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.45;
  font-variant-numeric: tabular-nums;
}

.dr-dictation-tools {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px 8px;
}

.dr-print-button {
  flex: none;
  min-height: 29px;
  padding: 4px 9px;
  font-size: 11.5px;
  gap: 4px;
}

.dr-dictation-body {
  margin-top: 12px;
}

.dr-task-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  align-items: stretch;
  gap: 8px;
}

.dr-task-row {
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  align-items: stretch;
  justify-content: flex-start;
  gap: 7px;
  min-width: 0;
  padding: 9px 10px;
  border-radius: 13px;
}

.dr-task-top {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  width: 100%;
  min-width: 0;
}

.dr-task-index {
  width: 26px;
  height: 26px;
  font-size: 11.5px;
}

.dr-task-main {
  flex: 1 1 auto;
  gap: 2px;
}

.dr-task-wordline {
  gap: 4px 5px;
}

.dr-task-word {
  font-size: 15px;
  line-height: 1.38;
}

.dr-task-meta {
  gap: 3px 5px;
  font-size: 11px;
  line-height: 1.45;
}

.dr-task-meta .dr-pill {
  padding: 1px 6px;
  font-size: 10.2px;
  line-height: 1.5;
}

.dr-task-next {
  font-size: 10.8px;
  line-height: 1.45;
}

.dr-task-actions {
  flex: none;
  width: 100%;
  margin-left: 0;
  margin-top: auto;
  padding-left: 0;
  gap: 5px;
}

.dr-task-actions .dr-result-button {
  flex: 1 1 0;
  min-width: 0;
  height: 30px;
  padding: 0 4px;
  gap: 3px;
  border-radius: 9px;
  font-size: 12px;
}

.dr-task-actions .dr-result-button svg {
  width: 14px;
  height: 14px;
}

.dr-print-modal {
  width: min(1020px, 100%);
  height: min(900px, calc(100dvh - 32px));
  max-height: calc(100dvh - 32px);
}

.dr-print-modal-head {
  align-items: center;
}

.dr-print-modal-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  gap: 8px;
  min-height: 0;
  padding: 14px 18px 12px;
  overflow: hidden;
  background: var(--dr-surface-2);
}

.dr-print-frame {
  display: block;
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  border: 1px solid var(--dr-line);
  border-radius: 14px;
  background: #efebe1;
}

.dr-print-error {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--dr-danger-line);
  border-radius: 10px;
  background: var(--dr-danger-bg);
  color: var(--dr-danger);
  font-size: 12px;
  line-height: 1.45;
}

.dr-print-foot .dr-foot-note {
  flex: 1 1 280px;
}

.dr-print-action {
  min-height: 36px;
  padding: 8px 18px;
}

@media (max-width: 760px) {
  .dr-print-modal {
    width: 100%;
    height: calc(100dvh - 12px);
    max-height: calc(100dvh - 12px);
    border-radius: 22px 22px 0 0;
  }

  .dr-print-modal-body {
    padding: 10px 10px 8px;
  }

  .dr-print-frame {
    border-radius: 10px;
  }

  .dr-print-foot {
    align-items: stretch;
  }

  .dr-print-foot .dr-modal-foot-actions {
    width: 100%;
  }

  .dr-print-foot .dr-modal-foot-actions .dr-button {
    flex: 1;
  }
}

@media (max-width: 460px) {
  .dr-task-list {
    grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
    gap: 7px;
  }

  .dr-task-row {
    gap: 6px;
    padding: 8px 9px;
  }

  .dr-task-actions {
    gap: 4px;
  }

  .dr-task-actions .dr-result-button {
    height: 29px;
    padding: 0 2px;
    gap: 2px;
    font-size: 11.2px;
  }

  .dr-dictation-tools {
    gap: 5px 6px;
  }

  .dr-print-button {
    padding: 4px 8px;
  }
}

/* ---------- Print prompt proofreading workspace ---------- */

.dr-print-modal {
  width: min(1200px, 100%);
}

.dr-print-modal-body {
  gap: 10px;
  padding: 12px 16px;
}

.dr-print-workspace {
  display: grid;
  grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
  flex: 1 1 auto;
  gap: 14px;
  min-height: 0;
}

.dr-print-editor,
.dr-print-preview {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--dr-line);
  border-radius: 14px;
  background: var(--dr-surface);
}

.dr-print-editor-head {
  flex: none;
  padding: 13px 14px 10px;
  border-bottom: 1px solid var(--dr-line);
  background: linear-gradient(180deg, var(--dr-surface-2), var(--dr-surface));
}

.dr-print-editor-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--dr-ink);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
}

.dr-print-editor-title svg {
  color: var(--dr-brand);
}

.dr-print-editor-hint {
  margin: 4px 0 0;
  color: var(--dr-ink-2);
  font-size: 11.5px;
  line-height: 1.55;
}

.dr-print-status {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 7px;
  margin: 10px 12px 0;
  padding: 8px 10px;
  border: 1px solid var(--dr-line);
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.5;
}

.dr-print-status > svg {
  flex: none;
}

.dr-print-status.is-info {
  border-color: var(--dr-blue-line, var(--dr-line));
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-print-status.is-ok {
  border-color: var(--dr-success-line);
  background: var(--dr-success-bg);
  color: var(--dr-green);
}

.dr-print-status.is-warn {
  border-color: var(--dr-amber-line, var(--dr-line));
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-print-status.is-error {
  border-color: var(--dr-danger-line);
  background: var(--dr-danger-bg);
  color: var(--dr-danger);
}

.dr-print-status-text {
  flex: 1 1 140px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.dr-print-status-action {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: 1px solid currentColor;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
}

.dr-print-status-action:hover {
  background: var(--dr-surface);
}

.dr-print-editor-summary {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  gap: 5px 6px;
  padding: 9px 12px 0;
}

.dr-print-summary-chip {
  display: inline-flex;
  align-items: center;
  min-height: 23px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.2px;
  font-weight: 600;
  line-height: 1.45;
}

.dr-print-summary-chip.is-missing {
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-print-summary-chip.is-invalid {
  background: var(--dr-danger-soft);
  color: var(--dr-danger);
}

.dr-print-prompt-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 10px 12px 12px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--dr-line-2) transparent;
}

.dr-print-prompt-row {
  flex: none;
  padding: 9px 10px 10px;
  border: 1px solid var(--dr-line);
  border-radius: 11px;
  background: var(--dr-surface-2);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.dr-print-prompt-row.has-error {
  border-color: var(--dr-danger-line);
  background: var(--dr-danger-bg);
}

.dr-print-prompt-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 6px;
  min-width: 0;
  margin-bottom: 6px;
}

.dr-print-prompt-index {
  color: var(--dr-ink-3);
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.4;
}

.dr-print-prompt-word {
  min-width: 0;
  color: var(--dr-ink);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.dr-print-origin,
.dr-print-unsaved {
  display: inline-flex;
  align-items: center;
  min-height: 19px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.3px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.dr-print-origin.is-auto {
  background: var(--dr-gray-soft);
  color: var(--dr-ink-2);
}

.dr-print-origin.is-custom {
  background: var(--dr-blue-soft);
  color: var(--dr-blue);
}

.dr-print-unsaved {
  margin-left: auto;
  background: var(--dr-amber-soft);
  color: var(--dr-amber);
}

.dr-print-field-label {
  display: block;
  margin-bottom: 4px;
  color: var(--dr-ink-2);
  font-size: 11.3px;
  font-weight: 600;
  line-height: 1.4;
}

.dr-print-field-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dr-print-input {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  height: 35px;
  padding: 7px 10px;
  border: 1px solid var(--dr-line-2);
  border-radius: 9px;
  outline: none;
  background: var(--dr-surface);
  color: var(--dr-ink);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.dr-print-input::placeholder {
  color: var(--dr-ink-3);
  font-weight: 400;
  opacity: 0.9;
}

.dr-print-input:focus {
  border-color: var(--dr-brand-bright);
  box-shadow: 0 0 0 3px rgba(222, 103, 77, 0.11);
}

.dr-print-input:disabled {
  opacity: 0.65;
  cursor: wait;
}

.dr-print-prompt-row.has-error .dr-print-input {
  border-color: var(--dr-danger);
}

.dr-print-prompt-row.has-error .dr-print-input:focus {
  box-shadow: 0 0 0 3px rgba(177, 63, 52, 0.12);
}

.dr-print-restore {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 31px;
  padding: 5px 8px;
  border: 1px solid var(--dr-line);
  border-radius: 8px;
  background: var(--dr-surface);
  color: var(--dr-ink-2);
  font-family: inherit;
  font-size: 11.2px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.dr-print-restore:hover:not(:disabled) {
  border-color: var(--dr-brand-bright);
  background: var(--dr-brand-soft);
  color: var(--dr-brand);
}

.dr-print-restore:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dr-print-field-issue {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin: 6px 0 0;
  color: var(--dr-danger);
  font-size: 11.3px;
  font-weight: 600;
  line-height: 1.5;
}

.dr-print-field-issue svg {
  flex: none;
  margin-top: 2px;
}

.dr-print-preview {
  background: var(--dr-frame-bg);
}

.dr-print-preview-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 13px;
  border-bottom: 1px solid var(--dr-line);
  background: var(--dr-surface-2);
  color: var(--dr-ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.dr-print-preview-head svg {
  color: var(--dr-brand);
}

.dr-print-preview .dr-print-frame {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: #efebe1;
}

.dr-print-foot .dr-foot-note {
  flex: 1 1 230px;
}

.dr-print-save {
  min-height: 36px;
  padding: 8px 14px;
}

@media (max-width: 920px) {
  .dr-print-workspace {
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--dr-line-2) transparent;
  }

  .dr-print-editor {
    flex: none;
    overflow: visible;
  }

  .dr-print-prompt-list {
    flex: none;
    max-height: 290px;
  }

  .dr-print-preview {
    flex: none;
    height: min(620px, 68vh);
  }
}

@media (max-width: 760px) {
  .dr-print-modal-body {
    padding: 8px;
  }

  .dr-print-workspace {
    gap: 8px;
  }

  .dr-print-prompt-list {
    max-height: 250px;
  }

  .dr-print-preview {
    height: 480px;
    border-radius: 10px;
  }

  .dr-print-foot .dr-print-save,
  .dr-print-foot .dr-print-action {
    min-height: 34px;
    padding: 7px 10px;
  }
}
`

    const ZH = {
      'app.eyebrow': '听写记忆本 · 每日听写',
      'app.title': '小桃听写',
      'app.subtitle': '把每次错字，变成刚刚好的下次复习。',
      'app.version': '插件版本 v{version}',
      'app.versionHint': '当前插件版本 v{version}。反馈问题时请附上这个版本号。',
      'action.add': '录入错词',
      'action.settings': '设置与备份',
      'action.cancel': '取消',
      'action.save': '保存',
      'action.close': '关闭',
      'action.print': '打印',
      'action.retry': '重试',
      'action.today': '回到今天',
      'action.prevMonth': '上个月',
      'action.nextMonth': '下个月',
      'action.prevDay': '前一天',
      'action.nextDay': '后一天',
      'action.dismiss': '关闭提示',
      'common.today': '今天',
      'common.unknownError': '操作没有完成，请稍后重试。',
      'common.wait': '请稍候…',
      'common.due': '待复习',
      'loading.state': '正在打开小桃听写…',
      'error.loadTitle': '暂时打不开小桃听写',
      'error.refresh': '刚才刷新失败，当前显示的是上次读取的内容。',
      'date.md': '{month}{day}日',
      'date.full': '{md} · {weekday}',
      'month.1': '1月', 'month.2': '2月', 'month.3': '3月', 'month.4': '4月',
      'month.5': '5月', 'month.6': '6月', 'month.7': '7月', 'month.8': '8月',
      'month.9': '9月', 'month.10': '10月', 'month.11': '11月', 'month.12': '12月',
      'weekdayShort.0': '日', 'weekdayShort.1': '一', 'weekdayShort.2': '二', 'weekdayShort.3': '三',
      'weekdayShort.4': '四', 'weekdayShort.5': '五', 'weekdayShort.6': '六',
      'weekdayLong.0': '周日', 'weekdayLong.1': '周一', 'weekdayLong.2': '周二', 'weekdayLong.3': '周三',
      'weekdayLong.4': '周四', 'weekdayLong.5': '周五', 'weekdayLong.6': '周六',
      'subject.en': '英语词句',
      'subject.zh': '汉语生字词',
      'calendar.heading': '{year}年 {month}',
      'calendar.eyebrow': '记忆日历',
      'calendar.badgeWrong': '错{n}',
      'calendar.badgeTasks': '听{n}',
      'calendar.badgeDone': '完成{n}',
      'calendar.badgeMissed': '漏{n}',
      'calendar.ariaWrong': '错词 {n} 个',
      'calendar.ariaTasks': '听写任务 {n} 个',
      'calendar.ariaDone': '听写已完成 {n} 个',
      'calendar.ariaMissed': '有 {n} 个听写任务漏做',
      'calendar.legendWrong': '错词',
      'calendar.legendTasks': '听写 / 计划',
      'calendar.legendDone': '当天已完成',
      'calendar.legendMissed': '有漏做',
      'calendar.tip': '点选任意日期，看看那天错了什么、要听写什么。',
      'day.wrongTitleToday': '今天错了什么',
      'day.wrongTitle': '当天错词',
      'day.tasksTitleToday': '今天需要听写',
      'day.tasksTitle': '当天听写安排',
      'day.emptyWrongToday': '今天还没有记录错词。',
      'day.emptyWrong': '这一天没有错词记录。',
      'day.emptyWrongSub': '听写结束后，把错的字词拍下来或手动输入，就会出现在这里。',
      'day.addToday': '录入今天的错词',
      'day.emptyTasksToday': '今天没有到期的听写任务。',
      'day.emptyTasksSub': '新录入的错词会从明天开始复习；到期的词会按每天上限排进听写，周日不排听写。',
      'day.emptyTasks': '这一天没有听写安排。',
      'day.emptySundayToday': '今天是周日，休息一天，不安排听写。',
      'day.emptySunday': '周日不安排听写。',
      'day.emptySundaySub': '到期的词会顺延到下周一（明天）。',
      'day.futureNote': '未来安排按“每天都按时完成”推算，实际以当天计划为准；漏做的词会顺延，周日不听写。',
      'day.pastNote': '漏做的听写会优先顺延到今天或之后，不会丢失。',
      'day.overdueChip': '逾期优先',
      'day.reviewNo': '第 {n} 次巩固',
      'day.actionCorrect': '答对',
      'day.actionWrong': '又错了',
      'day.backfillCorrect': '补录答对',
      'day.backfillWrong': '补录答错',
      'day.backfillAriaCorrect': '把“{word}”昨天听写的结果补录为答对',
      'day.backfillAriaWrong': '把“{word}”昨天听写的结果补录为又错',
      'day.backfillTitle': '补录昨天的听写',
      'day.backfillBanner': '昨天漏做的词可以补录；补录后，下一次听写从今天开始计算。',
      'day.backfillClosedBanner': '昨天漏做的词今天已有新记录，不能再补录。',
      'day.backfillClosed': '今天已处理',
      'day.saving': '记录中…',
      'day.correctNext': '已记录 · 下次 {date}',
      'day.correctMastered': '答对了 · 这个词已掌握',
      'day.wrongNext': '计划已重置 · 下次 {date}',
      'day.progress': '已完成 {done}/{total}',
      'day.allCorrect': '太棒了，今天的听写全部答对！',
      'day.completedWithMistakes': '今天的听写已完成，答错的词已经重新排入计划。',
      'day.statusCorrect': '答对',
      'day.statusWrong': '又错了',
      'day.statusMissed': '漏做',
      'day.statusProjected': '预计安排',
      'day.nextLabel': '下次 {date}',
      'day.notScheduled': '待重新排入计划',
      'day.taskAriaCorrect': '把“{word}”记为答对',
      'day.taskAriaWrong': '把“{word}”记为又错了',
      'day.wrongAt': '{time}',
      'day.a11yDateNav': '切换查看的日期',
      'day.print': '打印听写单',
      'day.printOriginal': '打印原文',
      'day.deleteToday': '删除今天录入的错词',
      'day.deleteAria': '删除今天录入的“{word}”',
      'day.deleteConfirm': '确定删除今天录入的“{word}”吗？\n\n将删除这个词条、今天的错词记录和它的未来复习安排，且无法恢复。其他词不受影响。',
      'toast.entryDeleted': '已删除今天的录入：{word}',
      'print.title': '打印听写单',
      'print.subtitle': '校对 {date} 的拼音和中文释义，保存后会在浏览器中打开打印预览。',
      'print.previewTitle': '听写单打印预览',
      'print.eyebrow': '每日听写 · 复习清单',
      'print.heading': '每日听写单',
      'print.mark': '听',
      'print.tip': '家长按提示读：语文读拼音，英语说中文意思；孩子写答案。写对的打 ✓，写错的圈出来。',
      'print.child': '学生',
      'print.total': '共 {n} 个',
      'print.enCount': '英语 {n} 个',
      'print.zhCount': '语文 {n} 个',
      'print.kickerToday': '今日听写',
      'print.kickerPlan': '当日听写',
      'print.enTag': 'EN',
      'print.zhTag': '汉',
      'print.footer': '小桃听写 · 每天进步一点点',
      'print.action': '保存并打印',
      'print.saveOnly': '保存校对',
      'print.saving': '正在保存…',
      'print.unsavedLabel': '未保存',
      'print.hint': '打印纸只显示提示和书写横线，不显示原词。点“保存并打印”会用默认浏览器打开带打印预览的打印页面；有效校对会自动保存在本机，关闭前也会先保存。',
      'print.failed': '没有打开浏览器打印预览，请重试。',
      'print.previewOpening': '正在打开打印预览…',
      'print.previewOpened': '已打开浏览器打印预览，确认打印机、纸张和页边距后即可打印。',
      'print.docTitle': '听写单 · {date}',
      'print.childMissing': '未命名',
      'print.editorTitle': '校对提示',
      'print.editorHint': '这里只修改打印用的提示，不影响原词、错题记录和复习日期。',
      'print.editorAria': '打印提示校对列表',
      'print.pinyinLabel': '拼音提示',
      'print.meaningLabel': '中文释义',
      'print.autoLabel': '自动生成',
      'print.customLabel': '已校对',
      'print.restoreAuto': '恢复自动拼音',
      'print.pinyinPlaceholder': '填写带声调的拼音',
      'print.meaningPlaceholder': '填写简短的中文释义',
      'print.promptMissingMark': '待填写提示',
      'print.promptMissing': '请填写这条提示，填写后才能打印。',
      'print.promptTooLong': '提示最多 160 个字。',
      'print.promptInvalid': '提示里有无法识别的字符，请删掉再试。',
      'print.pinyinHan': '拼音里不能出现汉字，请改用带声调的拼音。',
      'print.meaningLatin': '中文释义里不能出现英文字母，请改用中文提示。',
      'print.meaningWord': '中文释义不能包含原来的英文词句。',
      'print.stillMissing': '还差 {n} 条提示，补全后才能打印。',
      'print.invalidCount': '有 {n} 条提示需要修正。',
      'print.fixDirty': '请先修正标出的提示再保存。',
      'print.fixBeforePrint': '请先修正标出的提示，并等自动翻译完成后再打印。',
      'print.translating': '正在通过 AI 自动翻译 {n} 条缺失的释义…',
      'print.autoFilled': '已自动补全 {n} 条中文释义，请核对后再打印。',
      'print.autoFailed': '自动翻译没有完成，可重试，也可以直接在左侧手动填写。',
      'print.retryMissing': '重试未填项',
      'print.saved': '已保存 {n} 项校对。',
      'print.savedPlain': '校对已保存。',
      'print.saveFailed': '保存校对失败，请重试。',
      'print.autoSaving': '正在自动保存校对…',
      'print.autoSaved': '已自动保存 {n} 项校对。',
      'print.autoSaveFailed': '自动保存失败，填写内容还在；请重试，或点“保存校对”。',
      'print.statusReady': '所有提示都已备好，可以保存并打印。',
      'print.originalTitle': '打印原文',
      'print.originalSubtitle': '校对 {date} 的拼音和中文释义；原文会同时印出英文和中文释义、汉字和拼音。',
      'print.originalPreviewTitle': '原文打印预览',
      'print.originalEyebrow': '每日听写 · 原文对照',
      'print.originalHeading': '每日听写原文',
      'print.originalMark': '原',
      'print.originalTip': '对照朗读：英文和中文释义一起看，汉字和拼音一起读。读熟以后，再用听写单听写。',
      'print.originalKickerToday': '今日原文',
      'print.originalKickerPlan': '当日原文',
      'print.originalDocTitle': '听写原文 · {date}',
      'print.originalHint': '原文会同时印出英文和中文释义、汉字和拼音。点“保存并打印”会用默认浏览器打开带打印预览的打印页面；有效校对会自动保存在本机，关闭前也会先保存。',
      'print.originalAction': '保存并打印原文',
      'print.originalPinyinLabel': '拼音',
      'print.originalMeaningLabel': '中文释义',
      'source.manual': '手动录入',
      'source.ocr': '照片录入',
      'source.reviewWrong': '复习又错',
      'source.backfill': '补录昨天',
      'photo.title': '录入原图',
      'photo.alt': '录入错词时的原图：{name}',
      'photo.missing': '找不到这张原图，可能已经被移除。',
      'vocab.title': '生词本',
      'vocab.count': '共 {n} 个',
      'vocab.ruleHint': '最近 = 近 {days} 天内又错；高频 = 累计答错 ≥ {threshold} 次。',
      'vocab.all': '全部',
      'vocab.recent': '最近错',
      'vocab.high': '高频错',
      'vocab.learning': '巩固中',
      'vocab.mastered': '已掌握',
      'vocab.searchPlaceholder': '搜索生词…',
      'vocab.clearSearch': '清除搜索',
      'vocab.sortAria': '生词排序方式',
      'vocab.sortRecent': '最近出错优先',
      'vocab.sortFreq': '错误次数最多',
      'vocab.sortNext': '下次听写最早',
      'vocab.sortAlpha': '按名称排序',
      'vocab.tagRecent': '最近错',
      'vocab.tagHigh': '高频 ×{n}',
      'vocab.wrongTimes': '错 {n} 次',
      'vocab.correctTimes': '对 {n} 次',
      'vocab.lastWrong': '最近错于 {date}',
      'vocab.dueToday': '今天听写',
      'vocab.nextDue': '下次 {date}',
      'vocab.pendingSchedule': '待安排',
      'vocab.progressTitle': '已连续答对 {n}/8 次',
      'vocab.progressLabel': '{n}/8',
      'vocab.showHistory': '展开学习记录：{word}',
      'vocab.hideHistory': '收起学习记录：{word}',
      'vocab.historyTitle': '学习记录',
      'vocab.historyCount': '共 {n} 条',
      'vocab.historyNote': '巩固进度随着每次听写结果更新。',
      'vocab.eventCorrect': '复习答对',
      'vocab.eventWrongEntry': '听写错误',
      'vocab.eventWrongPhoto': '照片录入错词',
      'vocab.eventWrongReview': '复习时又错',
      'vocab.eventCorrectBackfill': '补录昨天：答对',
      'vocab.eventWrongBackfill': '补录昨天：又错',
      'vocab.eventPhoto': '查看当时的照片',
      'vocab.masteredNote': '已连续答对 8 次，完成本轮巩固。若以后再次听写出错，会自动重启复习计划。',
      'vocab.learningNote': '答对会拉长复习间隔；答错会从次日重新开始。',
      'vocab.emptyTitle': '生词本还是空的',
      'vocab.emptySub': '把今天听写错的单词或生字录进来，复习计划会自动排好。',
      'vocab.emptyFiltered': '没有符合条件的生词。',
      'vocab.resetFilters': '清除筛选',
      'vocab.showMore': '显示更多（还有 {n} 个）',
      'entry.title': '录入今天的错词',
      'entry.subtitle': '记为今天出错，从明天开始按记忆节奏复习。',
      'entry.subjectLabel': '正在录入',
      'entry.tabManual': '手动输入',
      'entry.tabPhoto': '照片识别',
      'entry.manualLabel': '要记录的英语词句或生字词',
      'entry.manualHintEn': '用 | 或换行分隔多条；句子里的空格和标点会保留。例如：I like apples. | She is happy.',
      'entry.manualHintZh': '用逗号、顿号、分号或换行分隔。例如：春天，花朵，蜜蜂',
      'entry.placeholderEn': 'apple | beautiful | library\nI like apples. | She goes to school by bus.',
      'entry.placeholderZh': '春天，花朵，蜜蜂\n图书馆，小朋友\n认真',
      'entry.willAdd': '将记录 {n} 条',
      'entry.morePreview': '还有 {n} 个',
      'entry.inputLabelAria': '输入要记录的错词',
      'entry.emptyInput': '请先输入要记录的错词。',
      'entry.tooMany': '一次最多录入 300 条，请分批保存。',
      'entry.invalidRows': '有 {n} 条格式不合适（英语需含英文字母，汉语需含汉字，最长 80 个字符），请修改或取消勾选。',
      'entry.photoDropTitle': '上传听写本或试卷上的错词照片',
      'entry.photoDropSub': '支持 JPG、PNG、WEBP、BMP、GIF、TIFF，单张不超过 20MB。可以拖入照片，或点击选择。',
      'entry.choosePhoto': '选择照片',
      'entry.replacePhoto': '更换照片',
      'entry.removePhoto': '移除照片',
      'entry.photoAlt': '待识别的听写错词照片',
      'entry.fileAria': '选择错词照片',
      'entry.uploading': '正在保存照片…',
      'entry.recognizing': '正在识别照片里的文字，请稍等几秒…',
      'entry.recognize': '上传并识别',
      'entry.recognizeAgain': '重新识别',
      'entry.engineLocal': '识别方式：本机识别',
      'entry.engineOnline': '识别方式：在线识别',
      'entry.engineNone': '没有得到识别结果，你可以在下面手动补充。',
      'entry.ocrResultsTitle': '识别结果（可以修改）',
      'entry.ocrResultsHint': '请核对文字：取消勾选、直接修改，或添加漏掉的内容都可以。',
      'entry.addRow': '添加一行',
      'entry.rowPlaceholderEn': '输入一个单词或句子',
      'entry.rowPlaceholderZh': '输入一个生字词',
      'entry.rowAria': '第 {n} 个词',
      'entry.includeRow': '记录第 {n} 个词',
      'entry.removeRow': '移除第 {n} 行',
      'entry.photoHint': '图片识别不一定完全准确，保存前请核对这些内容。',
      'entry.photoErrorEmpty': '请至少选择一个识别出的条目，或者先手动添加一条。',
      'entry.saveManual': '保存到错词本',
      'entry.savePhoto': '记录所选错词',
      'entry.saving': '保存中…',
      'entry.savedNew': '已记录 {n} 条错词，复习计划已经排好。',
      'entry.savedMixed': '已记录 {n} 条错词；另有 {dup} 条今天已经记过，没有重复计数。',
      'entry.alreadyAdded': '这些内容今天已经记录过，没有重复计数。',
      'entry.unsupportedImage': '请选择 JPG、PNG、WEBP、BMP、GIF 或 TIFF 格式的图片。',
      'entry.tooLarge': '单张照片不能超过 20MB，请压缩后再试。',
      'entry.readFailed': '读取照片失败，请重新选择。',
      'entry.uploadFailed': '照片没有上传成功，请重试。',
      'entry.wait': '请稍候…',
      'settings.title': '设置与备份',
      'settings.subtitle': '调整每天听写量和标记范围；所有数据只保存在本机。',
      'settings.capsTitle': '每天听写上限',
      'settings.capsHint': '到期词多于上限时，多出的词会顺延到之后，不会丢失。',
      'settings.capEn': '英语词句',
      'settings.capZh': '汉语生字词',
      'settings.unitWords': '个 / 天',
      'settings.unitDays': '天',
      'settings.unitTimes': '次',
      'settings.markersTitle': '生词标记',
      'settings.recentDays': '“最近错”的天数范围',
      'settings.recentDaysHint': '在这个天数内最后错过，就显示“最近错”。',
      'settings.threshold': '“高频错”的最少错误次数',
      'settings.thresholdHint': '累计听写错误达到这个次数，就标为“高频错”。',
      'settings.ocrTitle': '照片识别方式',
      'settings.ocrLocal': '仅本机识别（推荐）',
      'settings.ocrLocalDesc': '照片只在本机处理，不联网。',
      'settings.ocrOnline': '本机优先，失败时在线识别',
      'settings.ocrOnlineDesc': '只有本机识别失败时才发送照片；需要先配置在线识别服务。',
      'settings.ocrUnavailable': '当前环境没有配置在线识别，暂时只能使用本机识别。',
      'settings.ocrAvailableModel': '在线模型：{model}',
      'settings.ocrPrivacy': '无论选择哪种方式，词库和照片都只保存在这台电脑。',
      'settings.save': '保存设置',
      'settings.saving': '保存中…',
      'settings.savedToast': '设置已保存。',
      'settings.validation': '请填写范围内的整数：每天上限 1–200，最近 1–30 天，高频 2–20 次。',
      'settings.backupTitle': '备份与恢复',
      'settings.backupHint': '备份只包含当前孩子“{name}”的词库、听写记录和原图，请妥善保管。',
      'settings.export': '导出备份',
      'settings.exporting': '正在准备备份…',
      'settings.import': '从备份恢复',
      'settings.importing': '正在恢复…',
      'settings.exportedToast': '备份已导出。',
      'settings.restoredToast': '已从备份恢复：{items} 个词，{events} 条学习记录。',
      'settings.restoreConfirm': '从备份恢复会替换当前孩子“{name}”的词库、听写记录和照片，不会影响其他孩子。确定继续吗？',
      'settings.restoreInvalid': '这个文件不是有效的小桃听写备份。',
      'settings.dataTitle': '本地数据位置',
      'settings.dataHint': '数据不会上传到云端。删除插件或清理这个目录前，请先导出备份。',
      'toast.reviewCorrect': '已记录答对：{word}',
      'toast.reviewWrong': '已记录又错：{word}，会重新安排复习。',
      'toast.backfillCorrect': '已补录昨天答对：{word}，下一次听写从今天重新计算。',
      'toast.backfillWrong': '已补录昨天又错：{word}，会重新安排复习。',
      'hero.todayWrong': '今日错词 {n}',
      'hero.todayPending': '今日待听写 {n}',
      'hero.totalWords': '生词本 {n}',
      'footer.local': '数据只保存在这台电脑 · 需要时可在「设置与备份」中导出备份',
      'children.barAria': '当前孩子与切换',
      'children.barTitle': '正在为谁记录',
      'children.barHint': '每个孩子拥有独立的生词本和听写记录',
      'children.switchAria': '切换孩子',
      'children.chipAria': '{name}，{n} 个词条',
      'children.chipHint': '点击切换到 {name}',
      'children.testChipHint': '测试孩子：用于插件验证，可随时重置',
      'children.testBadge': '测试',
      'children.countShort': '{n} 词',
      'children.manage': '管理孩子',
      'children.title': '孩子与测试区',
      'children.subtitle': '每个孩子都有自己的日历、错词和听写进度。',
      'children.listAria': '孩子列表',
      'children.testTitle': '给插件留一个验证位置',
      'children.testHint': '以后修改或升级插件后，可以切换到“测试孩子”试用新功能。测试区的词条与真实孩子互不影响，需要时可随时重置。',
      'children.editing': '正在重命名',
      'children.renameLabel': '新名字',
      'children.renamePlaceholder': '输入新的称呼',
      'children.saveRename': '保存',
      'children.cancelRename': '取消',
      'children.rename': '重命名',
      'children.resetTest': '重置测试区',
      'children.delete': '删除',
      'children.deleteAria': '删除 {name}',
      'children.entryCount': '{n} 个词条',
      'children.baseBadge': '初始数据',
      'children.sampleBadge': '新孩子',
      'children.newLabel': '新增一个孩子',
      'children.namePlaceholder': '例如：小桃子、弟弟',
      'children.add': '添加并切换',
      'children.newHint': '最多 12 个孩子。新孩子只有一个空词库，不会复制其他孩子的数据；创建后会立即切换过去。',
      'children.nameRequired': '请先输入孩子的名字。',
      'children.nameTooLong': '名字最多 20 个字。',
      'children.duplicateName': '已经有一个同名的孩子了，请换一个名字。',
      'children.createdToast': '已创建并切换到“{name}”。',
      'children.renamedToast': '已改名为“{name}”。',
      'children.deletedToast': '已删除孩子。',
      'children.resetToast': '测试区已清空，可以开始新的验证啦。',
      'children.deleteConfirm': '确定删除“{name}”吗？\n\n这个孩子的所有错词、听写记录和照片都会从本机永久删除，且无法恢复。',
      'children.resetConfirm': '确定重置“测试孩子”吗？\n\n测试区的所有词条、听写记录和照片都会清空，真实孩子的数据不受影响。',
      'children.localNote': '数据仅保存在本机，每个孩子分开存放',
      'children.currentBadge': '当前',
      'children.testNameLocked': '测试孩子的名字固定，确保以后能找到它。',
      'children.loading': '正在处理…',
    }

    const EN = {
      'app.eyebrow': 'Dictation Notebook · Daily practice',
      'app.title': 'Xiaotao Dictation',
      'app.subtitle': 'Turn every slip into a well-timed next review.',
      'app.version': 'Plugin version v{version}',
      'app.versionHint': 'Current plugin version: v{version}. Please include it when reporting a problem.',
      'action.add': 'Add mistakes',
      'action.settings': 'Settings & backup',
      'action.cancel': 'Cancel',
      'action.save': 'Save',
      'action.close': 'Close',
      'action.print': 'Print',
      'action.retry': 'Try again',
      'action.today': 'Today',
      'action.prevMonth': 'Previous month',
      'action.nextMonth': 'Next month',
      'action.prevDay': 'Previous day',
      'action.nextDay': 'Next day',
      'action.dismiss': 'Dismiss',
      'common.today': 'Today',
      'common.unknownError': 'That didn’t finish. Please try again.',
      'common.wait': 'One moment…',
      'common.due': 'due',
      'loading.state': 'Opening Xiaotao Dictation…',
      'error.loadTitle': 'Xiaotao Dictation isn’t available yet',
      'error.refresh': 'Refresh failed. Showing the last saved view.',
      'date.md': '{month} {day}',
      'date.full': '{weekday}, {md}',
      'month.1': 'January', 'month.2': 'February', 'month.3': 'March', 'month.4': 'April',
      'month.5': 'May', 'month.6': 'June', 'month.7': 'July', 'month.8': 'August',
      'month.9': 'September', 'month.10': 'October', 'month.11': 'November', 'month.12': 'December',
      'weekdayShort.0': 'Su', 'weekdayShort.1': 'Mo', 'weekdayShort.2': 'Tu', 'weekdayShort.3': 'We',
      'weekdayShort.4': 'Th', 'weekdayShort.5': 'Fr', 'weekdayShort.6': 'Sa',
      'weekdayLong.0': 'Sunday', 'weekdayLong.1': 'Monday', 'weekdayLong.2': 'Tuesday', 'weekdayLong.3': 'Wednesday',
      'weekdayLong.4': 'Thursday', 'weekdayLong.5': 'Friday', 'weekdayLong.6': 'Saturday',
      'subject.en': 'English words & sentences',
      'subject.zh': 'Chinese characters & words',
      'calendar.heading': '{month} {year}',
      'calendar.eyebrow': 'Review calendar',
      'calendar.badgeWrong': 'Err {n}',
      'calendar.badgeTasks': 'Due {n}',
      'calendar.badgeDone': 'Done {n}',
      'calendar.badgeMissed': 'Missed {n}',
      'calendar.ariaWrong': '{n} mistakes',
      'calendar.ariaTasks': '{n} dictation tasks',
      'calendar.ariaDone': '{n} dictation tasks, all done',
      'calendar.ariaMissed': '{n} missed dictation tasks',
      'calendar.legendWrong': 'Mistakes',
      'calendar.legendTasks': 'Dictation / planned',
      'calendar.legendDone': 'Completed',
      'calendar.legendMissed': 'Missed',
      'calendar.tip': 'Pick any date to see what went wrong and what is due.',
      'day.wrongTitleToday': 'Mistakes today',
      'day.wrongTitle': 'Mistakes that day',
      'day.tasksTitleToday': 'Dictation for today',
      'day.tasksTitle': 'Dictation plan for that day',
      'day.emptyWrongToday': 'No mistakes recorded today yet.',
      'day.emptyWrong': 'No mistakes recorded on this day.',
      'day.emptyWrongSub': 'After dictation, add the missed words by photo or by typing and they’ll appear here.',
      'day.addToday': 'Add today’s mistakes',
      'day.emptyTasksToday': 'Nothing is due for dictation today.',
      'day.emptyTasksSub': 'New mistakes start their review tomorrow; due words fill each day up to your daily limit. No dictation is scheduled on Sundays.',
      'day.emptyTasks': 'No dictation scheduled for this day.',
      'day.emptySundayToday': 'It’s Sunday — a rest day, with no dictation scheduled.',
      'day.emptySunday': 'No dictation is scheduled on Sundays.',
      'day.emptySundaySub': 'Due words move forward to Monday.',
      'day.futureNote': 'Future dates are projected assuming every review is completed on time. Missed reviews move forward; no dictation is scheduled on Sundays.',
      'day.pastNote': 'Unfinished reviews move forward to today or later and are never lost.',
      'day.overdueChip': 'Catch-up first',
      'day.reviewNo': 'Review {n} of 8',
      'day.actionCorrect': 'Correct',
      'day.actionWrong': 'Wrong again',
      'day.backfillCorrect': 'Fill in correct',
      'day.backfillWrong': 'Fill in wrong',
      'day.backfillAriaCorrect': 'Fill in yesterday’s result for “{word}” as correct',
      'day.backfillAriaWrong': 'Fill in yesterday’s result for “{word}” as wrong again',
      'day.backfillTitle': 'Fill in yesterday’s dictation',
      'day.backfillBanner': 'Missed words from yesterday can be filled in. The next dictation is scheduled from today.',
      'day.backfillClosedBanner': 'Yesterday’s missed words already have a new result today, so they can no longer be filled in.',
      'day.backfillClosed': 'Already handled today',
      'day.saving': 'Saving…',
      'day.correctNext': 'Recorded · next {date}',
      'day.correctMastered': 'Correct · this word is mastered',
      'day.wrongNext': 'Plan restarted · next {date}',
      'day.progress': '{done} of {total} done',
      'day.allCorrect': 'Wonderful — every word in today’s dictation was correct!',
      'day.completedWithMistakes': 'Today’s dictation is complete. The missed words are back in the plan.',
      'day.statusCorrect': 'Correct',
      'day.statusWrong': 'Wrong again',
      'day.statusMissed': 'Missed',
      'day.statusProjected': 'Planned',
      'day.nextLabel': 'Next {date}',
      'day.notScheduled': 'Waiting for a new slot',
      'day.taskAriaCorrect': 'Mark “{word}” as correct',
      'day.taskAriaWrong': 'Mark “{word}” as wrong again',
      'day.wrongAt': '{time}',
      'day.a11yDateNav': 'Change the day being viewed',
      'day.print': 'Print sheet',
      'day.printOriginal': 'Print original',
      'day.deleteToday': 'Delete this word entered today',
      'day.deleteAria': 'Delete “{word}” entered today',
      'day.deleteConfirm': 'Delete “{word}”, entered today?\n\nThis removes the word, today’s mistake record, and its future reviews. It cannot be undone. Other words are not affected.',
      'toast.entryDeleted': 'Deleted today’s entry: {word}',
      'print.title': 'Print dictation sheet',
      'print.subtitle': 'Check the pinyin and Chinese meanings for {date}; saving opens a print preview in your browser.',
      'print.previewTitle': 'Print preview of the dictation sheet',
      'print.eyebrow': 'DAILY DICTATION · REVIEW LIST',
      'print.heading': 'Daily Dictation Sheet',
      'print.mark': 'D',
      'print.tip': 'Read each prompt aloud: pinyin for Chinese, the Chinese meaning for English. Your child writes the answer. Tick ✓ for correct; circle any mistakes.',
      'print.child': 'Student',
      'print.total': '{n} words',
      'print.enCount': 'English {n}',
      'print.zhCount': 'Chinese {n}',
      'print.kickerToday': 'TODAY’S DICTATION',
      'print.kickerPlan': 'DICTATION FOR THE DAY',
      'print.enTag': 'EN',
      'print.zhTag': 'ZH',
      'print.footer': 'Xiaotao Dictation · A little practice, every day',
      'print.action': 'Save & print',
      'print.saveOnly': 'Save prompts',
      'print.saving': 'Saving…',
      'print.unsavedLabel': 'Unsaved',
      'print.hint': 'The sheet shows only prompts and writing lines, never the original words. “Save & print” opens a print preview in your default browser; valid edits are still auto-saved on this device.',
      'print.failed': 'Couldn’t open the browser print preview. Please try again.',
      'print.previewOpening': 'Opening print preview…',
      'print.previewOpened': 'Print preview opened in your browser. Check the printer, paper, and margins, then print.',
      'print.docTitle': 'Dictation sheet · {date}',
      'print.childMissing': 'Unnamed',
      'print.editorTitle': 'Check the prompts',
      'print.editorHint': 'These prompts are for printing only. They do not change the original words, mistakes, or review dates.',
      'print.editorAria': 'Print prompt proofreading list',
      'print.pinyinLabel': 'Pinyin prompt',
      'print.meaningLabel': 'Chinese meaning',
      'print.autoLabel': 'Auto',
      'print.customLabel': 'Checked',
      'print.restoreAuto': 'Restore automatic pinyin',
      'print.pinyinPlaceholder': 'Enter pinyin with tone marks',
      'print.meaningPlaceholder': 'Enter a short Chinese meaning',
      'print.promptMissingMark': 'Prompt needed',
      'print.promptMissing': 'Fill in this prompt before printing.',
      'print.promptTooLong': 'Keep prompts to 160 characters or fewer.',
      'print.promptInvalid': 'This prompt contains unsupported characters. Remove them and try again.',
      'print.pinyinHan': 'Pinyin cannot contain Chinese characters. Use pinyin with tone marks.',
      'print.meaningLatin': 'The Chinese meaning cannot contain English letters. Use a Chinese prompt.',
      'print.meaningWord': 'The Chinese meaning cannot contain the original English text.',
      'print.stillMissing': 'Prompts still needed: {n}. Fill them in before printing.',
      'print.invalidCount': 'Fix the highlighted prompts ({n}) before printing.',
      'print.fixDirty': 'Fix the highlighted prompts before saving.',
      'print.fixBeforePrint': 'Fix the highlighted prompts and wait for automatic translation before printing.',
      'print.translating': 'Using AI to translate {n} missing meaning(s)…',
      'print.autoFilled': 'Auto-filled {n} Chinese meaning(s). Please check them before printing.',
      'print.autoFailed': 'Automatic translation didn’t finish. Try again, or type the prompts manually on the left.',
      'print.retryMissing': 'Retry missing translations',
      'print.saved': 'Saved {n} prompt edit(s).',
      'print.savedPlain': 'Proofreading saved.',
      'print.saveFailed': 'Couldn’t save the proofreading. Please try again.',
      'print.autoSaving': 'Auto-saving proofreading…',
      'print.autoSaved': 'Auto-saved {n} prompt edit(s).',
      'print.autoSaveFailed': 'Auto-save failed, but your edits are still here. Try again or use “Save prompts”.',
      'print.statusReady': 'All prompts are ready. You can save and print.',
      'print.originalTitle': 'Print originals',
      'print.originalSubtitle': 'Check the pinyin and Chinese meanings for {date}; originals print English with Chinese meanings, and Chinese characters with pinyin.',
      'print.originalPreviewTitle': 'Original text print preview',
      'print.originalEyebrow': 'DAILY DICTATION · ORIGINAL TEXT',
      'print.originalHeading': 'Daily Dictation Originals',
      'print.originalMark': 'O',
      'print.originalTip': 'Read together: pair each English word or sentence with its Chinese meaning, and each Chinese word with its pinyin. Once it is familiar, use the dictation sheet.',
      'print.originalKickerToday': 'TODAY’S ORIGINALS',
      'print.originalKickerPlan': 'ORIGINALS FOR THE DAY',
      'print.originalDocTitle': 'Dictation originals · {date}',
      'print.originalHint': 'Originals print English with Chinese meanings, and Chinese characters with pinyin. “Save & print” opens a print preview in your default browser; valid edits are still auto-saved on this device.',
      'print.originalAction': 'Save & print originals',
      'print.originalPinyinLabel': 'Pinyin',
      'print.originalMeaningLabel': 'Meaning',
      'source.manual': 'Typed',
      'source.ocr': 'From photo',
      'source.reviewWrong': 'Wrong on review',
      'source.backfill': 'Backfilled yesterday',
      'photo.title': 'Original photo',
      'photo.alt': 'Original photo used to add mistakes: {name}',
      'photo.missing': 'This photo can’t be found. It may have been removed.',
      'vocab.title': 'Word notebook',
      'vocab.count': '{n} words',
      'vocab.ruleHint': 'Recent = missed within {days} days; Frequent = {threshold}+ mistakes in total.',
      'vocab.all': 'All',
      'vocab.recent': 'Recent',
      'vocab.high': 'Frequent',
      'vocab.learning': 'Learning',
      'vocab.mastered': 'Mastered',
      'vocab.searchPlaceholder': 'Search words…',
      'vocab.clearSearch': 'Clear search',
      'vocab.sortAria': 'Sort words',
      'vocab.sortRecent': 'Most recent mistake',
      'vocab.sortFreq': 'Most mistakes',
      'vocab.sortNext': 'Next dictation first',
      'vocab.sortAlpha': 'By name',
      'vocab.tagRecent': 'Recent',
      'vocab.tagHigh': 'High ×{n}',
      'vocab.wrongTimes': '{n} mistakes',
      'vocab.correctTimes': '{n} correct',
      'vocab.lastWrong': 'Last missed {date}',
      'vocab.dueToday': 'Due today',
      'vocab.nextDue': 'Next {date}',
      'vocab.pendingSchedule': 'Not scheduled',
      'vocab.progressTitle': '{n}/8 correct in a row',
      'vocab.progressLabel': '{n}/8',
      'vocab.showHistory': 'Show learning history for {word}',
      'vocab.hideHistory': 'Hide learning history for {word}',
      'vocab.historyTitle': 'Learning history',
      'vocab.historyCount': '{n} events',
      'vocab.historyNote': 'Progress updates after every dictation result.',
      'vocab.eventCorrect': 'Correct on review',
      'vocab.eventWrongEntry': 'Wrong in dictation',
      'vocab.eventWrongPhoto': 'Mistake added from a photo',
      'vocab.eventWrongReview': 'Wrong again on review',
      'vocab.eventCorrectBackfill': 'Backfilled yesterday: correct',
      'vocab.eventWrongBackfill': 'Backfilled yesterday: wrong again',
      'vocab.eventPhoto': 'View the original photo',
      'vocab.masteredNote': '8 correct reviews in a row complete this round. A future dictation mistake restarts the plan.',
      'vocab.learningNote': 'Correct answers stretch the interval; a mistake restarts from the next day.',
      'vocab.emptyTitle': 'Your word notebook is empty',
      'vocab.emptySub': 'Add today’s missed words and the review schedule is arranged for you.',
      'vocab.emptyFiltered': 'No words match these filters.',
      'vocab.resetFilters': 'Clear filters',
      'vocab.showMore': 'Show more ({n} remaining)',
      'entry.title': 'Add today’s mistakes',
      'entry.subtitle': 'Recorded as wrong today; reviews begin tomorrow.',
      'entry.subjectLabel': 'Adding to',
      'entry.tabManual': 'Type it in',
      'entry.tabPhoto': 'Use a photo',
      'entry.manualLabel': 'English words/sentences or Chinese characters/words to add',
      'entry.manualHintEn': 'Separate entries with | or new lines. Spaces and punctuation inside a sentence are kept. For example: I like apples. | She is happy.',
      'entry.manualHintZh': 'Separate entries with commas, Chinese commas, semicolons, or new lines. For example: 春天，花朵，蜜蜂',
      'entry.placeholderEn': 'apple | beautiful | library\nI like apples. | She goes to school by bus.',
      'entry.placeholderZh': '春天，花朵，蜜蜂\n图书馆，小朋友\n认真',
      'entry.willAdd': '{n} entries ready',
      'entry.morePreview': '+{n} more',
      'entry.inputLabelAria': 'Type the missed words or sentences',
      'entry.emptyInput': 'Type at least one word or sentence first.',
      'entry.tooMany': 'You can add up to 300 entries at once. Please split them into batches.',
      'entry.invalidRows': '{n} entries have a format that won’t work (English needs letters, Chinese needs Chinese characters, up to 80 characters). Edit them or uncheck them.',
      'entry.photoDropTitle': 'Upload a photo of mistakes from a dictation book or worksheet',
      'entry.photoDropSub': 'JPG, PNG, WEBP, BMP, GIF or TIFF, up to 20MB. Drag a photo here or click to choose one.',
      'entry.choosePhoto': 'Choose a photo',
      'entry.replacePhoto': 'Choose another photo',
      'entry.removePhoto': 'Remove photo',
      'entry.photoAlt': 'Photo of dictation mistakes to recognize',
      'entry.fileAria': 'Choose a photo of the missed words',
      'entry.uploading': 'Saving the photo…',
      'entry.recognizing': 'Reading the text in the photo. This takes a few seconds…',
      'entry.recognize': 'Upload and recognize',
      'entry.recognizeAgain': 'Recognize again',
      'entry.engineLocal': 'Recognized on this device',
      'entry.engineOnline': 'Recognized online',
      'entry.engineNone': 'No text was recognized. You can add the words below.',
      'entry.ocrResultsTitle': 'Recognized text (editable)',
      'entry.ocrResultsHint': 'Check each entry. Uncheck it, edit it, or add anything the photo missed.',
      'entry.addRow': 'Add a row',
      'entry.rowPlaceholderEn': 'Type a word or sentence',
      'entry.rowPlaceholderZh': 'Type a character or word',
      'entry.rowAria': 'Word {n}',
      'entry.includeRow': 'Include word {n}',
      'entry.removeRow': 'Remove row {n}',
      'entry.photoHint': 'Recognition may be imperfect, so check these entries before saving.',
      'entry.photoErrorEmpty': 'Select at least one recognized entry, or add one manually first.',
      'entry.saveManual': 'Add to word notebook',
      'entry.savePhoto': 'Add selected words',
      'entry.saving': 'Saving…',
      'entry.savedNew': 'Added {n} entries. The review schedule is ready.',
      'entry.savedMixed': 'Added {n} entries; {dup} were already recorded today and weren’t counted twice.',
      'entry.alreadyAdded': 'These entries are already recorded today and weren’t counted twice.',
      'entry.unsupportedImage': 'Please choose a JPG, PNG, WEBP, BMP, GIF or TIFF image.',
      'entry.tooLarge': 'Each photo must be 20MB or smaller. Please compress it and try again.',
      'entry.readFailed': 'Couldn’t read that photo. Please choose it again.',
      'entry.uploadFailed': 'The photo wasn’t uploaded. Please try again.',
      'entry.wait': 'One moment…',
      'settings.title': 'Settings & backup',
      'settings.subtitle': 'Adjust daily limits and word markers. Everything stays on this computer.',
      'settings.capsTitle': 'Daily dictation limit',
      'settings.capsHint': 'When more words are due than the limit, the rest move forward and are never lost.',
      'settings.capEn': 'English words & sentences',
      'settings.capZh': 'Chinese characters & words',
      'settings.unitWords': 'per day',
      'settings.unitDays': 'days',
      'settings.unitTimes': 'times',
      'settings.markersTitle': 'Word markers',
      'settings.recentDays': '“Recent” window (days)',
      'settings.recentDaysHint': 'A word last missed within this many days is marked Recent.',
      'settings.threshold': 'Mistakes needed for “Frequent”',
      'settings.thresholdHint': 'A word with at least this many dictation mistakes is marked Frequent.',
      'settings.ocrTitle': 'Photo recognition',
      'settings.ocrLocal': 'On this device only (recommended)',
      'settings.ocrLocalDesc': 'Photos are processed only on this computer and never sent online.',
      'settings.ocrOnline': 'On this device first, online fallback',
      'settings.ocrOnlineDesc': 'A photo is sent only if on-device recognition fails. Requires a configured online OCR service.',
      'settings.ocrUnavailable': 'Online recognition isn’t configured here, so only on-device recognition is available.',
      'settings.ocrAvailableModel': 'Online model: {model}',
      'settings.ocrPrivacy': 'Either way, your words and photos are stored only on this computer.',
      'settings.save': 'Save settings',
      'settings.saving': 'Saving…',
      'settings.savedToast': 'Settings saved.',
      'settings.validation': 'Enter whole numbers in range: daily limits 1–200, recent window 1–30 days, and 2–20 mistakes for Frequent.',
      'settings.backupTitle': 'Backup & restore',
      'settings.backupHint': 'A backup contains only the current child’s ({name}) words, dictation history, and original photos. Keep it somewhere safe.',
      'settings.export': 'Export backup',
      'settings.exporting': 'Preparing backup…',
      'settings.import': 'Restore from backup',
      'settings.importing': 'Restoring…',
      'settings.exportedToast': 'Backup exported.',
      'settings.restoredToast': 'Restored {items} words and {events} learning records.',
      'settings.restoreConfirm': 'Restoring will replace the current child’s ({name}) words, dictation history, and photos. Other children are not affected. Continue?',
      'settings.restoreInvalid': 'This file isn’t a valid Xiaotao Dictation backup.',
      'settings.dataTitle': 'Local data location',
      'settings.dataHint': 'Nothing is uploaded to the cloud. Export a backup before removing the plugin or clearing this folder.',
      'toast.reviewCorrect': 'Correct: {word}',
      'toast.reviewWrong': 'Wrong again: {word}. It is back in the review plan.',
      'toast.backfillCorrect': 'Yesterday’s result filled in as correct: {word}. Its next dictation is scheduled from today.',
      'toast.backfillWrong': 'Yesterday’s result filled in as wrong again: {word}. It is back in the review plan.',
      'hero.todayWrong': 'Mistakes today {n}',
      'hero.todayPending': 'Due today {n}',
      'hero.totalWords': 'Notebook {n}',
      'footer.local': 'Your data stays on this computer · Export a backup from Settings & backup when needed',
      'children.barAria': 'Current child and switcher',
      'children.barTitle': 'Who are you recording for?',
      'children.barHint': 'Each child has their own wordbook and dictation history',
      'children.switchAria': 'Switch child',
      'children.chipAria': '{name}, {n} entries',
      'children.chipHint': 'Switch to {name}',
      'children.testChipHint': 'Test child for plugin checks; can be reset at any time',
      'children.testBadge': 'Test',
      'children.countShort': '{n} words',
      'children.manage': 'Manage children',
      'children.title': 'Children & test space',
      'children.subtitle': 'Each child has their own calendar, mistakes, and review progress.',
      'children.listAria': 'Children',
      'children.testTitle': 'A practice space for future plugin checks',
      'children.testHint': 'After changing or upgrading the plugin, switch to “测试孩子” to try the new version. Its words and history stay separate from real children, and it can be reset whenever you like.',
      'children.editing': 'Renaming',
      'children.renameLabel': 'New name',
      'children.renamePlaceholder': 'Enter a new name',
      'children.saveRename': 'Save',
      'children.cancelRename': 'Cancel',
      'children.rename': 'Rename',
      'children.resetTest': 'Reset test space',
      'children.delete': 'Delete',
      'children.deleteAria': 'Delete {name}',
      'children.entryCount': '{n} entries',
      'children.baseBadge': 'Starting data',
      'children.sampleBadge': 'New child',
      'children.newLabel': 'Add a child',
      'children.namePlaceholder': 'e.g. Mia or Leo',
      'children.add': 'Add & switch',
      'children.newHint': 'Up to 12 children. A new child starts with an empty wordbook — other children’s data is never copied. You will switch to the new child right away.',
      'children.nameRequired': 'Enter a name first.',
      'children.nameTooLong': 'Names can be up to 20 characters.',
      'children.duplicateName': 'A child with that name already exists. Try another name.',
      'children.createdToast': 'Created and switched to “{name}”.',
      'children.renamedToast': 'Renamed to “{name}”.',
      'children.deletedToast': 'Child deleted.',
      'children.resetToast': 'The test space is empty again.',
      'children.deleteConfirm': 'Delete “{name}”?\n\nAll of this child’s words, dictation history, and photos will be permanently removed from this computer. This cannot be undone.',
      'children.resetConfirm': 'Reset the test child?\n\nAll test words, dictation history, and photos will be cleared. Real children’s data is not affected.',
      'children.localNote': 'Data stays on this computer, separated by child',
      'children.currentBadge': 'Active',
      'children.testNameLocked': 'The test child’s name is fixed so you can always find it later.',
      'children.loading': 'Working…',
    }

    // ---------- Small pure helpers ----------

    function parseYmd(value) {
      const [y, m, d] = String(value || '').split('-').map(Number)
      return new Date(Date.UTC(y, (m || 1) - 1, d || 1))
    }
    function ymd(date) { return date.toISOString().slice(0, 10) }
    function addDaysStr(value, days) {
      const date = parseYmd(value)
      date.setUTCDate(date.getUTCDate() + days)
      return ymd(date)
    }
    function monthOf(value) { return String(value || '').slice(0, 7) }
    function shiftMonth(value, delta) {
      const [y, m] = value.split('-').map(Number)
      return ymd(new Date(Date.UTC(y, m - 1 + delta, 1))).slice(0, 7)
    }
    function mdLabel(value, t) {
      const date = parseYmd(value)
      return t('date.md', { month: t(`month.${date.getUTCMonth() + 1}`), day: date.getUTCDate() })
    }
    function fullDateLabel(value, t) {
      const date = parseYmd(value)
      return t('date.full', { md: mdLabel(value, t), weekday: t(`weekdayLong.${date.getUTCDay()}`) })
    }
    function normalizePrintPromptValue(value) {
      return String(value == null ? '' : value).normalize('NFKC')
        .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim()
    }
    function printPromptIssue(subject, value, word) {
      const normalized = normalizePrintPromptValue(value)
      if (!normalized) return 'missing'
      if (Array.from(normalized).length > 160) return 'length'
      if (/[\u0000-\u001f\u007f]/.test(normalized)) return 'invalid'
      if (subject === 'zh') {
        if (/\p{Script=Han}/u.test(normalized)) return 'pinyinHan'
        return ''
      }
      if (/[A-Za-z]/.test(normalized)) return 'meaningLatin'
      if (word) {
        const escaped = String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        if (new RegExp(`(^|[^A-Za-z])${escaped}(?=$|[^A-Za-z])`, 'i').test(normalized)) return 'meaningWord'
      }
      return ''
    }
    function printPromptIssueText(code, t) {
      const key = {
        missing: 'print.promptMissing', length: 'print.promptTooLong', invalid: 'print.promptInvalid',
        pinyinHan: 'print.pinyinHan', meaningLatin: 'print.meaningLatin', meaningWord: 'print.meaningWord',
      }[code]
      return key ? t(key) : ''
    }
    function printTasksForDate(state, dateStr) {
      const tasks = []
      for (const subject of SUBJECTS) {
        const day = state.subjects[subject] && state.subjects[subject].days[dateStr]
        if (!day || !Array.isArray(day.tasks)) continue
        const byId = new Map((state.subjects[subject].items || []).map((item) => [item.id, item]))
        for (const task of day.tasks) {
          const item = byId.get(task.id)
          if (item) tasks.push({ subject, item, text: item.text })
        }
      }
      return tasks
    }
    function printPromptValue(task) {
      if (task.subject === 'en') return task.item.printMeaning || ''
      return task.item.printPinyin || task.item.printPinyinAuto || ''
    }
    function escapeHtmlText(value) {
      const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
      return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => entities[ch])
    }
    function buildPrintDocument(t, state, dateStr, promptOverrides, mode) {
      const isOriginal = mode === 'original'
      const tasks = printTasksForDate(state, dateStr)
      const counts = { en: 0, zh: 0 }
      for (const task of tasks) counts[task.subject] += 1
      const child = (state.children || []).find((entry) => entry.id === state.activeChildId)
      const childName = child && child.name ? child.name : t('print.childMissing')
      const isEnglish = t('action.print') !== '打印'
      const lang = isEnglish ? 'en' : 'zh-CN'
      const dateText = fullDateLabel(dateStr, t)
      const isToday = dateStr === state.today
      const kicker = isToday
        ? t(isOriginal ? 'print.originalKickerToday' : 'print.kickerToday')
        : t(isOriginal ? 'print.originalKickerPlan' : 'print.kickerPlan')
      const docTitle = t(isOriginal ? 'print.originalDocTitle' : 'print.docTitle', { date: dateText })
      const itemsMarkup = tasks.map((task, index) => {
        const isEn = task.subject === 'en'
        const tag = isEn ? t('print.enTag') : t('print.zhTag')
        const promptKey = `${task.subject}:${task.item.id}`
        const raw = promptOverrides && promptOverrides.has(promptKey)
          ? promptOverrides.get(promptKey)
          : (isEn ? task.item.printMeaning : (task.item.printPinyin || task.item.printPinyinAuto))
        const prompt = raw
          ? `<span class="sheet-prompt ${isEn ? 'is-meaning' : 'is-pinyin'}">${escapeHtmlText(raw)}</span>`
          : `<span class="sheet-prompt sheet-missing">${escapeHtmlText(t('print.promptMissingMark'))}</span>`
        const num = String(index + 1).padStart(2, '0')
        const tagMarkup = `<span class="sheet-tag ${isEn ? 'is-en' : 'is-zh'}">${escapeHtmlText(tag)}</span>`
        if (isOriginal) {
          // Originals always pair both forms: English with its Chinese
          // meaning, and Chinese characters with their pinyin.
          const subLabel = isEn ? t('print.originalMeaningLabel') : t('print.originalPinyinLabel')
          return `<div class="sheet-item"><span class="sheet-num">${num}</span><div class="sheet-answer"><div class="sheet-answer-head">${tagMarkup}<span class="sheet-prompt is-original${isEn ? '' : ' is-hanzi'}">${escapeHtmlText(task.text)}</span></div><div class="sheet-original-sub"><span class="sheet-original-label">${escapeHtmlText(subLabel)}</span>${prompt}</div></div></div>`
        }
        return `<div class="sheet-item"><span class="sheet-num">${num}</span><div class="sheet-answer"><div class="sheet-answer-head">${tagMarkup}${prompt}</div><span class="sheet-line" aria-hidden="true"></span></div></div>`
      }).join('')
      const sheetClass = isOriginal ? 'sheet sheet-original' : 'sheet'
      const mark = isOriginal ? t('print.originalMark') : t('print.mark')
      const eyebrow = isOriginal ? t('print.originalEyebrow') : t('print.eyebrow')
      const heading = isOriginal ? t('print.originalHeading') : t('print.heading')
      const tip = isOriginal ? t('print.originalTip') : t('print.tip')
      return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtmlText(docTitle)}</title>
<style>
@page { size: A4 portrait; margin: 8mm 9mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; background: #fff; color: #26353b; font-family: "FangSong", "仿宋", "STFangsong", "FangSong_GB2312", serif; font-size: 14pt; font-weight: 400; line-height: 1.45; }
.sheet { width: 100%; max-width: 190mm; margin: 0 auto; padding: 3mm 0 0; }
.sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 5mm; padding-bottom: 2.6mm; border-bottom: .55mm solid #b14831; }
.sheet-brand { display: flex; align-items: center; gap: 3mm; min-width: 0; }
.sheet-mark { display: flex; align-items: center; justify-content: center; flex: none; width: 14mm; height: 14mm; border-radius: 3.8mm; background: linear-gradient(145deg, #345b63, #1d3d45); color: #fffaf1; font-family: "FangSong", "仿宋", "STFangsong", "FangSong_GB2312", serif; font-size: 28pt; font-weight: 400; line-height: 1; }
.sheet-eyebrow { margin: 0 0 .6mm; color: #b14831; font-size: 11pt; font-weight: 400; letter-spacing: .1em; }
.sheet-head h1 { margin: 0; font-family: "FangSong", "仿宋", "STFangsong", "FangSong_GB2312", serif; font-size: 30pt; font-weight: 400; letter-spacing: .06em; line-height: 1.1; }
.sheet-meta { flex: none; text-align: right; padding-top: .4mm; }
.sheet-date { color: #26353b; font-size: 17pt; font-weight: 400; line-height: 1.2; white-space: nowrap; }
.sheet-kicker { display: inline-block; margin-top: 1mm; padding: .45mm 2.4mm; border-radius: 999px; background: #f7e9e2; color: #a6432d; font-size: 10.5pt; font-weight: 400; letter-spacing: .04em; }
.sheet-bar { display: flex; align-items: center; justify-content: space-between; gap: 3mm; padding: 2.6mm 0 1.6mm; flex-wrap: wrap; }
.sheet-student { display: flex; align-items: baseline; gap: 2.6mm; min-width: 0; }
.sheet-label { color: #6e7d82; font-size: 12pt; }
.sheet-student strong { min-width: 30mm; padding: 0 1.4mm .4mm; border-bottom: .35mm solid #8a989d; font-size: 17pt; font-weight: 400; overflow-wrap: anywhere; }
.sheet-counts { display: flex; flex-wrap: wrap; gap: 1.8mm; color: #39535b; font-size: 12pt; font-weight: 400; }
.sheet-counts span { padding: .4mm 2.2mm; border: .25mm solid #cbd3d2; border-radius: 999px; background: #f7f9f7; white-space: nowrap; }
.sheet-tip { margin: 0 0 2.6mm; padding: 1.7mm 3mm; border-left: .9mm solid #2f6483; border-radius: 0 2mm 2mm 0; background: #f3f7f8; color: #3d5660; font-size: 13pt; line-height: 1.4; }
.sheet-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 4.2mm; row-gap: .6mm; align-items: stretch; }
.sheet-item { display: flex; align-items: flex-start; gap: 1.2mm; min-width: 0; min-height: 17.8mm; padding: 1.15mm 0 1.35mm; border-bottom: .25mm solid #d9dfdc; break-inside: avoid; page-break-inside: avoid; }
.sheet-num { flex: none; width: 6.1mm; padding-top: .55mm; color: #95a3a6; font-size: 10.5pt; font-weight: 400; font-variant-numeric: tabular-nums; text-align: right; }
.sheet-answer { flex: 1 1 auto; min-width: 0; }
.sheet-answer-head { display: flex; align-items: flex-start; gap: 1.2mm; min-width: 0; }
.sheet-prompt { flex: 1 1 auto; min-width: 0; color: #1f2e34; font-size: 16pt; font-weight: 400; line-height: 1.32; letter-spacing: .025em; overflow-wrap: anywhere; }
.sheet-prompt.is-meaning { font-size: 15pt; font-weight: 400; letter-spacing: .01em; }
.sheet-missing { color: #a6432d; font-size: 12.5pt; font-weight: 400; }
.sheet-line { display: block; height: 6.5mm; margin-top: .8mm; border-bottom: .3mm solid #9aa9aa; }
.sheet-tag { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: 7.1mm; height: 5.2mm; margin-top: .65mm; padding: 0 1.2mm; border-radius: 1.6mm; font-size: 9.8pt; font-weight: 400; line-height: 1; }
.sheet-tag.is-en { background: #e9f1f6; color: #285b78; }
.sheet-tag.is-zh { background: #f7e9e2; color: #a54a34; }
.sheet-foot { display: flex; justify-content: space-between; gap: 4mm; margin-top: 3mm; padding-top: 1.5mm; border-top: .3mm solid #cfd7d4; color: #77868a; font-size: 11pt; line-height: 1.3; break-inside: avoid; }
.sheet-original .sheet-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 5mm; row-gap: .4mm; }
.sheet-original .sheet-item { gap: 1.2mm; min-height: 0; padding: .9mm 0; }
.sheet-original .sheet-num { width: 6.3mm; padding-top: .95mm; font-size: 11pt; }
.sheet-original .sheet-answer-head { gap: 1.2mm; }
.sheet-original .sheet-prompt { font-size: 16pt; line-height: 1.3; }
.sheet-original .sheet-prompt.is-hanzi { letter-spacing: .08em; }
.sheet-original .sheet-tag { margin-top: .95mm; }
.sheet-original-sub { display: flex; align-items: flex-start; gap: 1.2mm; margin-top: .45mm; }
.sheet-original-label { flex: none; min-width: 17.5mm; padding-top: .15mm; color: #6e7d82; font-size: 12pt; font-weight: 400; line-height: 1.3; white-space: nowrap; }
.sheet-original-sub .sheet-prompt { flex: 0 1 auto; font-size: 16pt; line-height: 1.3; }
.sheet-original-sub .sheet-prompt.is-meaning { color: #334e58; font-size: 16pt; letter-spacing: .01em; }
.sheet-original-sub .sheet-prompt.is-pinyin { color: #39535b; letter-spacing: .035em; }
.sheet-original-sub .sheet-prompt.sheet-missing { font-size: 12.5pt; letter-spacing: 0; }
html[lang="en"] .sheet-head { flex-wrap: wrap; gap: .2mm 6mm; }
html[lang="en"] .sheet-meta { display: flex; align-items: center; gap: 2.2mm; margin-left: auto; padding-top: 0; }
html[lang="en"] .sheet-kicker { margin-top: 0; white-space: nowrap; }
@media screen {
  body { background: #efebe1; padding: 14px 16px; }
  .sheet { max-width: 200mm; padding: 6mm 6mm 5mm; border-radius: 3mm; background: #fff; box-shadow: 0 8px 22px rgba(47, 54, 48, .14); }
}
@media print {
  body { padding: 0; background: #fff; }
  .sheet { max-width: none; padding: 0; }
  .sheet-item { break-inside: avoid; page-break-inside: avoid; }
}
</style>
</head>
<body>
<main class="${sheetClass}">
  <header class="sheet-head">
    <div class="sheet-brand">
      <div class="sheet-mark" aria-hidden="true">${escapeHtmlText(mark)}</div>
      <div>
        <p class="sheet-eyebrow">${escapeHtmlText(eyebrow)}</p>
        <h1>${escapeHtmlText(heading)}</h1>
      </div>
    </div>
    <div class="sheet-meta">
      <div class="sheet-date">${escapeHtmlText(dateText)}</div>
      <span class="sheet-kicker">${escapeHtmlText(kicker)}</span>
    </div>
  </header>
  <div class="sheet-bar">
    <div class="sheet-student"><span class="sheet-label">${escapeHtmlText(t('print.child'))}</span><strong>${escapeHtmlText(childName)}</strong></div>
    <div class="sheet-counts">
      <span>${escapeHtmlText(t('print.total', { n: tasks.length }))}</span>
      <span>${escapeHtmlText(t('print.enCount', { n: counts.en }))}</span>
      <span>${escapeHtmlText(t('print.zhCount', { n: counts.zh }))}</span>
    </div>
  </div>
  <p class="sheet-tip">${escapeHtmlText(tip)}</p>
  <div class="sheet-grid">${itemsMarkup}</div>
  <footer class="sheet-foot"><span>${escapeHtmlText(t('print.footer'))}</span><span>${escapeHtmlText(childName)} · ${escapeHtmlText(dateText)}</span></footer>
</main>
</body>
</html>`
    }
    async function openBrowserPrintPreview(html, childId) {
      // The DSH desktop shell runs on Electron, whose native print dialog
      // cannot show a page preview. The host writes the self-contained sheet
      // to a local temp file and opens it in the default browser instead.
      const data = await apiFetch('/print/preview', {
        method: 'POST', childId, body: JSON.stringify({ html }),
      })
      if (!data || !data.ok) throw new Error('打印预览没有打开，请重试。')
      return data
    }
    function monthHeading(value, t) {
      const [y, m] = value.split('-').map(Number)
      return t('calendar.heading', { year: y, month: t(`month.${m}`) })
    }
    function timeLabel(iso, timeZone) {
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: timeZone || 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(new Date(iso))
      } catch { return '' }
    }
    function dateOfIso(iso, timeZone) {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: timeZone || 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        }).formatToParts(new Date(iso))
        const pick = (type) => parts.find((p) => p.type === type)?.value
        return `${pick('year')}-${pick('month')}-${pick('day')}`
      } catch { return String(iso || '').slice(0, 10) }
    }
    function isTodayNewEntry(item, today, timeZone) {
      if (!item || !Array.isArray(item.events) || item.events.length !== 1) return false
      const event = item.events[0]
      if (!event || event.result !== 'wrong') return false
      return dateOfIso(item.createdAt, timeZone) === today
        && (event.date || dateOfIso(event.at, timeZone)) === today
    }
    function normalizeForCompare(subject, text) {
      const normalized = String(text || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim()
      return subject === 'en' ? normalized.toLowerCase() : normalized.replace(/\s+/g, '').toLowerCase()
    }
    function dedupeEntries(subject, list) {
      const seen = new Set()
      const out = []
      for (const raw of list) {
        const text = String(raw || '').normalize('NFKC').replace(/\s+/g, ' ').trim()
        if (!text) continue
        const key = normalizeForCompare(subject, text)
        if (!key || seen.has(key)) continue
        seen.add(key)
        out.push(text)
      }
      return out
    }
    function parseTypedEntries(subject, raw) {
      const source = String(raw || '')
      if (!source.trim()) return []
      if (subject === 'en') {
        const tokens = []
        for (const part of source.normalize('NFKC').split(/[|\r\n]+/)) {
          const checked = validWordText('en', part)
          if (checked.ok) tokens.push(checked.text)
        }
        return dedupeEntries(subject, tokens)
      }
      const tokens = source
        .split(/[\s,，、;；。.!！?？:：]+/u)
        .map((part) => part.replace(/^[^\p{Script=Han}A-Za-z]+|[^\p{Script=Han}A-Za-z]+$/gu, '').trim())
        .filter((part) => /\p{Script=Han}/u.test(part))
      return dedupeEntries(subject, tokens)
    }
    function errorText(error, t) {
      return (error && error.message) ? error.message : t('common.unknownError')
    }
    async function apiFetch(pathname, options) {
      const opts = options || {}
      const init = {
        method: opts.method || 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: Object.assign({}, opts.headers || {}),
      }
      if (opts.childId) init.headers['x-dictation-child'] = opts.childId
      if (opts.body !== undefined) {
        init.body = opts.body
        if (!init.headers['content-type']) init.headers['content-type'] = 'application/json'
      }
      let response
      try {
        response = await fetch(API + pathname, init)
      } catch {
        throw new Error('无法连接本机听写数据，请确认 DeepSeek Harness 仍在运行。')
      }
      let data = null
      const text = await response.text()
      if (text) { try { data = JSON.parse(text) } catch { data = null } }
      if (!response.ok) {
        const message = data && typeof data.error === 'string' ? data.error : `HTTP ${response.status}`
        throw new Error(message)
      }
      return data
    }
    function mimeOfFile(file) {
      const given = String(file.type || '').toLowerCase().split(';')[0].trim()
      if (IMAGE_TYPES.has(given)) return given
      const ext = String(file.name || '').split('.').pop().toLowerCase()
      return MIME_BY_EXT[ext] || given
    }
    function readFileBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const result = String(reader.result || '')
          const comma = result.indexOf(',')
          if (comma < 0) reject(new Error('empty'))
          else resolve(result.slice(comma + 1))
        }
        reader.onerror = () => reject(new Error('read'))
        reader.readAsDataURL(file)
      })
    }
    function downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      anchor.style.display = 'none'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }

    // ---------- Inline icons ----------

    const ICONS = {
      calendar: [
        ['rect', { x: 3, y: 4, width: 18, height: 18, rx: 3 }],
        ['path', { d: 'M16 2v4M8 2v4M3 10h18' }],
      ],
      chevronLeft: [['path', { d: 'M15 18l-6-6 6-6' }]],
      chevronRight: [['path', { d: 'M9 18l6-6-6-6' }]],
      chevronDown: [['path', { d: 'M6 9l6 6 6-6' }]],
      chevronUp: [['path', { d: 'M18 15l-6-6-6 6' }]],
      plus: [['path', { d: 'M12 5v14M5 12h14' }]],
      sliders: [
        ['path', { d: 'M4 6h16M4 12h16M4 18h16' }],
        ['circle', { cx: 8, cy: 6, r: 2, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 16, cy: 12, r: 2, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 10, cy: 18, r: 2, fill: 'currentColor', stroke: 'none' }],
      ],
      camera: [
        ['path', { d: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z' }],
        ['circle', { cx: 12, cy: 13, r: 4 }],
      ],
      image: [
        ['rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }],
        ['circle', { cx: 8.5, cy: 9.5, r: 1.5 }],
        ['path', { d: 'M21 15l-5-5L5 20' }],
      ],
      upload: [['path', { d: 'M12 16V4M7 9l5-5 5 5M4 20h16' }]],
      download: [['path', { d: 'M12 4v12M7 11l5 5 5-5M4 20h16' }]],
      search: [
        ['circle', { cx: 11, cy: 11, r: 7 }],
        ['path', { d: 'M20 20l-4-4' }],
      ],
      x: [['path', { d: 'M18 6L6 18M6 6l12 12' }]],
      check: [['path', { d: 'M20 6L9 17l-5-5' }]],
      flame: [['path', { d: 'M12 3c2.5 3 5 5.2 5 9a5 5 0 0 1-10 0c0-1.5.5-2.8 1.5-4 .3 1.5 1.3 2.3 2.5 2.5-.5-2.8-.3-5.2 1-8Z' }]],
      clock: [
        ['circle', { cx: 12, cy: 12, r: 9 }],
        ['path', { d: 'M12 7v5l3 2' }],
      ],
      book: [
        ['path', { d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20' }],
        ['path', { d: 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z' }],
      ],
      alert: [
        ['path', { d: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z' }],
        ['path', { d: 'M12 9v4M12 17h.01' }],
      ],
      info: [
        ['circle', { cx: 12, cy: 12, r: 9 }],
        ['path', { d: 'M12 11v5M12 8h.01' }],
      ],
      lock: [
        ['rect', { x: 4, y: 11, width: 16, height: 10, rx: 3 }],
        ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' }],
      ],
      rotate: [
        ['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }],
        ['path', { d: 'M3 3v5h5' }],
      ],
      pen: [
        ['path', { d: 'M12 20h9' }],
        ['path', { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z' }],
      ],
      trash: [
        ['path', { d: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5' }],
      ],
      database: [
        ['ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }],
        ['path', { d: 'M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6' }],
      ],
      arrowUpRight: [['path', { d: 'M7 17 17 7M7 7h10v10' }]],
      users: [
        ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }],
        ['circle', { cx: 9, cy: 7, r: 4 }],
        ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' }],
      ],
      flask: [
        ['path', { d: 'M10 3v6l-5 8.5A2 2 0 0 0 6.7 21h10.6a2 2 0 0 0 1.7-3.5L14 9V3' }],
        ['path', { d: 'M8.5 3h7M7.5 15h9' }],
      ],
      printer: [
        ['path', { d: 'M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' }],
        ['rect', { x: 6, y: 14, width: 12, height: 7, rx: 1 }],
      ],
    }

    function Icon(props) {
      const { name, size = 18, strokeWidth = 1.8, className } = props
      const shapes = ICONS[name] || []
      return h('svg', {
        className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true', focusable: 'false',
      }, shapes.map((shape, index) => h(shape[0], Object.assign({ key: index }, shape[1]))))
    }

    function NotebookMark(props) {
      const size = props && props.size ? props.size : 38
      return h('svg', { width: size, height: size, viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true', className: 'dr-brand-mark' },
        h('rect', { x: 7, y: 6, width: 50, height: 52, rx: 14, fill: 'url(#dr-mark-cover)' }),
        h('path', { d: 'M20 17.5c0-2.2 1.8-4 4-4h25.5c1.9 0 3.5 1.6 3.5 3.5v32c0 1.9-1.6 3.5-3.5 3.5H24c-2.2 0-4-1.8-4-4v-31Z', fill: 'var(--dr-surface)' }),
        h('path', { d: 'M20 42h33v7c0 1.9-1.6 3.5-3.5 3.5H24c-2.2 0-4-1.8-4-3.5v-7Z', fill: 'currentColor', opacity: 0.16 }),
        h('path', { d: 'M26 27.5h20M26 34.5h13', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', opacity: 0.55 }),
        h('circle', { cx: 44, cy: 44.5, r: 7.5, fill: 'var(--dr-success)' }),
        h('path', { d: 'm40.5 44.8 2.4 2.5 4.6-5', stroke: 'var(--dr-on-brand)', strokeWidth: 2.3, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M15 19v26', stroke: 'var(--dr-on-brand)', strokeWidth: 2.6, strokeLinecap: 'round', opacity: 0.55 }),
        h('defs', null, h('linearGradient', { id: 'dr-mark-cover', x1: 8, y1: 6, x2: 56, y2: 60, gradientUnits: 'userSpaceOnUse' },
          h('stop', { stopColor: 'var(--dr-brand)' }), h('stop', { offset: 1, stopColor: 'var(--dr-brand)' })))
      )
    }

    function Spinner(props) {
      return h('span', { className: `dr-spinner${props && props.small ? ' is-small' : ''}`, 'aria-hidden': 'true' })
    }

    function Modal(props) {
      const { className = '', layerClassName = '', titleId, onClose, children } = props
      const dialogRef = useRef(null)
      const restoreRef = useRef(null)
      const closeRef = useRef(onClose)
      closeRef.current = onClose
      useEffect(() => {
        restoreRef.current = document.activeElement
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        const focusTimer = window.setTimeout(() => {
          const root = dialogRef.current
          if (!root) return
          if (root.contains(document.activeElement)) return
          const target = root.querySelector('[data-autofocus]')
            || root.querySelector('input:not([disabled]), textarea:not([disabled]), button:not([disabled])')
            || root
          try { target.focus() } catch { /* focus is best effort */ }
        }, 40)
        function onKeyDown(event) {
          if (event.key === 'Escape') {
            event.preventDefault()
            closeRef.current && closeRef.current()
            return
          }
          if (event.key !== 'Tab') return
          const root = dialogRef.current
          if (!root) return
          const nodes = Array.from(root.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
          )).filter((node) => node.getClientRects().length > 0)
          if (!nodes.length) return
          const first = nodes[0]
          const last = nodes[nodes.length - 1]
          if (event.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.clearTimeout(focusTimer)
          document.removeEventListener('keydown', onKeyDown, true)
          document.body.style.overflow = previousOverflow
          const previous = restoreRef.current
          if (previous && typeof previous.focus === 'function') {
            try { previous.focus() } catch { /* element may be gone */ }
          }
        }
      }, [])
      return h('div', {
        className: `dr-modal-layer${layerClassName ? ` ${layerClassName}` : ''}`,
        onMouseDown: (event) => { if (event.target === event.currentTarget) closeRef.current && closeRef.current() },
      }, h('div', {
        ref: dialogRef, className: `dr-modal ${className}`.trim(), role: 'dialog', 'aria-modal': 'true',
        'aria-labelledby': titleId, tabIndex: -1,
      }, children))
    }

    function SubjectBadge(props) {
      const { subject, t, small } = props
      return h('span', {
        className: `dr-subject-badge is-${subject}${small ? ' is-small' : ''}`,
        title: t(`subject.${subject}`), 'aria-label': t(`subject.${subject}`),
      }, subject === 'en' ? 'EN' : '汉')
    }

    function Pill(props) {
      const { tone = 'neutral', icon, children, title } = props
      return h('span', { className: `dr-pill is-${tone}`, title }, icon ? h(Icon, { name: icon, size: 12, strokeWidth: 2 }) : null, children)
    }

    function EmptyState(props) {
      const { icon, title, text, children } = props
      return h('div', { className: 'dr-empty' },
        h('span', { className: 'dr-empty-icon' }, h(Icon, { name: icon || 'book', size: 26 })),
        h('p', { className: 'dr-empty-title' }, title),
        text ? h('p', { className: 'dr-empty-text' }, text) : null,
        children || null
      )
    }

    function dayStats(state, dateStr) {
      let wrong = 0, tasks = 0, pending = 0, done = 0, missed = 0, correct = 0, wrongAgain = 0
      for (const subject of SUBJECTS) {
        const day = state.subjects[subject].days && state.subjects[subject].days[dateStr]
        if (!day) continue
        wrong += day.wrong.length
        for (const task of day.tasks) {
          tasks += 1
          if (task.status === 'pending' || task.status === 'projected') pending += 1
          else if (task.status === 'missed') missed += 1
          else {
            done += 1
            if (task.status === 'correct') correct += 1
            else if (task.status === 'wrong') wrongAgain += 1
          }
        }
      }
      return { wrong, tasks, pending, done, missed, correct, wrongAgain }
    }

    function shiftDateMonth(value, delta) {
      const [y, m, d] = value.split('-').map(Number)
      const lastDay = new Date(Date.UTC(y, m + delta, 0)).getUTCDate()
      return ymd(new Date(Date.UTC(y, m - 1 + delta, Math.min(d, lastDay))))
    }

    // ---------- Calendar ----------

    function CalendarMonth(props) {
      const { viewMonth, selectedDate, today, state, onSelect, onPrevMonth, onNextMonth, onGoToday, t } = props
      const cellRefs = useRef(new Map())
      const [y, m] = viewMonth.split('-').map(Number)
      const first = parseYmd(`${viewMonth}-01`)
      const leading = (first.getUTCDay() + 6) % 7
      const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate()
      const cellCount = leading + totalDays > 35 ? 42 : 35
      const cells = []
      for (let i = 0; i < cellCount; i += 1) {
        const dayNum = i - leading + 1
        cells.push(dayNum >= 1 && dayNum <= totalDays ? `${viewMonth}-${String(dayNum).padStart(2, '0')}` : null)
      }
      const tabbable = selectedDate && monthOf(selectedDate) === viewMonth
        ? selectedDate
        : (monthOf(today) === viewMonth ? today : `${viewMonth}-01`)

      function focusCell(dateStr) {
        window.requestAnimationFrame(() => {
          const node = cellRefs.current.get(dateStr)
          if (node) node.focus()
        })
      }
      function onCellKeyDown(event, current) {
        let next = null
        if (event.key === 'ArrowLeft') next = addDaysStr(current, -1)
        else if (event.key === 'ArrowRight') next = addDaysStr(current, 1)
        else if (event.key === 'ArrowUp') next = addDaysStr(current, -7)
        else if (event.key === 'ArrowDown') next = addDaysStr(current, 7)
        else if (event.key === 'Home') next = addDaysStr(current, -((parseYmd(current).getUTCDay() + 6) % 7))
        else if (event.key === 'End') next = addDaysStr(current, 6 - ((parseYmd(current).getUTCDay() + 6) % 7))
        else if (event.key === 'PageUp') next = shiftDateMonth(current, -1)
        else if (event.key === 'PageDown') next = shiftDateMonth(current, 1)
        if (!next) return
        event.preventDefault()
        onSelect(next)
        focusCell(next)
      }

      return h('section', { className: 'dr-card dr-calendar', 'aria-label': t('calendar.heading', { year: y, month: t(`month.${m}`) }) },
        h('div', { className: 'dr-cal-head' },
          h('div', { className: 'dr-cal-heading' },
            h('p', { className: 'dr-eyebrow' }, h(Icon, { name: 'calendar', size: 15 }), h('span', null, t('calendar.eyebrow'))),
            h('h2', null, monthHeading(viewMonth, t))
          ),
          h('div', { className: 'dr-cal-nav' },
            h('button', { type: 'button', className: 'dr-icon-button', onClick: onPrevMonth, 'aria-label': t('action.prevMonth'), title: t('action.prevMonth') }, h(Icon, { name: 'chevronLeft' })),
            h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: onGoToday }, t('action.today')),
            h('button', { type: 'button', className: 'dr-icon-button', onClick: onNextMonth, 'aria-label': t('action.nextMonth'), title: t('action.nextMonth') }, h(Icon, { name: 'chevronRight' }))
          )
        ),
        h('div', { className: 'dr-weekdays', 'aria-hidden': 'true' },
          WEEK_ORDER.map((weekday) => h('span', { key: weekday, className: `dr-weekday${weekday === 0 || weekday === 6 ? ' is-weekend' : ''}` }, t(`weekdayShort.${weekday}`)))
        ),
        h('div', { className: 'dr-cal-grid' },
          cells.map((dateStr, index) => {
            if (!dateStr) return h('div', { key: `blank-${index}`, className: 'dr-day-blank', 'aria-hidden': 'true' })
            const stats = dayStats(state, dateStr)
            const selected = dateStr === selectedDate
            const isToday = dateStr === today
            const dow = parseYmd(dateStr).getUTCDay()
            let taskChip = null
            let taskAria = ''
            if (stats.tasks > 0) {
              if (stats.pending > 0) {
                taskChip = h('span', { className: 'dr-day-chip is-tasks' }, h('span', { className: 'dr-chip-dot' }), t('calendar.badgeTasks', { n: stats.pending }))
                taskAria = t('calendar.ariaTasks', { n: stats.tasks })
              } else if (stats.missed > 0) {
                taskChip = h('span', { className: 'dr-day-chip is-missed' }, h('span', { className: 'dr-chip-dot' }), t('calendar.badgeMissed', { n: stats.missed }))
                taskAria = t('calendar.ariaMissed', { n: stats.missed })
              } else if (stats.done > 0) {
                taskChip = h('span', { className: 'dr-day-chip is-done' }, h(Icon, { name: 'check', size: 12, strokeWidth: 2.4 }), t('calendar.badgeDone', { n: stats.done }))
                taskAria = t('calendar.ariaDone', { n: stats.done })
              }
            }
            const ariaParts = [fullDateLabel(dateStr, t)]
            if (isToday) ariaParts.push(t('common.today'))
            if (stats.wrong > 0) ariaParts.push(t('calendar.ariaWrong', { n: stats.wrong }))
            if (taskAria) ariaParts.push(taskAria)
            return h('button', {
              key: dateStr, type: 'button', ref: (node) => { if (node) cellRefs.current.set(dateStr, node); else cellRefs.current.delete(dateStr) },
              className: `dr-day-cell${selected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${dow === 0 || dow === 6 ? ' is-weekend' : ''}${stats.wrong > 0 ? ' has-wrong' : ''}${stats.tasks > 0 ? ' has-tasks' : ''}`,
              'aria-label': ariaParts.join('，'), 'aria-pressed': selected ? 'true' : 'false', 'aria-current': isToday ? 'date' : undefined,
              tabIndex: dateStr === tabbable ? 0 : -1, onClick: () => onSelect(dateStr), onKeyDown: (event) => onCellKeyDown(event, dateStr),
            },
              h('span', { className: 'dr-day-number' }, parseYmd(dateStr).getUTCDate()),
              isToday ? h('span', { className: 'dr-today-dot', 'aria-hidden': 'true' }) : null,
              h('span', { className: 'dr-day-chips' },
                stats.wrong > 0 ? h('span', { className: 'dr-day-chip is-wrong' }, h('span', { className: 'dr-chip-dot' }), t('calendar.badgeWrong', { n: stats.wrong })) : null,
                taskChip
              )
            )
          })
        ),
        h('div', { className: 'dr-cal-foot' },
          h('div', { className: 'dr-legend' },
            h('span', { className: 'dr-legend-item' }, h('span', { className: 'dr-legend-swatch is-wrong' }), t('calendar.legendWrong')),
            h('span', { className: 'dr-legend-item' }, h('span', { className: 'dr-legend-swatch is-tasks' }), t('calendar.legendTasks')),
            h('span', { className: 'dr-legend-item' }, h('span', { className: 'dr-legend-swatch is-done' }), t('calendar.legendDone')),
            h('span', { className: 'dr-legend-item' }, h('span', { className: 'dr-legend-swatch is-missed' }), t('calendar.legendMissed'))
          ),
          h('p', { className: 'dr-cal-tip' }, h(Icon, { name: 'info', size: 14 }), h('span', null, t('calendar.tip')))
        )
      )
    }

    // ---------- Selected day: mistakes + dictation tasks ----------

    function DayPanel(props) {
      const {
        selectedDate, today, state, t, busyTask, busyDelete, onReview, onBackfill, onDelete, onAdd, onSelect, onViewPhoto, onPrint, onPrintOriginal,
      } = props
      const isToday = selectedDate === today
      const isYesterday = selectedDate === (state.yesterday || addDaysStr(today, -1))
      const itemsById = useMemo(() => {
        const map = new Map()
        for (const subject of SUBJECTS) {
          for (const item of state.subjects[subject].items) map.set(`${subject}:${item.id}`, item)
        }
        return map
      }, [state])
      const uploadsById = useMemo(() => new Map(state.uploads.map((upload) => [upload.id, upload])), [state.uploads])

      const wrong = []
      const tasks = []
      for (const subject of SUBJECTS) {
        const day = state.subjects[subject].days[selectedDate]
        if (!day) continue
        for (const event of day.wrong) {
          const item = itemsById.get(`${subject}:${event.id}`)
          if (item) wrong.push({ subject, event, item })
        }
        for (const task of day.tasks) {
          const item = itemsById.get(`${subject}:${task.id}`)
          if (item) tasks.push({ subject, task, item })
        }
      }
      wrong.sort((a, b) => String(a.event.at).localeCompare(String(b.event.at)))
      tasks.sort((a, b) => (a.subject === b.subject ? 0 : (a.subject === 'en' ? -1 : 1)))

      const stats = dayStats(state, selectedDate)
      const allDoneToday = isToday && tasks.length > 0 && stats.pending === 0
      const missedCount = tasks.filter((entry) => entry.task.status === 'missed').length
      const backfillableCount = tasks.filter((entry) => entry.task.status === 'missed' && entry.task.canBackfill === true).length
      const isRestDay = parseYmd(selectedDate).getUTCDay() === 0
      const wrongTitle = isToday ? t('day.wrongTitleToday') : t('day.wrongTitle')
      const tasksTitle = isToday ? t('day.tasksTitleToday') : t('day.tasksTitle')

      function sourceLabel(via) {
        if (via === 'backfill') return t('source.backfill')
        if (via === 'photo') return t('source.ocr')
        if (via === 'review-wrong') return t('source.reviewWrong')
        return t('source.manual')
      }

      function renderTask(entry, index) {
        const { subject, task, item } = entry
        const busyKey = `${subject}:${task.id}`
        const busyResult = busyTask && busyTask.subject === subject && busyTask.id === task.id ? busyTask.result : null
        const isPending = task.status === 'pending'
        const isProjected = task.status === 'projected'
        const isMissed = task.status === 'missed'
        const showActions = isToday && isPending
        const showBackfill = isYesterday && isMissed && task.canBackfill === true
        const showNext = (isToday || isYesterday) && (task.status === 'correct' || task.status === 'wrong')
        const overdue = task.dueKind === 'overdue' && (isPending || isProjected)
        return h('li', { key: `${subject}:${task.id}`, className: `dr-task-row is-${task.status}${showBackfill ? ' is-backfillable' : ''}` },
          h('div', { className: 'dr-task-top' },
            h('span', { className: `dr-task-index is-${task.status}`, 'aria-hidden': 'true' },
              task.status === 'correct' ? h(Icon, { name: 'check', size: 14, strokeWidth: 2.5 })
                : task.status === 'wrong' ? h(Icon, { name: 'x', size: 14, strokeWidth: 2.5 })
                  : h('span', null, index + 1)
            ),
            h('div', { className: 'dr-task-main' },
              h('div', { className: 'dr-task-wordline' },
                h('span', { className: 'dr-task-word' }, item.text),
                h(SubjectBadge, { subject, t, small: true })
              ),
              h('div', { className: 'dr-task-meta' },
                overdue ? h(Pill, { tone: 'overdue', icon: 'rotate' }, t('day.overdueChip')) : null,
                isPending ? h('span', null, t('day.reviewNo', { n: Math.min(8, Math.max(1, (item.step || 0) + 1)) })) : null,
                isProjected ? h(Pill, { tone: 'neutral', icon: 'calendar' }, t('day.statusProjected')) : null,
                isMissed ? h(Pill, { tone: 'missed', icon: 'clock' }, t('day.statusMissed')) : null,
                isYesterday && isMissed && !task.canBackfill ? h(Pill, { tone: 'neutral', icon: 'clock' }, t('day.backfillClosed')) : null,
                task.status === 'correct' ? h(Pill, { tone: 'success', icon: 'check' }, t('day.statusCorrect')) : null,
                task.status === 'wrong' ? h(Pill, { tone: 'danger', icon: 'x' }, t('day.statusWrong')) : null,
                showNext && task.status === 'correct' && item.status === 'mastered'
                  ? h('span', { className: 'dr-task-next is-success' }, t('day.correctMastered'))
                  : null,
                showNext && item.nextPlannedDate
                  ? h('span', { className: `dr-task-next${task.status === 'correct' ? ' is-success' : ' is-danger'}` },
                      t('day.nextLabel', { date: mdLabel(item.nextPlannedDate, t) }))
                  : null
              )
            )
          ),
          showActions ? h('div', { className: 'dr-task-actions' },
            h('button', {
              type: 'button', className: 'dr-result-button is-correct', disabled: !!busyTask || !!busyDelete,
              'aria-label': t('day.taskAriaCorrect', { word: item.text }),
              onClick: () => onReview(subject, task.id, 'correct'),
            }, busyResult === 'correct' ? h(Spinner, { small: true }) : h(Icon, { name: 'check', size: 15, strokeWidth: 2.3 }),
              h('span', null, busyResult === 'correct' ? t('day.saving') : t('day.actionCorrect'))),
            h('button', {
              type: 'button', className: 'dr-result-button is-wrong', disabled: !!busyTask || !!busyDelete,
              'aria-label': t('day.taskAriaWrong', { word: item.text }),
              onClick: () => onReview(subject, task.id, 'wrong'),
            }, busyResult === 'wrong' ? h(Spinner, { small: true }) : h(Icon, { name: 'x', size: 15, strokeWidth: 2.3 }),
              h('span', null, busyResult === 'wrong' ? t('day.saving') : t('day.actionWrong')))
          ) : showBackfill ? h('div', { className: 'dr-task-actions dr-backfill-actions' },
            h('button', {
              type: 'button', className: 'dr-result-button is-correct', disabled: !!busyTask || !!busyDelete,
              'aria-label': t('day.backfillAriaCorrect', { word: item.text }),
              onClick: () => onBackfill(subject, task.id, 'correct'),
            }, busyResult === 'correct' ? h(Spinner, { small: true }) : h(Icon, { name: 'check', size: 15, strokeWidth: 2.3 }),
              h('span', null, busyResult === 'correct' ? t('day.saving') : t('day.backfillCorrect'))),
            h('button', {
              type: 'button', className: 'dr-result-button is-wrong', disabled: !!busyTask || !!busyDelete,
              'aria-label': t('day.backfillAriaWrong', { word: item.text }),
              onClick: () => onBackfill(subject, task.id, 'wrong'),
            }, busyResult === 'wrong' ? h(Spinner, { small: true }) : h(Icon, { name: 'x', size: 15, strokeWidth: 2.3 }),
              h('span', null, busyResult === 'wrong' ? t('day.saving') : t('day.backfillWrong')))
          ) : null
        )
      }

      return h(React.Fragment, null,
        h('section', { className: 'dr-card dr-day dr-wrong-card', 'aria-label': `${wrongTitle} · ${fullDateLabel(selectedDate, t)}` },
        h('div', { className: 'dr-day-head' },
          h('div', { className: 'dr-day-date-nav' },
            h('button', {
              type: 'button', className: 'dr-icon-button dr-icon-button-sm', onClick: () => onSelect(addDaysStr(selectedDate, -1)),
              'aria-label': t('action.prevDay'), title: t('action.prevDay'),
            }, h(Icon, { name: 'chevronLeft', size: 17 })),
            h('div', { className: 'dr-day-heading' },
              h('h2', { id: 'dr-day-heading' }, fullDateLabel(selectedDate, t)),
              isToday ? h('span', { className: 'dr-today-tag' }, t('common.today')) : null
            ),
            h('button', {
              type: 'button', className: 'dr-icon-button dr-icon-button-sm', onClick: () => onSelect(addDaysStr(selectedDate, 1)),
              'aria-label': t('action.nextDay'), title: t('action.nextDay'),
            }, h(Icon, { name: 'chevronRight', size: 17 })),
            !isToday ? h('button', { type: 'button', className: 'dr-link-button', onClick: () => onSelect(today) }, t('action.today')) : null
          ),
          isToday ? h('button', { type: 'button', className: 'dr-button dr-button-primary dr-button-sm dr-day-add', onClick: onAdd },
            h(Icon, { name: 'plus', size: 16, strokeWidth: 2.2 }), h('span', null, t('action.add'))) : null
        ),
        h('div', { className: 'dr-day-body' },
          h('section', { className: 'dr-day-section dr-wrong-section', 'aria-label': wrongTitle },
            h('div', { className: 'dr-section-head' },
              h('div', { className: 'dr-section-title' },
                h('span', { className: 'dr-section-icon is-wrong' }, h(Icon, { name: 'pen', size: 16 })),
                h('h3', null, wrongTitle)
              ),
              wrong.length > 0 ? h('span', { className: 'dr-count-pill is-wrong' }, wrong.length) : null
            ),
            wrong.length ? h('ul', { className: 'dr-wrong-list' },
              wrong.map(({ subject, event, item }) => {
                const upload = event.uploadId ? uploadsById.get(event.uploadId) : null
                const canDelete = isToday && isTodayNewEntry(item, today, state.timezone)
                const deleting = canDelete && busyDelete && busyDelete.subject === subject && busyDelete.id === item.id
                return h('li', { key: event.eventId || `${subject}:${event.id}:${event.at}`, className: 'dr-wrong-row' },
                  h(SubjectBadge, { subject, t, small: true }),
                  h('div', { className: 'dr-wrong-main' },
                    h('div', { className: 'dr-wrong-wordline' },
                      h('span', { className: 'dr-wrong-word' }, item.text),
                      item.tags && item.tags.highFrequency ? h('span', { className: 'dr-inline-high' }, h(Icon, { name: 'flame', size: 12 }), `×${item.totalWrong}`) : null
                    ),
                    h('div', { className: 'dr-wrong-meta' },
                      h('span', { className: 'dr-wrong-time' }, h(Icon, { name: 'clock', size: 12 }), timeLabel(event.at, state.timezone)),
                      h('span', { className: 'dr-meta-sep', 'aria-hidden': 'true' }, '·'),
                      h('span', null, sourceLabel(event.via)),
                      upload ? h('button', {
                        type: 'button', className: 'dr-photo-link', onClick: () => onViewPhoto(upload),
                      }, h(Icon, { name: 'image', size: 12 }), h('span', null, t('vocab.eventPhoto'))) : null
                    )
                  ),
                  canDelete ? h('button', {
                    type: 'button', className: 'dr-icon-button dr-icon-button-sm dr-wrong-delete',
                    disabled: !!busyTask || !!busyDelete,
                    'aria-label': t('day.deleteAria', { word: item.text }),
                    title: t('day.deleteToday'),
                    onClick: () => onDelete(subject, item),
                  }, deleting ? h(Spinner, { small: true }) : h(Icon, { name: 'trash', size: 14 })) : null
                )
              })
            ) : h(EmptyState, {
              icon: 'book',
              title: isToday ? t('day.emptyWrongToday') : t('day.emptyWrong'),
              text: t('day.emptyWrongSub'),
            }, isToday ? h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: onAdd },
              h(Icon, { name: 'plus', size: 15 }), h('span', null, t('day.addToday'))) : null)
          )
        )
      ),
      h('section', { className: 'dr-card dr-day dr-dictation-card', 'aria-label': `${tasksTitle} · ${fullDateLabel(selectedDate, t)}` },
        h('div', { className: 'dr-dictation-head' },
          h('div', { className: 'dr-dictation-heading' },
            h('span', { className: 'dr-section-icon is-tasks' }, h(Icon, { name: 'book', size: 16 })),
            h('div', { className: 'dr-dictation-copy' },
              h('h3', null, tasksTitle),
              h('p', { className: 'dr-dictation-date' },
                h('span', null, fullDateLabel(selectedDate, t)),
                isToday ? h('span', { className: 'dr-today-tag' }, t('common.today')) : null
              )
            )
          ),
          tasks.length ? h('div', { className: 'dr-task-head-right dr-dictation-tools' },
            isToday ? h('span', { className: 'dr-progress-label' }, t('day.progress', { done: stats.done, total: tasks.length })) : null,
            h('span', { className: 'dr-count-pill is-tasks' }, tasks.length),
            h('button', {
              type: 'button', className: 'dr-button dr-button-ghost dr-button-sm dr-print-button',
              onClick: onPrint, title: t('day.print'),
            }, h(Icon, { name: 'printer', size: 15 }), h('span', null, t('day.print'))),
            h('button', {
              type: 'button', className: 'dr-button dr-button-ghost dr-button-sm dr-print-button dr-print-original-button',
              onClick: onPrintOriginal, title: t('day.printOriginal'),
            }, h(Icon, { name: 'printer', size: 15 }), h('span', null, t('day.printOriginal')))
          ) : null
        ),
        h('div', { className: 'dr-day-body dr-dictation-body' },
          allDoneToday ? h('div', { className: `dr-complete-banner${stats.wrongAgain > 0 ? ' has-wrong' : ''}`, role: 'status' },
            h('span', { className: 'dr-complete-icon' }, h(Icon, { name: stats.wrongAgain > 0 ? 'alert' : 'check', size: 18, strokeWidth: 2.2 })),
            h('p', null, stats.wrongAgain > 0 ? t('day.completedWithMistakes') : t('day.allCorrect'))
          ) : null,
          isYesterday && missedCount > 0 ? h('div', { className: `dr-backfill-banner${backfillableCount === 0 ? ' is-closed' : ''}`, role: 'note' },
            h(Icon, { name: 'info', size: 16 }),
            h('div', { className: 'dr-backfill-copy' },
              h('strong', null, t('day.backfillTitle')),
              h('p', null, backfillableCount > 0 ? t('day.backfillBanner') : t('day.backfillClosedBanner'))
            )
          ) : null,
          tasks.length ? h('ul', { className: 'dr-task-list' }, tasks.map(renderTask))
            : h(EmptyState, {
                icon: 'clock',
                title: isRestDay ? (isToday ? t('day.emptySundayToday') : t('day.emptySunday')) : (isToday ? t('day.emptyTasksToday') : t('day.emptyTasks')),
                text: isToday ? (isRestDay ? t('day.emptySundaySub') : t('day.emptyTasksSub')) : null,
              }),
          tasks.length ? h('p', { className: 'dr-day-note' },
            h(Icon, { name: 'info', size: 13 }),
            h('span', null, selectedDate > today ? t('day.futureNote') : (selectedDate < today ? t('day.pastNote') : t('day.emptyTasksSub')))
          ) : null
        )
      )
      )
    }

    // ---------- Word notebook ----------

    function VocabBook(props) {
      const { state, today, t, onViewPhoto, onAdd } = props
      const [tab, setTab] = useState('all')
      const [query, setQuery] = useState('')
      const [sort, setSort] = useState('recent')
      const [visibleCount, setVisibleCount] = useState(40)
      const [expanded, setExpanded] = useState(() => new Set())
      const uploadsById = useMemo(() => new Map(state.uploads.map((upload) => [upload.id, upload])), [state.uploads])

      const allItems = useMemo(() => {
        const list = []
        for (const subject of SUBJECTS) {
          for (const item of state.subjects[subject].items) list.push({ subject, item })
        }
        return list
      }, [state])

      const counts = useMemo(() => {
        const result = { all: allItems.length, recent: 0, high: 0, learning: 0, mastered: 0 }
        for (const { item } of allItems) {
          if (item.tags && item.tags.recent) result.recent += 1
          if (item.tags && item.tags.highFrequency) result.high += 1
          if (item.status === 'mastered') result.mastered += 1
          else result.learning += 1
        }
        return result
      }, [allItems])

      const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        const list = allItems.filter(({ item }) => {
          if (tab === 'recent' && !(item.tags && item.tags.recent)) return false
          if (tab === 'high' && !(item.tags && item.tags.highFrequency)) return false
          if (tab === 'learning' && item.status === 'mastered') return false
          if (tab === 'mastered' && item.status !== 'mastered') return false
          if (q && !String(item.text).toLowerCase().includes(q) && !String(item.text).normalize('NFKC').toLowerCase().includes(q)) return false
          return true
        })
        const timeOf = (item) => (item.lastWrongAt ? Date.parse(item.lastWrongAt) : 0)
        list.sort((a, b) => {
          const x = a.item, y = b.item
          if (sort === 'freq') {
            return (y.totalWrong - x.totalWrong) || (timeOf(y) - timeOf(x)) || String(x.text).localeCompare(String(y.text), 'zh-CN')
          }
          if (sort === 'next') {
            const nx = x.status === 'mastered' ? '9999-12-31' : (x.nextPlannedDate || '9999-12-30')
            const ny = y.status === 'mastered' ? '9999-12-31' : (y.nextPlannedDate || '9999-12-30')
            return nx.localeCompare(ny) || (timeOf(y) - timeOf(x)) || String(x.text).localeCompare(String(y.text), 'zh-CN')
          }
          if (sort === 'alpha') return String(x.text).localeCompare(String(y.text), 'zh-CN')
          return (timeOf(y) - timeOf(x)) || (y.totalWrong - x.totalWrong) || String(x.text).localeCompare(String(y.text), 'zh-CN')
        })
        return list
      }, [allItems, tab, query, sort])

      useEffect(() => { setVisibleCount(40) }, [tab, query, sort])

      const tabs = [
        { id: 'all', label: t('vocab.all'), count: counts.all },
        { id: 'recent', label: t('vocab.recent'), count: counts.recent },
        { id: 'high', label: t('vocab.high'), count: counts.high },
        { id: 'learning', label: t('vocab.learning'), count: counts.learning },
        { id: 'mastered', label: t('vocab.mastered'), count: counts.mastered },
      ]
      function toggleExpanded(key) {
        setExpanded((previous) => {
          const next = new Set(previous)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }
      function resetFilters() {
        setTab('all')
        setQuery('')
        setSort('recent')
      }
      function nextLabelFor(item) {
        if (item.status === 'mastered') return t('vocab.mastered')
        if (!item.nextPlannedDate) return t('vocab.pendingSchedule')
        if (item.nextPlannedDate === today) return t('vocab.dueToday')
        return t('vocab.nextDue', { date: mdLabel(item.nextPlannedDate, t) })
      }
      function eventLabel(event) {
        if (event.via === 'backfill') {
          return event.result === 'correct' ? t('vocab.eventCorrectBackfill') : t('vocab.eventWrongBackfill')
        }
        if (event.result === 'correct') return t('vocab.eventCorrect')
        if (event.via === 'review-wrong') return t('vocab.eventWrongReview')
        if (event.via === 'photo') return t('vocab.eventWrongPhoto')
        return t('vocab.eventWrongEntry')
      }

      const shown = filtered.slice(0, visibleCount)
      const remaining = Math.max(0, filtered.length - shown.length)
      const hasActiveFilter = tab !== 'all' || query.trim() !== '' || sort !== 'recent'

      return h('section', { className: 'dr-card dr-vocab', 'aria-label': t('vocab.title') },
        h('div', { className: 'dr-vocab-head' },
          h('div', null,
            h('p', { className: 'dr-eyebrow' }, h(Icon, { name: 'book', size: 15 }), h('span', null, t('app.eyebrow'))),
            h('div', { className: 'dr-vocab-title-line' },
              h('h2', null, t('vocab.title')),
              h('span', { className: 'dr-vocab-count' }, t('vocab.count', { n: allItems.length }))
            )
          ),
          h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm dr-vocab-add', onClick: onAdd },
            h(Icon, { name: 'plus', size: 15, strokeWidth: 2.2 }), h('span', null, t('action.add')))
        ),
        h('p', { className: 'dr-vocab-rule' }, t('vocab.ruleHint', { days: state.settings.recentDays, threshold: state.settings.highFrequencyThreshold })),
        h('div', { className: 'dr-vocab-controls' },
          h('div', { className: 'dr-tabs', role: 'group', 'aria-label': t('vocab.title') },
            tabs.map((entry) => h('button', {
              key: entry.id, type: 'button', className: `dr-tab${tab === entry.id ? ' is-active' : ''}`,
              'aria-pressed': tab === entry.id ? 'true' : 'false', onClick: () => setTab(entry.id),
            }, h('span', null, entry.label), h('span', { className: 'dr-tab-count' }, entry.count)))
          ),
          h('div', { className: 'dr-vocab-tools' },
            h('label', { className: 'dr-search' },
              h(Icon, { name: 'search', size: 16 }),
              h('input', {
                type: 'search', value: query, onChange: (event) => setQuery(event.target.value),
                placeholder: t('vocab.searchPlaceholder'), 'aria-label': t('vocab.searchPlaceholder'),
                autoComplete: 'off', spellCheck: false,
              }),
              query ? h('button', { type: 'button', className: 'dr-search-clear', onClick: () => setQuery(''), 'aria-label': t('vocab.clearSearch'), title: t('vocab.clearSearch') },
                h(Icon, { name: 'x', size: 14 })) : null
            ),
            h('label', { className: 'dr-sort' },
              h('select', { value: sort, onChange: (event) => setSort(event.target.value), 'aria-label': t('vocab.sortAria') },
                h('option', { value: 'recent' }, t('vocab.sortRecent')),
                h('option', { value: 'freq' }, t('vocab.sortFreq')),
                h('option', { value: 'next' }, t('vocab.sortNext')),
                h('option', { value: 'alpha' }, t('vocab.sortAlpha'))
              ),
              h(Icon, { name: 'chevronDown', size: 14 })
            )
          )
        ),
        h('div', { className: 'dr-vocab-body' },
          allItems.length === 0 ? h(EmptyState, {
            icon: 'book', title: t('vocab.emptyTitle'), text: t('vocab.emptySub'),
          }, h('button', { type: 'button', className: 'dr-button dr-button-primary dr-button-sm', onClick: onAdd },
            h(Icon, { name: 'plus', size: 15 }), h('span', null, t('action.add'))))
            : filtered.length === 0 ? h(EmptyState, {
                icon: 'search', title: t('vocab.emptyFiltered'), text: null,
              }, hasActiveFilter ? h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: resetFilters }, t('vocab.resetFilters')) : null)
              : h(React.Fragment, null,
                h('ul', { className: 'dr-vocab-list' },
                  shown.map(({ subject, item }) => {
                    const key = `${subject}:${item.id}`
                    const isOpen = expanded.has(key)
                    const step = Math.max(0, Math.min(8, item.step || 0))
                    const isMastered = item.status === 'mastered'
                    const dueToday = !isMastered && item.nextPlannedDate === today
                    const events = [...item.events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
                    return h('li', { key, className: `dr-vocab-item${isOpen ? ' is-open' : ''}${isMastered ? ' is-mastered' : ''}` },
                      h('button', {
                        type: 'button', className: 'dr-vocab-row', 'aria-expanded': isOpen ? 'true' : 'false',
                        'aria-controls': `dr-history-${key}`, 'aria-label': isOpen ? t('vocab.hideHistory', { word: item.text }) : t('vocab.showHistory', { word: item.text }),
                        onClick: () => toggleExpanded(key),
                      },
                        h(SubjectBadge, { subject, t }),
                        h('span', { className: 'dr-vocab-info' },
                          h('span', { className: 'dr-vocab-wordline' },
                            h('span', { className: 'dr-vocab-word' }, item.text),
                            item.tags && item.tags.recent ? h('span', { className: 'dr-mark is-recent' }, h(Icon, { name: 'clock', size: 12, strokeWidth: 2 }), t('vocab.tagRecent')) : null,
                            item.tags && item.tags.highFrequency ? h('span', { className: 'dr-mark is-high' }, h(Icon, { name: 'flame', size: 12, strokeWidth: 2 }), t('vocab.tagHigh', { n: item.totalWrong })) : null,
                            isMastered ? h('span', { className: 'dr-mark is-mastered' }, h(Icon, { name: 'check', size: 12, strokeWidth: 2.4 }), t('vocab.mastered')) : null
                          ),
                          h('span', { className: 'dr-vocab-meta' },
                            h('span', { className: 'dr-vocab-wrong-count' }, h(Icon, { name: 'x', size: 11, strokeWidth: 2.3 }), t('vocab.wrongTimes', { n: item.totalWrong })),
                            h('span', null, t('vocab.correctTimes', { n: item.totalCorrect })),
                            h('span', null, t('vocab.lastWrong', {
                              date: item.lastWrongAt ? mdLabel(dateOfIso(item.lastWrongAt, state.timezone), t) : '—',
                            }))
                          )
                        ),
                        h('span', { className: 'dr-vocab-side' },
                          h('span', { className: `dr-vocab-next${dueToday ? ' is-due' : ''}${isMastered ? ' is-mastered' : ''}` },
                            h(Icon, { name: isMastered ? 'check' : (dueToday ? 'clock' : 'calendar'), size: 13 }), nextLabelFor(item)
                          ),
                          h('span', { className: 'dr-vocab-progress', title: t('vocab.progressTitle', { n: step }) },
                            h('span', { className: 'dr-progress-track', 'aria-hidden': 'true' },
                              h('span', { className: 'dr-progress-fill', style: { width: `${(step / 8) * 100}%` } })
                            ),
                            h('span', { className: 'dr-progress-text' }, t('vocab.progressLabel', { n: step }))
                          ),
                          h('span', { className: 'dr-vocab-chevron', 'aria-hidden': 'true' }, h(Icon, { name: isOpen ? 'chevronUp' : 'chevronDown', size: 16 }))
                        )
                      ),
                      isOpen ? h('div', { id: `dr-history-${key}`, className: 'dr-vocab-history' },
                        h('div', { className: 'dr-history-head' },
                          h('div', { className: 'dr-history-title' },
                            h('span', null, t('vocab.historyTitle')),
                            h('span', { className: 'dr-history-count' }, t('vocab.historyCount', { n: events.length }))
                          ),
                          h('p', null, isMastered ? t('vocab.masteredNote') : t('vocab.learningNote'))
                        ),
                        events.length ? h('ol', { className: 'dr-history-list' },
                          events.map((event) => {
                            const upload = event.result === 'wrong' && event.uploadId ? uploadsById.get(event.uploadId) : null
                            const dateStr = event.date || dateOfIso(event.at, state.timezone)
                            return h('li', { key: event.id || `${event.at}:${event.result}`, className: `dr-history-event is-${event.result}` },
                              h('span', { className: 'dr-history-dot', 'aria-hidden': 'true' }, h(Icon, { name: event.result === 'correct' ? 'check' : 'x', size: 12, strokeWidth: 2.3 })),
                              h('div', { className: 'dr-history-event-main' },
                                h('span', { className: 'dr-history-event-label' }, eventLabel(event)),
                                h('span', { className: 'dr-history-event-time' }, fullDateLabel(dateStr, t), ' · ', timeLabel(event.at, state.timezone)),
                                upload ? h('button', { type: 'button', className: 'dr-photo-link', onClick: () => onViewPhoto(upload) },
                                  h(Icon, { name: 'image', size: 12 }), h('span', null, t('vocab.eventPhoto'))) : null
                              )
                            )
                          })
                        ) : null
                      ) : null
                    )
                  })
                ),
                remaining > 0 ? h('div', { className: 'dr-show-more-wrap' },
                  h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: () => setVisibleCount((count) => count + 60) },
                    t('vocab.showMore', { n: remaining }))
                ) : null
              )
        )
      )
    }

    // ---------- Entry dialog: type words or recognize a photo ----------

    function validWordText(subject, raw) {
      const text = String(raw || '').normalize('NFKC').replace(/\s+/g, ' ').trim()
      if (!text) return { ok: false }
      if ([...text].length > 80) return { ok: false }
      if (/[\u0000-\u001F\u007F]/.test(text)) return { ok: false }
      if (subject === 'en' && !/[A-Za-z]/.test(text)) return { ok: false }
      if (subject === 'zh' && !/\p{Script=Han}/u.test(text)) return { ok: false }
      return { ok: true, text }
    }
    function formatBytes(n) {
      if (!Number.isFinite(n)) return ''
      if (n < 1024) return `${n} B`
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
      return `${(n / (1024 * 1024)).toFixed(1)} MB`
    }

    function EntryDialog(props) {
      const { onClose, onSaved, t, state } = props
      const childId = state && state.activeChildId
      const [subject, setSubject] = useState('zh')
      const [mode, setMode] = useState('manual')
      const [manualText, setManualText] = useState('')
      const [file, setFile] = useState(null)
      const [fileMime, setFileMime] = useState('')
      const [previewUrl, setPreviewUrl] = useState('')
      const [upload, setUpload] = useState(null)
      const [rows, setRows] = useState([])
      const [ocrDone, setOcrDone] = useState(false)
      const [ocrAttempted, setOcrAttempted] = useState(false)
      const [engine, setEngine] = useState(null)
      const [warnings, setWarnings] = useState([])
      const [busy, setBusy] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [dragOver, setDragOver] = useState(false)
      const inputRef = useRef(null)
      const uploadRef = useRef(null)
      const savedRef = useRef(false)
      const rowSeq = useRef(0)
      const nextRow = (text, checked) => ({ key: `dr-row-${++rowSeq.current}`, text: text || '', checked: checked !== false })

      const parsedManual = useMemo(() => parseTypedEntries(subject, manualText), [subject, manualText])
      const selectedRows = useMemo(() => rows.filter((row) => row.checked && row.text.trim() !== ''), [rows])

      useEffect(() => {
        if (!previewUrl) return undefined
        return () => { try { URL.revokeObjectURL(previewUrl) } catch { /* ignore */ } }
      }, [previewUrl])

      useEffect(() => () => {
        const current = uploadRef.current
        if (current && !savedRef.current) {
          uploadRef.current = null
          fetch(`${API}/uploads/${encodeURIComponent(current.id)}`, {
            method: 'DELETE', credentials: 'same-origin', keepalive: true,
            headers: childId ? { 'x-dictation-child': childId } : {},
          }).catch(() => {})
        }
      }, [])

      const busyRef = useRef(busy)
      busyRef.current = busy

      function discardUpload() {
        const current = uploadRef.current
        uploadRef.current = null
        if (current && !savedRef.current) {
          fetch(`${API}/uploads/${encodeURIComponent(current.id)}`, {
            method: 'DELETE', credentials: 'same-origin',
            headers: childId ? { 'x-dictation-child': childId } : {},
          }).catch(() => {})
        }
      }
      function handleClose() {
        if (busyRef.current) return
        discardUpload()
        onClose()
      }
      function clearPhotoState() {
        discardUpload()
        setFile(null)
        setFileMime('')
        setPreviewUrl('')
        setUpload(null)
        setRows([])
        setOcrDone(false)
        setOcrAttempted(false)
        setEngine(null)
        setWarnings([])
        setError('')
        setNotice('')
        setDragOver(false)
      }
      function changeSubject(next) {
        if (next === subject || busy) return
        clearPhotoState()
        setManualText('')
        setSubject(next)
      }
      function chooseFile() {
        if (busy) return
        if (inputRef.current) inputRef.current.click()
      }
      function acceptFile(picked) {
        if (!picked) return
        const mime = mimeOfFile(picked)
        if (!IMAGE_TYPES.has(mime)) { setError(t('entry.unsupportedImage')); return }
        if (picked.size > MAX_IMAGE_BYTES) { setError(t('entry.tooLarge')); return }
        discardUpload()
        setUpload(null)
        setRows([])
        setOcrDone(false)
        setOcrAttempted(false)
        setEngine(null)
        setWarnings([])
        setError('')
        setNotice('')
        setFileMime(mime)
        setFile(picked)
        setPreviewUrl(URL.createObjectURL(picked))
      }
      function onFileInputChange(event) {
        const picked = event.target.files && event.target.files[0]
        event.target.value = ''
        if (picked) acceptFile(picked)
      }
      function onDrop(event) {
        event.preventDefault()
        setDragOver(false)
        if (busy) return
        const picked = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
        if (picked) acceptFile(picked)
      }
      function removePhoto() {
        if (busy) return
        clearPhotoState()
      }

      async function requestOcr(meta) {
        setBusy('recognizing')
        setOcrAttempted(true)
        try {
          const data = await apiFetch(`/uploads/${encodeURIComponent(meta.id)}/ocr`, { method: 'POST', body: '{}', childId })
          setEngine(data.engine || 'none')
          setWarnings(Array.isArray(data.warnings) ? data.warnings : [])
          const candidates = Array.isArray(data.candidates) ? data.candidates : []
          setRows(dedupeEntries(subject, candidates).map((text) => nextRow(text, true)))
          setOcrDone(true)
        } catch (err) {
          setOcrDone(false)
          setError(errorText(err, t))
        } finally {
          setBusy(null)
        }
      }
      async function recognize() {
        if (busy) return
        setError('')
        setNotice('')
        if (uploadRef.current) {
          await requestOcr(uploadRef.current)
          return
        }
        if (!file) return
        const mime = fileMime || mimeOfFile(file)
        try {
          setBusy('uploading')
          setOcrAttempted(true)
          const base64 = await readFileBase64(file)
          const data = await apiFetch('/uploads', {
            method: 'POST',
            body: JSON.stringify({ subject, filename: file.name, mime, dataBase64: base64 }),
            childId,
          })
          const meta = data.upload
          if (!meta || !meta.id) throw new Error(t('entry.uploadFailed'))
          uploadRef.current = meta
          setUpload(meta)
          await requestOcr(meta)
        } catch (err) {
          setEngine(null)
          setOcrDone(false)
          setError(err && err.name === 'Error' && err.message === 'read' ? t('entry.readFailed') : errorText(err, t))
          setBusy(null)
        }
      }
      function updateRow(key, patch) {
        setRows((list) => list.map((row) => (row.key === key ? Object.assign({}, row, patch) : row)))
        if (error) setError('')
      }
      function removeRow(key) {
        setRows((list) => list.filter((row) => row.key !== key))
      }
      function addRow() {
        setRows((list) => [...list, nextRow('', true)])
        setNotice('')
      }

      async function submit() {
        if (busy) return
        setNotice('')
        let payload
        if (mode === 'manual') {
          if (!parsedManual.length) { setError(t('entry.emptyInput')); return }
          if (parsedManual.length > MAX_ENTRIES) { setError(t('entry.tooMany')); return }
          payload = { subject, entries: parsedManual }
        } else {
          if (!uploadRef.current) return
          if (!selectedRows.length) { setError(t('entry.photoErrorEmpty')); return }
          const invalid = selectedRows.filter((row) => !validWordText(subject, row.text).ok).length
          if (invalid) { setError(t('entry.invalidRows', { n: invalid })); return }
          const entries = dedupeEntries(subject, selectedRows.map((row) => validWordText(subject, row.text).text))
          if (!entries.length) { setError(t('entry.photoErrorEmpty')); return }
          if (entries.length > MAX_ENTRIES) { setError(t('entry.tooMany')); return }
          payload = { subject, entries, uploadId: uploadRef.current.id }
        }
        setError('')
        setBusy('saving')
        try {
          const data = await apiFetch('/entries', { method: 'POST', body: JSON.stringify(payload), childId })
          const result = data.result || {}
          const recorded = (result.added ? result.added.length : 0) + (result.merged ? result.merged.length : 0)
          const duplicates = result.duplicates ? result.duplicates.length : 0
          if (recorded === 0) {
            setBusy(null)
            setNotice(t('entry.alreadyAdded'))
            return
          }
          if (mode === 'manual' && uploadRef.current) {
            discardUpload()
            setUpload(null)
          }
          savedRef.current = true
          onSaved({ recorded, duplicates }, data.state)
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }

      const manualHint = subject === 'en' ? t('entry.manualHintEn') : t('entry.manualHintZh')
      const placeholder = subject === 'en' ? t('entry.placeholderEn') : t('entry.placeholderZh')
      const rowPlaceholder = subject === 'en' ? t('entry.rowPlaceholderEn') : t('entry.rowPlaceholderZh')
      const canSubmitManual = parsedManual.length > 0 && parsedManual.length <= MAX_ENTRIES
      const canSubmitPhoto = !!upload && selectedRows.length > 0
      const canSubmit = busy ? false : (mode === 'manual' ? canSubmitManual : canSubmitPhoto)
      const recognizeButtonVisible = !upload || !ocrDone || rows.length === 0
      const busyRecognizing = busy === 'uploading' || busy === 'recognizing'

      return h(Modal, { className: 'dr-entry-modal', titleId: 'dr-entry-title', onClose: handleClose },
        h('div', { className: 'dr-modal-head' },
          h('div', { className: 'dr-modal-heading' },
            h('span', { className: 'dr-modal-head-icon is-brand' }, h(Icon, { name: mode === 'manual' ? 'pen' : 'camera', size: 20 })),
            h('div', null,
              h('h2', { id: 'dr-entry-title' }, t('entry.title')),
              h('p', null, t('entry.subtitle'))
            )
          ),
          h('button', { type: 'button', className: 'dr-icon-button', onClick: handleClose, disabled: !!busy, 'aria-label': t('action.close'), title: t('action.close') }, h(Icon, { name: 'x', size: 18 }))
        ),
        h('div', { className: 'dr-modal-body' },
          h('div', { className: 'dr-entry-subject-row' },
            h('span', { className: 'dr-field-label' }, t('entry.subjectLabel')),
            h('div', { className: 'dr-segmented', role: 'group', 'aria-label': t('entry.subjectLabel') },
              SUBJECTS.map((id) => h('button', {
                key: id, type: 'button', className: `dr-segment${subject === id ? ' is-active' : ''}${id === 'en' ? ' is-en' : ' is-zh'}`,
                'aria-pressed': subject === id ? 'true' : 'false', onClick: () => changeSubject(id), disabled: !!busy,
              }, h(Icon, { name: subject === id ? 'check' : (id === 'en' ? 'book' : 'pen'), size: 14 }), h('span', null, t(`subject.${id}`))))
            )
          ),
          h('div', { className: 'dr-entry-mode-tabs', role: 'group', 'aria-label': t('entry.title') },
            h('button', { type: 'button', className: `dr-mode-tab${mode === 'manual' ? ' is-active' : ''}`, 'aria-pressed': mode === 'manual' ? 'true' : 'false', onClick: () => { if (!busy) { setMode('manual'); setError(''); setNotice('') } } },
              h(Icon, { name: 'pen', size: 16 }), h('span', null, t('entry.tabManual'))),
            h('button', { type: 'button', className: `dr-mode-tab${mode === 'photo' ? ' is-active' : ''}`, 'aria-pressed': mode === 'photo' ? 'true' : 'false', onClick: () => { if (!busy) { setMode('photo'); setError(''); setNotice('') } } },
              h(Icon, { name: 'camera', size: 16 }), h('span', null, t('entry.tabPhoto')))
          ),
          error ? h('div', { className: 'dr-form-message is-error', role: 'alert' }, h(Icon, { name: 'alert', size: 16 }), h('span', null, error)) : null,
          notice ? h('div', { className: 'dr-form-message is-notice', role: 'status' }, h(Icon, { name: 'info', size: 16 }), h('span', null, notice)) : null,
          mode === 'manual' ? h('div', { className: 'dr-entry-panel' },
            h('label', { className: 'dr-field-label', htmlFor: 'dr-manual-input' }, t('entry.manualLabel')),
            h('textarea', {
              id: 'dr-manual-input', className: 'dr-textarea', value: manualText, onChange: (event) => { setManualText(event.target.value); if (error) setError(''); if (notice) setNotice('') },
              placeholder, rows: 6, 'aria-label': t('entry.inputLabelAria'), 'data-autofocus': 'true', spellCheck: false,
            }),
            h('p', { className: 'dr-field-hint' }, manualHint),
            manualText.trim() ? h('div', { className: 'dr-manual-preview' },
              h('div', { className: 'dr-preview-head' },
                h('span', { className: 'dr-preview-count' }, t('entry.willAdd', { n: parsedManual.length })),
                parsedManual.length > MAX_ENTRIES ? h('span', { className: 'dr-limit-warning' }, t('entry.tooMany')) : null
              ),
              parsedManual.length ? h('div', { className: 'dr-preview-chips' },
                parsedManual.slice(0, 14).map((word, index) => h('span', { key: `${word}:${index}`, className: 'dr-preview-chip' }, word)),
                parsedManual.length > 14 ? h('span', { className: 'dr-preview-more' }, t('entry.morePreview', { n: parsedManual.length - 14 })) : null
              ) : h('p', { className: 'dr-field-hint' }, t('entry.emptyInput'))
            ) : null
          ) : h('div', { className: 'dr-entry-panel' },
            h('input', {
              ref: inputRef, type: 'file', className: 'dr-visually-hidden', tabIndex: -1,
              accept: 'image/png,image/jpeg,image/webp,image/bmp,image/gif,image/tiff',
              onChange: onFileInputChange, 'aria-label': t('entry.fileAria'),
            }),
            !file ? h('button', {
              type: 'button', className: `dr-dropzone${dragOver ? ' is-dragover' : ''}`, onClick: chooseFile,
              onDragEnter: (event) => { event.preventDefault(); if (!busy) setDragOver(true) },
              onDragOver: (event) => { event.preventDefault(); if (!busy) setDragOver(true) },
              onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragOver(false) },
              onDrop,
            },
              h('span', { className: 'dr-dropzone-icon' }, h(Icon, { name: 'image', size: 28 })),
              h('span', { className: 'dr-dropzone-title' }, t('entry.photoDropTitle')),
              h('span', { className: 'dr-dropzone-sub' }, t('entry.photoDropSub')),
              h('span', { className: 'dr-button dr-button-primary dr-button-sm dr-dropzone-button' }, h(Icon, { name: 'upload', size: 15 }), h('span', null, t('entry.choosePhoto')))
            ) : h('div', {
              className: `dr-photo-stage${dragOver ? ' is-dragover' : ''}`,
              onDragEnter: (event) => { event.preventDefault(); if (!busy) setDragOver(true) },
              onDragOver: (event) => { event.preventDefault(); if (!busy) setDragOver(true) },
              onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragOver(false) },
              onDrop,
            },
              h('div', { className: 'dr-photo-frame' },
                previewUrl ? h('img', { src: previewUrl, alt: t('entry.photoAlt') }) : h('span', { className: 'dr-photo-placeholder' }, h(Icon, { name: 'image', size: 30 }))
              ),
              h('div', { className: 'dr-photo-info' },
                h('div', { className: 'dr-photo-file' },
                  h('span', { className: 'dr-photo-file-icon' }, h(Icon, { name: 'image', size: 17 })),
                  h('div', { className: 'dr-photo-file-text' },
                    h('span', { className: 'dr-photo-file-name', title: file.name }, file.name),
                    h('span', { className: 'dr-photo-file-meta' }, `${formatBytes(file.size)} · ${subject === 'en' ? t('subject.en') : t('subject.zh')}`)
                  )
                ),
                h('div', { className: 'dr-photo-actions' },
                  recognizeButtonVisible ? h('button', {
                    type: 'button', className: 'dr-button dr-button-primary dr-button-sm', onClick: recognize, disabled: !!busy,
                  }, busyRecognizing ? h(Spinner, { small: true }) : h(Icon, { name: ocrAttempted ? 'rotate' : 'upload', size: 15 }),
                    h('span', null, busy === 'uploading' ? t('entry.uploading') : busy === 'recognizing' ? t('entry.recognizing') : (ocrAttempted ? t('entry.recognizeAgain') : t('entry.recognize'))))
                    : null,
                  h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: chooseFile, disabled: !!busy },
                    t('entry.replacePhoto')),
                  h('button', { type: 'button', className: 'dr-button dr-button-quiet dr-button-sm', onClick: removePhoto, disabled: !!busy },
                    h(Icon, { name: 'trash', size: 14 }), h('span', null, t('entry.removePhoto')))
                )
              )
            ),
            busyRecognizing ? h('div', { className: 'dr-ocr-thinking', role: 'status' }, h(Spinner, null), h('span', null, busy === 'uploading' ? t('entry.uploading') : t('entry.recognizing'))) : null,
            upload && ocrDone ? h('div', { className: 'dr-ocr-result' },
              h('div', { className: 'dr-ocr-result-head' },
                h('div', { className: 'dr-ocr-result-title' },
                  h('span', { className: 'dr-ocr-spark' }, h(Icon, { name: 'book', size: 16 })),
                  h('div', null,
                    h('h3', null, t('entry.ocrResultsTitle')),
                    h('p', null, engine === 'online' ? t('entry.engineOnline') : (engine === 'none' ? t('entry.engineNone') : t('entry.engineLocal')))
                  )
                ),
                engine ? h('span', { className: `dr-engine-badge is-${engine}` }, engine === 'online' ? t('entry.engineOnline') : (engine === 'none' ? '—' : t('entry.engineLocal'))) : null
              ),
              warnings.length ? h('ul', { className: 'dr-ocr-warnings' }, warnings.map((warning, index) => h('li', { key: index }, h(Icon, { name: 'info', size: 13 }), h('span', null, warning)))) : null,
              h('p', { className: 'dr-ocr-hint' }, t('entry.ocrResultsHint')),
              rows.length ? h('div', { className: 'dr-ocr-rows', role: 'list', 'aria-label': t('entry.ocrResultsTitle') },
                rows.map((row, index) => h('div', { key: row.key, className: `dr-ocr-row${row.checked ? '' : ' is-off'}`, role: 'listitem' },
                  h('label', { className: 'dr-row-check' },
                    h('input', { type: 'checkbox', checked: row.checked, onChange: (event) => updateRow(row.key, { checked: event.target.checked }), 'aria-label': t('entry.includeRow', { n: index + 1 }) }),
                    h('span', { className: 'dr-checkbox-visual', 'aria-hidden': 'true' }, row.checked ? h(Icon, { name: 'check', size: 13, strokeWidth: 2.6 }) : null)
                  ),
                  h('input', {
                    type: 'text', className: 'dr-row-input', value: row.text, placeholder: rowPlaceholder,
                    onChange: (event) => updateRow(row.key, { text: event.target.value }), 'aria-label': t('entry.rowAria', { n: index + 1 }),
                    spellCheck: false, autoComplete: 'off',
                  }),
                  h('button', { type: 'button', className: 'dr-icon-button dr-icon-button-sm dr-row-remove', onClick: () => removeRow(row.key), 'aria-label': t('entry.removeRow', { n: index + 1 }), title: t('entry.removeRow', { n: index + 1 }) }, h(Icon, { name: 'x', size: 15 }))
                ))
              ) : null,
              h('div', { className: 'dr-ocr-result-foot' },
                h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: addRow },
                  h(Icon, { name: 'plus', size: 15 }), h('span', null, t('entry.addRow'))),
                h('span', { className: 'dr-ocr-selected-count' }, t('entry.willAdd', { n: selectedRows.length }))
              ),
              h('p', { className: 'dr-photo-hint' }, h(Icon, { name: 'info', size: 13 }), h('span', null, t('entry.photoHint')))
            ) : null
          )
        ),
        h('div', { className: 'dr-modal-foot' },
          h('span', { className: 'dr-foot-note' },
            mode === 'photo' ? h(React.Fragment, null, h(Icon, { name: 'lock', size: 13 }), h('span', null, t('settings.ocrPrivacy'))) : h(React.Fragment, null, h(Icon, { name: 'info', size: 13 }), h('span', null, manualHint))
          ),
          h('div', { className: 'dr-modal-foot-actions' },
            h('button', { type: 'button', className: 'dr-button dr-button-quiet', onClick: handleClose, disabled: !!busy }, t('action.cancel')),
            h('button', {
              type: 'button', className: 'dr-button dr-button-primary dr-entry-submit', onClick: submit, disabled: !canSubmit,
            }, busy === 'saving' ? h(Spinner, { small: true }) : h(Icon, { name: 'check', size: 16, strokeWidth: 2.2 }),
              h('span', null, busy === 'saving' ? t('entry.saving') : (mode === 'manual' ? t('entry.saveManual') : t('entry.savePhoto'))))
          )
        )
      )
    }

    // ---------- Settings & backup dialog ----------

    function SettingsDialog(props) {
      const { state, onClose, onSaved, onRestored, t } = props
      const settings = state.settings
      const childId = state.activeChildId
      const [capEn, setCapEn] = useState(String(settings.dailyCap.en))
      const [capZh, setCapZh] = useState(String(settings.dailyCap.zh))
      const [recentDays, setRecentDays] = useState(String(settings.recentDays))
      const [threshold, setThreshold] = useState(String(settings.highFrequencyThreshold))
      const [ocrMode, setOcrMode] = useState(
        settings.ocrMode === 'local+online' && settings.onlineOcrAvailable ? 'local+online' : 'local'
      )
      const [busy, setBusy] = useState(null)
      const [error, setError] = useState('')
      const backupInputRef = useRef(null)
      const busyRef = useRef(busy)
      busyRef.current = busy

      function handleClose() { if (!busyRef.current) onClose() }
      function isIntIn(value, lo, hi) {
        const n = Number(value)
        return /^-?\d+$/.test(String(value).trim()) && Number.isInteger(n) && n >= lo && n <= hi
      }

      async function saveSettings() {
        if (busy) return
        setError('')
        if (!isIntIn(capEn, 1, 200) || !isIntIn(capZh, 1, 200) || !isIntIn(recentDays, 1, 30) || !isIntIn(threshold, 2, 20)) {
          setError(t('settings.validation'))
          return
        }
        setBusy('saving')
        try {
          const data = await apiFetch('/settings', {
            method: 'PATCH',
            body: JSON.stringify({
              dailyCap: { en: Number(capEn), zh: Number(capZh) },
              recentDays: Number(recentDays), highFrequencyThreshold: Number(threshold), ocrMode,
            }),
            childId,
          })
          onSaved(data.state)
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }

      async function exportBackup() {
        if (busy) return
        setError('')
        setBusy('exporting')
        try {
          const response = await fetch(`${API}/backup`, {
            method: 'GET', credentials: 'same-origin', cache: 'no-store',
            headers: childId ? { 'x-dictation-child': childId } : {},
          })
          if (!response.ok) {
            let message = `HTTP ${response.status}`
            try { const data = await response.json(); if (data && data.error) message = data.error } catch { /* ignore */ }
            throw new Error(message)
          }
          const disposition = response.headers.get('content-disposition') || ''
          const match = disposition.match(/filename="?([^";]+)"?/i)
          const filename = match && match[1] ? match[1] : `dictation-review-backup-${state.today}.json`
          const blob = await response.blob()
          downloadBlob(blob, filename)
          setBusy(null)
          onSaved(state, 'exported')
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }

      async function restorePicked(event) {
        const picked = event.target.files && event.target.files[0]
        event.target.value = ''
        if (!picked || busy) return
        setError('')
        let backup
        try {
          const text = await picked.text()
          try { backup = JSON.parse(text) } catch { throw new Error(t('settings.restoreInvalid')) }
          if (!backup || typeof backup !== 'object' || !backup.subjects) throw new Error(t('settings.restoreInvalid'))
        } catch (err) {
          setError(errorText(err, t))
          return
        }
        if (!window.confirm(t('settings.restoreConfirm', { name: state.activeChildName }))) return
        setBusy('importing')
        try {
          const data = await apiFetch('/backup/restore', { method: 'POST', body: JSON.stringify(backup), childId })
          onRestored(data.state, data.summary || {})
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }

      const onlineAvailable = !!settings.onlineOcrAvailable
      const ocrOptions = [
        { id: 'local', title: t('settings.ocrLocal'), desc: t('settings.ocrLocalDesc'), icon: 'lock', disabled: false },
        {
          id: 'local+online', title: t('settings.ocrOnline'), desc: t('settings.ocrOnlineDesc'), icon: 'rotate',
          disabled: !onlineAvailable || busy !== null,
        },
      ]

      return h(Modal, { className: 'dr-settings-modal', titleId: 'dr-settings-title', onClose: handleClose },
        h('div', { className: 'dr-modal-head' },
          h('div', { className: 'dr-modal-heading' },
            h('span', { className: 'dr-modal-head-icon is-settings' }, h(Icon, { name: 'sliders', size: 19 })),
            h('div', null,
              h('h2', { id: 'dr-settings-title' }, t('settings.title')),
              h('p', null, t('settings.subtitle'))
            )
          ),
          h('button', { type: 'button', className: 'dr-icon-button', onClick: handleClose, disabled: !!busy, 'aria-label': t('action.close'), title: t('action.close') }, h(Icon, { name: 'x', size: 18 }))
        ),
        h('div', { className: 'dr-modal-body dr-settings-body' },
          error ? h('div', { className: 'dr-form-message is-error', role: 'alert' }, h(Icon, { name: 'alert', size: 16 }), h('span', null, error)) : null,
          h('section', { className: 'dr-settings-section' },
            h('div', { className: 'dr-settings-section-head' },
              h('span', { className: 'dr-settings-icon is-blue' }, h(Icon, { name: 'book', size: 17 })),
              h('div', null, h('h3', null, t('settings.capsTitle')), h('p', null, t('settings.capsHint')))
            ),
            h('div', { className: 'dr-settings-fields dr-settings-two' },
              h('label', { className: 'dr-number-field', htmlFor: 'dr-cap-en' },
                h('span', null, t('settings.capEn')),
                h('input', { id: 'dr-cap-en', type: 'number', min: 1, max: 200, step: 1, value: capEn, onChange: (event) => setCapEn(event.target.value), disabled: !!busy }),
                h('span', { className: 'dr-unit' }, t('settings.unitWords'))
              ),
              h('label', { className: 'dr-number-field', htmlFor: 'dr-cap-zh' },
                h('span', null, t('settings.capZh')),
                h('input', { id: 'dr-cap-zh', type: 'number', min: 1, max: 200, step: 1, value: capZh, onChange: (event) => setCapZh(event.target.value), disabled: !!busy }),
                h('span', { className: 'dr-unit' }, t('settings.unitWords'))
              )
            )
          ),
          h('section', { className: 'dr-settings-section' },
            h('div', { className: 'dr-settings-section-head' },
              h('span', { className: 'dr-settings-icon is-amber' }, h(Icon, { name: 'flame', size: 17 })),
              h('div', null, h('h3', null, t('settings.markersTitle')))
            ),
            h('div', { className: 'dr-settings-fields dr-settings-two' },
              h('label', { className: 'dr-number-field', htmlFor: 'dr-recent-days' },
                h('span', null, t('settings.recentDays')),
                h('input', { id: 'dr-recent-days', type: 'number', min: 1, max: 30, step: 1, value: recentDays, onChange: (event) => setRecentDays(event.target.value), disabled: !!busy }),
                h('span', { className: 'dr-unit' }, t('settings.unitDays')),
                h('small', { className: 'dr-field-small' }, t('settings.recentDaysHint'))
              ),
              h('label', { className: 'dr-number-field', htmlFor: 'dr-threshold' },
                h('span', null, t('settings.threshold')),
                h('input', { id: 'dr-threshold', type: 'number', min: 2, max: 20, step: 1, value: threshold, onChange: (event) => setThreshold(event.target.value), disabled: !!busy }),
                h('span', { className: 'dr-unit' }, t('settings.unitTimes')),
                h('small', { className: 'dr-field-small' }, t('settings.thresholdHint'))
              )
            )
          ),
          h('section', { className: 'dr-settings-section' },
            h('div', { className: 'dr-settings-section-head' },
              h('span', { className: 'dr-settings-icon is-violet' }, h(Icon, { name: 'camera', size: 17 })),
              h('div', null, h('h3', null, t('settings.ocrTitle')), onlineAvailable ? h('p', null, t('settings.ocrAvailableModel', { model: settings.onlineOcrModel })) : h('p', null, t('settings.ocrUnavailable')))
            ),
            h('div', { className: 'dr-radio-cards', role: 'radiogroup', 'aria-label': t('settings.ocrTitle') },
              ocrOptions.map((option) => h('label', { key: option.id, className: `dr-radio-card${ocrMode === option.id ? ' is-active' : ''}${option.disabled ? ' is-disabled' : ''}` },
                h('input', {
                  type: 'radio', name: 'dr-ocr-mode', value: option.id, checked: ocrMode === option.id,
                  onChange: () => setOcrMode(option.id), disabled: option.disabled || !!busy,
                }),
                h('span', { className: 'dr-radio-mark', 'aria-hidden': 'true' }, ocrMode === option.id ? h('span', null) : null),
                h('span', { className: 'dr-radio-copy' },
                  h('span', { className: 'dr-radio-title' }, h(Icon, { name: option.icon, size: 15 }), option.title),
                  h('span', { className: 'dr-radio-desc' }, option.desc)
                )
              ))
            ),
            h('p', { className: 'dr-settings-note' }, h(Icon, { name: 'info', size: 13 }), h('span', null, t('settings.ocrPrivacy')))
          ),
          h('section', { className: 'dr-settings-section' },
            h('div', { className: 'dr-settings-section-head' },
              h('span', { className: 'dr-settings-icon is-green' }, h(Icon, { name: 'database', size: 17 })),
              h('div', null, h('h3', null, t('settings.backupTitle')), h('p', null, t('settings.backupHint', { name: state.activeChildName })))
            ),
            h('input', {
              ref: backupInputRef, type: 'file', accept: '.json,application/json', className: 'dr-visually-hidden', tabIndex: -1,
              onChange: restorePicked, 'aria-label': t('settings.import'),
            }),
            h('div', { className: 'dr-backup-actions' },
              h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: exportBackup, disabled: !!busy },
                busy === 'exporting' ? h(Spinner, { small: true }) : h(Icon, { name: 'download', size: 15 }),
                h('span', null, busy === 'exporting' ? t('settings.exporting') : t('settings.export'))),
              h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-button-sm', onClick: () => { if (!busy && backupInputRef.current) backupInputRef.current.click() }, disabled: !!busy },
                busy === 'importing' ? h(Spinner, { small: true }) : h(Icon, { name: 'upload', size: 15 }),
                h('span', null, busy === 'importing' ? t('settings.importing') : t('settings.import')))
            )
          ),
          h('section', { className: 'dr-settings-section dr-data-section' },
            h('div', { className: 'dr-settings-section-head' },
              h('span', { className: 'dr-settings-icon is-gray' }, h(Icon, { name: 'lock', size: 17 })),
              h('div', null,
                h('h3', null, t('settings.dataTitle')),
                h('p', null, t('settings.dataHint')),
                h('code', { className: 'dr-data-path' }, state.dataDir || '')
              )
            )
          )
        ),
        h('div', { className: 'dr-modal-foot' },
          h('span', { className: 'dr-foot-note' }, h(Icon, { name: 'info', size: 13 }), h('span', null, t('vocab.ruleHint', { days: recentDays || '…', threshold: threshold || '…' }))),
          h('div', { className: 'dr-modal-foot-actions' },
            h('button', { type: 'button', className: 'dr-button dr-button-quiet', onClick: handleClose, disabled: !!busy }, t('action.cancel')),
            h('button', { type: 'button', className: 'dr-button dr-button-primary', onClick: saveSettings, disabled: !!busy },
              busy === 'saving' ? h(Spinner, { small: true }) : h(Icon, { name: 'check', size: 16, strokeWidth: 2.2 }),
              h('span', null, busy === 'saving' ? t('settings.saving') : t('settings.save')))
          )
        )
      )
    }

    // ---------- Photo lightbox ----------

    function PhotoModal(props) {
      const { upload, onClose, t } = props
      const [failed, setFailed] = useState(false)
      useEffect(() => { setFailed(false) }, [upload && upload.id])
      if (!upload) return null
      return h(Modal, { className: 'dr-photo-modal', titleId: 'dr-photo-title', onClose },
        h('div', { className: 'dr-modal-head dr-photo-modal-head' },
          h('div', { className: 'dr-modal-heading' },
            h('span', { className: 'dr-modal-head-icon is-brand' }, h(Icon, { name: 'image', size: 19 })),
            h('div', null,
              h('h2', { id: 'dr-photo-title' }, t('photo.title')),
              h('p', null, `${upload.filename || ''} · ${upload.subject === 'en' ? t('subject.en') : t('subject.zh')}`)
            )
          ),
          h('button', { type: 'button', className: 'dr-icon-button', onClick: onClose, 'aria-label': t('action.close'), title: t('action.close') }, h(Icon, { name: 'x', size: 18 }))
        ),
        h('div', { className: 'dr-photo-modal-body' },
          failed
            ? h('div', { className: 'dr-photo-missing', role: 'alert' }, h(Icon, { name: 'alert', size: 26 }), h('p', null, t('photo.missing')))
            : h('img', {
                key: upload.id, src: upload.url, alt: t('photo.alt', { name: upload.filename || '' }), onError: () => setFailed(true),
              })
        )
      )
    }

    // ---------- Printable dictation sheet ----------

    function PrintDialog(props) {
      const { state, selectedDate, t, onClose, onStateUpdated, mode } = props
      const isOriginal = mode === 'original'
      const [edited, setEdited] = useState({})
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [autoError, setAutoError] = useState('')
      const [translating, setTranslating] = useState(false)
      const [translatingCount, setTranslatingCount] = useState(0)
      const [saving, setSaving] = useState(false)
      const [autoSaving, setAutoSaving] = useState(false)
      const [closing, setClosing] = useState(false)
      const [openingPreview, setOpeningPreview] = useState(false)
      const autoAttemptedRef = useRef(false)
      const savingRef = useRef(false)
      const openingPreviewRef = useRef(false)
      const autoFailedRef = useRef('')
      const aliveRef = useRef(true)
      const tasks = printTasksForDate(state, selectedDate)
      const rows = tasks.map((task) => {
        const key = `${task.subject}:${task.item.id}`
        const hasEdited = Object.prototype.hasOwnProperty.call(edited, key)
        const editEntry = hasEdited ? edited[key] : undefined
        const serverValue = printPromptValue(task)
        const value = editEntry === null ? (task.item.printPinyinAuto || '') : (hasEdited ? String(editEntry) : serverValue)
        const dirty = hasEdited && (editEntry === null ? Boolean(task.item.printPinyinIsCustom) : editEntry !== serverValue)
        const usingAuto = task.subject === 'zh' && (editEntry === null || (!dirty && !task.item.printPinyinIsCustom))
        const issue = printPromptIssue(task.subject, value, task.text)
        return { ...task, key, editEntry, value, dirty, usingAuto, issue }
      })
      const dirtyRows = rows.filter((row) => row.dirty)
      const unresolvedRows = rows.filter((row) => row.issue)
      const invalidDirtyRows = dirtyRows.filter((row) => row.issue)
      const validDirtyRows = dirtyRows.filter((row) => !row.issue)
      const autoSignature = JSON.stringify(validDirtyRows.map((row) => [row.key, row.editEntry]))
      const missingCount = rows.filter((row) => row.issue === 'missing').length
      const invalidCount = unresolvedRows.length - missingCount
      const missingEnIds = tasks
        .filter((task) => task.subject === 'en' && !task.item.printMeaning)
        .map((task) => task.item.id)
      const html = useMemo(() => buildPrintDocument(t, state, selectedDate, new Map(rows.map((row) => [row.key, row.value])), mode),
        [t, state, selectedDate, edited, mode])
      const canSave = dirtyRows.length > 0 && invalidDirtyRows.length === 0 && !saving && !translating && !openingPreview
      const canPrint = unresolvedRows.length === 0 && !saving && !translating && !openingPreview

      useEffect(() => {
        aliveRef.current = true
        return () => { aliveRef.current = false }
      }, [])
      useEffect(() => { setError('') }, [selectedDate])
      useEffect(() => {
        if (autoAttemptedRef.current) return
        autoAttemptedRef.current = true
        const ids = tasks
          .filter((task) => task.subject === 'en' && !task.item.printMeaning)
          .map((task) => task.item.id)
        if (ids.length) translateMissing(ids)
      }, [])
      useEffect(() => {
        if (saving) return
        if (!validDirtyRows.length) {
          if (closing) {
            setClosing(false)
            onClose()
          }
          return
        }
        if (autoFailedRef.current === autoSignature) {
          if (closing) setClosing(false)
          return
        }
        if (closing) {
          persistPromptUpdates(validDirtyRows, 'auto').catch(() => {})
          return
        }
        // Save valid edits after a short pause. The previous timer is cleared
        // on every keystroke, so a half-typed meaning is never sent early.
        const timer = window.setTimeout(() => {
          persistPromptUpdates(validDirtyRows, 'auto').catch(() => {})
        }, 650)
        return () => window.clearTimeout(timer)
      }, [autoSignature, saving, closing])

      async function translateMissing(ids) {
        if (!ids.length || translating) return
        setError('')
        setNotice('')
        setAutoError('')
        setTranslating(true)
        setTranslatingCount(ids.length)
        try {
          const data = await apiFetch('/print/meanings', {
            method: 'POST', childId: state.activeChildId, body: JSON.stringify({ ids }),
          })
          if (onStateUpdated && data && data.state) onStateUpdated(data.state)
          if (!aliveRef.current) return
          const updatedCount = Array.isArray(data.updated) ? data.updated.length : 0
          const remainingCount = Array.isArray(data.missing) ? data.missing.length : 0
          if (updatedCount > 0) setNotice(t('print.autoFilled', { n: updatedCount }))
          if (remainingCount > 0) setAutoError(t('print.autoFailed'))
        } catch (err) {
          if (aliveRef.current) setAutoError((err && err.message) || t('print.autoFailed'))
        } finally {
          if (aliveRef.current) {
            setTranslating(false)
            setTranslatingCount(0)
          }
        }
      }

      function requestClose() {
        if (closing) return
        if (openingPreview) return
        if (saving && !autoSaving) return
        if (saving || validDirtyRows.length > 0) {
          // Close after pending valid edits are safely stored. Closing is
          // cancelled automatically below if the save fails.
          setClosing(true)
          return
        }
        onClose()
      }
      function changeValue(row, value) {
        setError('')
        setNotice('')
        setClosing(false)
        autoFailedRef.current = ''
        setEdited((previous) => {
          const next = { ...previous }
          if (value === printPromptValue(row)) delete next[row.key]
          else next[row.key] = value
          return next
        })
      }
      function restoreAuto(row) {
        if (!row || row.subject !== 'zh' || row.usingAuto) return
        setError('')
        setNotice('')
        setClosing(false)
        autoFailedRef.current = ''
        setEdited((previous) => ({ ...previous, [row.key]: null }))
      }

      async function persistPromptUpdates(rowsToSave, mode) {
        if (savingRef.current) return null
        savingRef.current = true
        setSaving(true)
        setAutoSaving(mode === 'auto')
        setError('')
        setNotice('')
        const savedEntries = rowsToSave.map((row) => ({ key: row.key, editEntry: row.editEntry }))
        const signature = JSON.stringify(rowsToSave.map((row) => [row.key, row.editEntry]))
        const updates = rowsToSave.map((row) => ({
          subject: row.subject,
          id: row.item.id,
          field: row.subject === 'en' ? 'meaning' : 'pinyin',
          value: row.subject === 'zh' && row.editEntry === null ? null : row.value,
        }))
        try {
          // apiFetch already prefixes API, so every pathname here is relative
          // to /api/dictation-review (never start it with `${API}/...`).
          const data = await apiFetch('/print/prompts', {
            method: 'PATCH', childId: state.activeChildId, body: JSON.stringify({ updates }),
          })
          if (aliveRef.current) {
            if (onStateUpdated && data && data.state) onStateUpdated(data.state)
            setEdited((previous) => {
              const next = { ...previous }
              for (const saved of savedEntries) {
                if (Object.prototype.hasOwnProperty.call(next, saved.key) && next[saved.key] === saved.editEntry) {
                  delete next[saved.key]
                }
              }
              return next
            })
            autoFailedRef.current = ''
            setNotice(t(mode === 'auto' ? 'print.autoSaved' : 'print.saved', { n: rowsToSave.length }))
          }
          return data
        } catch (err) {
          if (aliveRef.current) {
            if (mode === 'auto') {
              autoFailedRef.current = signature
              const detail = err && err.message ? ` ${err.message}` : ''
              setError(`${t('print.autoSaveFailed')}${detail}`)
            } else {
              setError((err && err.message) || t('print.saveFailed'))
            }
          }
          throw err
        } finally {
          savingRef.current = false
          if (aliveRef.current) {
            setSaving(false)
            setAutoSaving(false)
          }
        }
      }

      async function handleOpenPreview(printHtml, childId) {
        if (openingPreviewRef.current) return
        openingPreviewRef.current = true
        setOpeningPreview(true)
        setError('')
        setNotice('')
        try {
          await openBrowserPrintPreview(printHtml, childId)
          if (aliveRef.current) setNotice(t('print.previewOpened'))
        } catch (err) {
          if (aliveRef.current) setError((err && err.message) || t('print.failed'))
        } finally {
          openingPreviewRef.current = false
          if (aliveRef.current) setOpeningPreview(false)
        }
      }

      async function handleSave(printAfter) {
        if (saving || openingPreview || savingRef.current) return
        setError('')
        setNotice('')
        if (printAfter && translating) {
          setError(t('print.fixBeforePrint'))
          return
        }
        if (invalidDirtyRows.length > 0) {
          setError(t(printAfter ? 'print.fixBeforePrint' : 'print.fixDirty'))
          return
        }
        if (printAfter && unresolvedRows.length > 0) {
          setError(t('print.fixBeforePrint'))
          return
        }
        if (!dirtyRows.length) {
          if (!printAfter) return
          await handleOpenPreview(buildPrintDocument(t, state, selectedDate, undefined, mode), state.activeChildId)
          return
        }
        try {
          const data = await persistPromptUpdates(dirtyRows, 'manual')
          if (printAfter && data && data.state) {
            await handleOpenPreview(buildPrintDocument(t, data.state, selectedDate, undefined, mode), data.state.activeChildId)
          }
        } catch (err) { /* persistPromptUpdates has already shown the error */ }
      }

      const showAutoError = Boolean(autoError) && missingEnIds.length > 0 && !translating
      return h(Modal, {
        className: 'dr-print-modal', layerClassName: 'dr-print-layer', titleId: 'dr-print-title', onClose: requestClose,
      },
        h('div', { className: 'dr-modal-head dr-print-modal-head' },
          h('div', { className: 'dr-modal-heading' },
            h('span', { className: 'dr-modal-head-icon is-brand' }, h(Icon, { name: 'printer', size: 19 })),
            h('div', null,
              h('h2', { id: 'dr-print-title' }, t(isOriginal ? 'print.originalTitle' : 'print.title')),
              h('p', null, t(isOriginal ? 'print.originalSubtitle' : 'print.subtitle', { date: fullDateLabel(selectedDate, t) }))
            )
          ),
          h('button', {
            type: 'button', className: 'dr-icon-button', onClick: requestClose, disabled: closing || openingPreview || (saving && !autoSaving),
            'aria-label': t('action.close'), title: t('action.close'),
          }, h(Icon, { name: 'x', size: 18 }))
        ),
        h('div', { className: 'dr-print-modal-body' },
          h('div', { className: 'dr-print-workspace' },
            h('aside', { className: 'dr-print-editor', 'aria-label': t('print.editorAria') },
              h('div', { className: 'dr-print-editor-head' },
                h('h3', { className: 'dr-print-editor-title' }, h(Icon, { name: 'pen', size: 15 }), h('span', null, t('print.editorTitle'))),
                h('p', { className: 'dr-print-editor-hint' }, t('print.editorHint'))
              ),
              translating ? h('div', { className: 'dr-print-status is-info', role: 'status' },
                h(Spinner, { small: true }), h('span', { className: 'dr-print-status-text' }, t('print.translating', { n: translatingCount }))
              ) : null,
              autoSaving ? h('div', { className: 'dr-print-status is-info', role: 'status' },
                h(Spinner, { small: true }), h('span', { className: 'dr-print-status-text' }, t('print.autoSaving'))
              ) : null,
              notice ? h('div', { className: 'dr-print-status is-ok', role: 'status' },
                h(Icon, { name: 'check', size: 14 }), h('span', { className: 'dr-print-status-text' }, notice)
              ) : null,
              showAutoError ? h('div', { className: 'dr-print-status is-warn', role: 'alert' },
                h(Icon, { name: 'alert', size: 14 }),
                h('span', { className: 'dr-print-status-text' }, autoError || t('print.autoFailed')),
                h('button', {
                  type: 'button', className: 'dr-print-status-action',
                  onClick: () => translateMissing(missingEnIds),
                }, h(Icon, { name: 'rotate', size: 12 }), h('span', null, t('print.retryMissing')))
              ) : null,
              error ? h('div', { className: 'dr-print-status is-error', role: 'alert' },
                h(Icon, { name: 'alert', size: 14 }), h('span', { className: 'dr-print-status-text' }, error)
              ) : null,
              (missingCount > 0 || invalidCount > 0) ? h('div', { className: 'dr-print-editor-summary', role: 'status' },
                missingCount > 0 ? h('span', { className: 'dr-print-summary-chip is-missing' }, t('print.stillMissing', { n: missingCount })) : null,
                invalidCount > 0 ? h('span', { className: 'dr-print-summary-chip is-invalid' }, t('print.invalidCount', { n: invalidCount })) : null
              ) : null,
              h('div', { className: 'dr-print-prompt-list' },
                rows.map((row, index) => {
                  const inputId = `dr-print-prompt-${index}`
                  const pendingAuto = translating && row.subject === 'en' && !row.item.printMeaning && !row.dirty
                  const issue = pendingAuto ? '' : row.issue
                  const rowClass = `dr-print-prompt-row${issue ? ' has-error' : ''}${row.subject === 'zh' && row.usingAuto ? ' is-auto' : ''}`
                  return h('div', { key: row.key, className: rowClass },
                    h('div', { className: 'dr-print-prompt-head' },
                      h('span', { className: 'dr-print-prompt-index' }, String(index + 1).padStart(2, '0')),
                      h(SubjectBadge, { subject: row.subject, t, small: true }),
                      h('span', { className: 'dr-print-prompt-word' }, row.text),
                      row.subject === 'zh'
                        ? h('span', { className: `dr-print-origin${row.usingAuto ? ' is-auto' : ' is-custom'}` },
                          row.usingAuto ? t('print.autoLabel') : t('print.customLabel'))
                        : null,
                      row.dirty ? h('span', { className: 'dr-print-unsaved' }, t('print.unsavedLabel')) : null
                    ),
                    h('label', { className: 'dr-print-field-label', htmlFor: inputId },
                      row.subject === 'en' ? t('print.meaningLabel') : t('print.pinyinLabel')),
                    h('div', { className: 'dr-print-field-row' },
                      h('input', {
                        id: inputId, className: 'dr-print-input', type: 'text', value: row.value,
                        placeholder: row.subject === 'en' ? t('print.meaningPlaceholder') : t('print.pinyinPlaceholder'),
                        autoComplete: 'off', spellCheck: false, disabled: saving && !autoSaving,
                        onChange: (event) => changeValue(row, event.target.value),
                        'aria-invalid': issue ? 'true' : undefined,
                        'aria-describedby': issue ? `dr-print-issue-${index}` : undefined,
                      }),
                      row.subject === 'zh' ? h('button', {
                        type: 'button', className: 'dr-print-restore', title: t('print.restoreAuto'),
                        onClick: () => restoreAuto(row), disabled: saving || translating || row.usingAuto,
                      }, h(Icon, { name: 'rotate', size: 12 }), h('span', null, t('print.restoreAuto'))) : null
                    ),
                    issue ? h('p', { id: `dr-print-issue-${index}`, className: 'dr-print-field-issue', role: 'alert' },
                      h(Icon, { name: 'alert', size: 12 }), h('span', null, printPromptIssueText(issue, t))
                    ) : null
                  )
                })
              )
            ),
            h('section', { className: 'dr-print-preview', 'aria-label': t(isOriginal ? 'print.originalPreviewTitle' : 'print.previewTitle') },
              h('div', { className: 'dr-print-preview-head' },
                h(Icon, { name: 'printer', size: 14 }), h('span', null, t(isOriginal ? 'print.originalPreviewTitle' : 'print.previewTitle'))
              ),
              h('iframe', { className: 'dr-print-frame', title: t(isOriginal ? 'print.originalPreviewTitle' : 'print.previewTitle'), srcDoc: html })
            )
          )
        ),
        h('div', { className: 'dr-modal-foot dr-print-foot' },
          h('span', { className: 'dr-foot-note' }, h(Icon, { name: 'info', size: 13 }), h('span', null, t(isOriginal ? 'print.originalHint' : 'print.hint'))),
          h('div', { className: 'dr-modal-foot-actions' },
            h('button', { type: 'button', className: 'dr-button dr-button-ghost', onClick: requestClose, disabled: closing || openingPreview || (saving && !autoSaving) }, t('action.close')),
            h('button', {
              type: 'button', className: 'dr-button dr-button-ghost dr-print-save', onClick: () => handleSave(false), disabled: !canSave,
            }, saving && !autoSaving ? h(Spinner, { small: true }) : h(Icon, { name: 'check', size: 15 }), h('span', null, saving && !autoSaving ? t('print.saving') : t('print.saveOnly'))),
            h('button', {
              type: 'button', className: 'dr-button dr-button-primary dr-print-action', onClick: () => handleSave(true), disabled: !canPrint, 'data-autofocus': 'true',
            }, (saving && !autoSaving) || openingPreview ? h(Spinner, { small: true }) : h(Icon, { name: 'printer', size: 15 }),
              h('span', null, openingPreview ? t('print.previewOpening') : t(isOriginal ? 'print.originalAction' : 'print.action')))
          )
        )
      )
    }

    // ---------- Children & test space ----------

    function ChildrenBar(props) {
      const { children, activeChildId, onSwitch, onManage, disabled, switching, t } = props
      if (!Array.isArray(children) || !children.length) return null
      return h('section', { className: 'dr-children-bar', 'aria-label': t('children.barAria'), 'aria-busy': switching ? 'true' : undefined },
        h('div', { className: 'dr-children-bar-intro' },
          h('span', { className: 'dr-children-bar-icon' }, h(Icon, { name: 'users', size: 19 })),
          h('div', { className: 'dr-children-bar-copy' },
            h('strong', null, t('children.barTitle')),
            h('span', null, t('children.barHint'))
          )
        ),
        h('div', { className: 'dr-children-chips', role: 'group', 'aria-label': t('children.switchAria') },
          children.map((child) => {
            const active = child.id === activeChildId
            const title = child.isTest
              ? (active ? t('children.testChipHint') : `${t('children.chipHint', { name: child.name })} · ${t('children.testChipHint')}`)
              : (active ? child.name : t('children.chipHint', { name: child.name }))
            return h('button', {
              key: child.id, type: 'button',
              className: `dr-child-chip${active ? ' is-active' : ''}${child.isTest ? ' is-test' : ''}`,
              'aria-pressed': active, 'aria-label': t('children.chipAria', { name: child.name, n: child.entryCount || 0 }),
              title, onClick: () => onSwitch(child), disabled: disabled || active,
            },
              h('span', { className: 'dr-child-chip-avatar', 'aria-hidden': 'true' },
                child.isTest ? h(Icon, { name: 'flask', size: 14 }) : (Array.from(String(child.name || ''))[0] || '?')
              ),
              h('span', { className: 'dr-child-chip-name' }, child.name),
              child.isTest ? h('span', { className: 'dr-child-chip-test' }, t('children.testBadge')) : null,
              h('span', { className: 'dr-child-chip-count' }, t('children.countShort', { n: child.entryCount || 0 }))
            )
          })
        ),
        h('button', { type: 'button', className: 'dr-children-manage', onClick: onManage, disabled },
          switching ? h(Spinner, { small: true }) : h(Icon, { name: 'users', size: 15 }),
          h('span', null, t('children.manage'))
        )
      )
    }

    function ChildrenDialog(props) {
      const { state, t, onClose, onUpdated } = props
      const children = Array.isArray(state.children) ? state.children : []
      const [busy, setBusy] = useState(null)
      const [error, setError] = useState('')
      const [newName, setNewName] = useState('')
      const [editingId, setEditingId] = useState(null)
      const [editName, setEditName] = useState('')
      const busyRef = useRef(busy)
      busyRef.current = busy

      function handleClose() { if (!busyRef.current) onClose() }
      function cleanName(raw) {
        return String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim()
      }
      function validateName(raw, exceptId) {
        const name = cleanName(raw)
        if (!name) { setError(t('children.nameRequired')); return null }
        if (Array.from(name).length > 20) { setError(t('children.nameTooLong')); return null }
        const lower = name.toLocaleLowerCase()
        if (children.some((child) => child.id !== exceptId && cleanName(child.name).toLocaleLowerCase() === lower)) {
          setError(t('children.duplicateName'))
          return null
        }
        return name
      }

      async function createChild(event) {
        if (event && event.preventDefault) event.preventDefault()
        if (busyRef.current) return
        setError('')
        const name = validateName(newName, null)
        if (!name) return
        setBusy('creating')
        try {
          const data = await apiFetch('/children', { method: 'POST', body: JSON.stringify({ name }) })
          setBusy(null)
          setNewName('')
          onUpdated(data.state, t('children.createdToast', { name: (data.child && data.child.name) || name }))
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }

      function startRename(child) {
        if (busyRef.current || child.isTest) return
        setError('')
        setEditingId(child.id)
        setEditName(child.name)
      }
      function cancelRename() {
        if (busyRef.current) return
        setEditingId(null)
        setEditName('')
        setError('')
      }
      async function saveRename(event, child) {
        if (event && event.preventDefault) event.preventDefault()
        if (busyRef.current) return
        setError('')
        const name = validateName(editName, child.id)
        if (!name) return
        const token = `rename:${child.id}`
        setBusy(token)
        try {
          const data = await apiFetch(`/children/${encodeURIComponent(child.id)}`, { method: 'PATCH', body: JSON.stringify({ name }) })
          setBusy(null)
          setEditingId(null)
          setEditName('')
          onUpdated(data.state, t('children.renamedToast', { name: (data.child && data.child.name) || name }))
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }
      async function resetTest(child) {
        if (busyRef.current) return
        if (!window.confirm(t('children.resetConfirm'))) return
        setError('')
        const token = `reset:${child.id}`
        setBusy(token)
        try {
          const data = await apiFetch(`/children/${encodeURIComponent(child.id)}/reset`, { method: 'POST', body: '{}' })
          setBusy(null)
          onUpdated(data.state, t('children.resetToast'))
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }
      async function removeChild(child) {
        if (busyRef.current || child.isTest) return
        if (!window.confirm(t('children.deleteConfirm', { name: child.name }))) return
        setError('')
        const token = `delete:${child.id}`
        setBusy(token)
        try {
          const data = await apiFetch(`/children/${encodeURIComponent(child.id)}`, { method: 'DELETE' })
          setBusy(null)
          if (editingId === child.id) { setEditingId(null); setEditName('') }
          onUpdated(data.state, t('children.deletedToast'))
        } catch (err) {
          setBusy(null)
          setError(errorText(err, t))
        }
      }

      function avatarOf(child, extraClass) {
        return h('span', { className: `dr-child-avatar ${extraClass}${child.isTest ? ' is-test' : ''}`, 'aria-hidden': 'true' },
          child.isTest ? h(Icon, { name: 'flask', size: 20 }) : (Array.from(String(child.name || ''))[0] || '?')
        )
      }

      return h(Modal, { className: 'dr-children-modal', titleId: 'dr-children-title', onClose: handleClose },
        h('div', { className: 'dr-modal-head' },
          h('div', { className: 'dr-modal-heading' },
            h('span', { className: 'dr-modal-head-icon is-children' }, h(Icon, { name: 'users', size: 19 })),
            h('div', null,
              h('h2', { id: 'dr-children-title' }, t('children.title')),
              h('p', null, t('children.subtitle'))
            )
          ),
          h('button', {
            type: 'button', className: 'dr-icon-button', onClick: handleClose, disabled: !!busy,
            'aria-label': t('action.close'), title: t('action.close'),
          }, h(Icon, { name: 'x', size: 18 }))
        ),
        h('div', { className: 'dr-modal-body dr-children-body' },
          error ? h('div', { className: 'dr-form-message is-error', role: 'alert' }, h(Icon, { name: 'alert', size: 16 }), h('span', null, error)) : null,
          h('div', { className: 'dr-children-test-note' },
            h('span', { className: 'dr-children-test-note-icon' }, h(Icon, { name: 'flask', size: 19 })),
            h('div', null, h('strong', null, t('children.testTitle')), h('p', null, t('children.testHint')))
          ),
          h('div', { className: 'dr-children-list', role: 'list', 'aria-label': t('children.listAria') },
            children.map((child) => {
              const active = child.id === state.activeChildId
              const editing = editingId === child.id
              return h('div', {
                key: child.id, role: 'listitem',
                className: `dr-child-row${active ? ' is-active' : ''}${child.isTest ? ' is-test' : ''}${editing ? ' is-editing' : ''}`,
              },
                editing
                  ? h('form', { className: 'dr-child-rename', onSubmit: (event) => saveRename(event, child) },
                      avatarOf(child, 'dr-child-row-avatar'),
                      h('div', { className: 'dr-child-rename-main' },
                        h('label', { className: 'dr-visually-hidden', htmlFor: `dr-child-rename-${child.id}` }, t('children.renameLabel')),
                        h('input', {
                          id: `dr-child-rename-${child.id}`, className: 'dr-child-input', type: 'text', value: editName,
                          onChange: (event) => { setEditName(event.target.value); if (error) setError('') },
                          maxLength: 40, disabled: !!busy, autoFocus: true, autoComplete: 'off',
                        }),
                        h('div', { className: 'dr-child-rename-actions' },
                          h('button', { type: 'submit', className: 'dr-button dr-button-primary dr-button-sm', disabled: !!busy || !editName.trim() },
                            busy === `rename:${child.id}` ? h(Spinner, { small: true }) : h(Icon, { name: 'check', size: 14, strokeWidth: 2.2 }),
                            h('span', null, t('children.saveRename'))
                          ),
                          h('button', { type: 'button', className: 'dr-button dr-button-quiet dr-button-sm', onClick: cancelRename, disabled: !!busy }, t('children.cancelRename'))
                        )
                      )
                    )
                  : h(React.Fragment, null,
                      avatarOf(child, 'dr-child-row-avatar'),
                      h('div', { className: 'dr-child-row-copy' },
                        h('div', { className: 'dr-child-row-name-line' },
                          h('strong', { className: 'dr-child-row-name' }, child.name),
                          active ? h('span', { className: 'dr-child-row-badge is-current' }, t('children.currentBadge')) : null,
                          child.isTest ? h('span', { className: 'dr-child-row-badge is-test' }, h(Icon, { name: 'flask', size: 11 }), t('children.testBadge')) : null,
                          child.id === 'child-main' && !child.isTest ? h('span', { className: 'dr-child-row-badge is-base' }, t('children.baseBadge')) : null
                        ),
                        h('div', { className: 'dr-child-row-meta' },
                          h('span', null, t('children.entryCount', { n: child.entryCount || 0 })),
                          child.isTest ? h('span', { className: 'dr-child-row-hint' }, t('children.testNameLocked')) : null
                        )
                      ),
                      h('div', { className: 'dr-child-row-actions' },
                        child.isTest ? h('button', {
                          type: 'button', className: 'dr-button dr-button-quiet dr-button-sm dr-child-reset',
                          onClick: () => resetTest(child), disabled: !!busy,
                        },
                          busy === `reset:${child.id}` ? h(Spinner, { small: true }) : h(Icon, { name: 'rotate', size: 14 }),
                          h('span', null, t('children.resetTest'))
                        ) : null,
                        h('button', {
                          type: 'button', className: 'dr-button dr-button-quiet dr-button-sm', onClick: () => startRename(child),
                          disabled: !!busy || child.isTest, title: child.isTest ? t('children.testNameLocked') : t('children.rename'),
                        },
                          h(Icon, { name: 'pen', size: 14 }), h('span', null, t('children.rename'))
                        ),
                        child.isTest ? null : h('button', {
                          type: 'button', className: 'dr-button dr-button-quiet dr-button-sm dr-child-delete',
                          onClick: () => removeChild(child), disabled: !!busy,
                          'aria-label': t('children.deleteAria', { name: child.name }),
                        },
                          busy === `delete:${child.id}` ? h(Spinner, { small: true }) : h(Icon, { name: 'trash', size: 14 }),
                          h('span', null, t('children.delete'))
                        )
                      ),
                    )
              )
            })
          ),
          h('form', { className: 'dr-child-create', onSubmit: createChild },
            h('label', { className: 'dr-field-label', htmlFor: 'dr-child-new-name' }, t('children.newLabel')),
            h('div', { className: 'dr-child-create-row' },
              h('input', {
                id: 'dr-child-new-name', className: 'dr-child-input dr-child-create-input', type: 'text', value: newName,
                onChange: (event) => { setNewName(event.target.value); if (error) setError('') },
                placeholder: t('children.namePlaceholder'), maxLength: 40, disabled: !!busy, autoComplete: 'off',
                'data-autofocus': 'true',
              }),
              h('button', { type: 'submit', className: 'dr-button dr-button-primary dr-child-create-btn', disabled: !!busy || !newName.trim() },
                busy === 'creating' ? h(Spinner, { small: true }) : h(Icon, { name: 'plus', size: 16, strokeWidth: 2.2 }),
                h('span', null, t('children.add'))
              )
            ),
            h('small', { className: 'dr-field-small dr-child-create-hint' }, t('children.newHint'))
          )
        ),
        h('div', { className: 'dr-modal-foot dr-children-foot' },
          h('span', { className: 'dr-foot-note' }, h(Icon, { name: 'lock', size: 13 }), h('span', null, t('children.localNote'))),
          h('div', { className: 'dr-modal-foot-actions' },
            h('button', { type: 'button', className: 'dr-button dr-button-ghost', onClick: handleClose, disabled: !!busy }, t('action.close'))
          )
        )
      )
    }

    // ---------- Toast ----------

    function ToastView(props) {
      const { toast, onDismiss, t } = props
      if (!toast) return null
      const iconName = toast.tone === 'success' ? 'check' : toast.tone === 'warning' ? 'rotate' : 'alert'
      return h('div', { className: 'dr-toast-layer' },
        h('div', {
          className: `dr-toast is-${toast.tone}`, role: toast.tone === 'error' ? 'alert' : 'status', 'aria-live': toast.tone === 'error' ? 'assertive' : 'polite',
        },
          h('span', { className: 'dr-toast-icon' }, h(Icon, { name: iconName, size: 16, strokeWidth: 2.2 })),
          h('span', { className: 'dr-toast-text' }, toast.message),
          h('button', { type: 'button', className: 'dr-toast-close', onClick: onDismiss, 'aria-label': t('action.dismiss'), title: t('action.dismiss') }, h(Icon, { name: 'x', size: 15 }))
        )
      )
    }

    // ---------- Main page ----------

    function StyleTag() {
      return h('style', { 'data-dictation-review': 'style' }, STYLE_TEXT)
    }

    function Page(props) {
      const { t } = props
      const [state, setState] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState('')
      const [refreshError, setRefreshError] = useState(false)
      const [selectedDate, setSelectedDate] = useState('')
      const [viewMonth, setViewMonth] = useState('')
      const [showEntry, setShowEntry] = useState(false)
      const [showSettings, setShowSettings] = useState(false)
      const [showChildren, setShowChildren] = useState(false)
      const [switching, setSwitching] = useState(false)
      const [photo, setPhoto] = useState(null)
      // The dictation sheet and the answer key deliberately have separate
      // requests and separate dialogs. Each dialog hard-codes its own paper
      // type, so opening one can never depend on a shared mode value or leave
      // the other paper's date/state behind.
      const [sheetPrintDate, setSheetPrintDate] = useState(null)
      const [originalPrintDate, setOriginalPrintDate] = useState(null)
      const [busyTask, setBusyTask] = useState(null)
      const [busyDelete, setBusyDelete] = useState(null)
      const [toast, setToast] = useState(null)

      const stateRef = useRef(null)
      const selectedDateRef = useRef('')
      const viewMonthRef = useRef('')
      const busyTaskRef = useRef(null)
      const busyDeleteRef = useRef(null)
      const refreshingRef = useRef(false)
      const switchingRef = useRef(false)
      const epochRef = useRef(0)
      const toastTimerRef = useRef(null)
      const modalOpenRef = useRef(false)
      stateRef.current = state
      selectedDateRef.current = selectedDate
      viewMonthRef.current = viewMonth
      busyTaskRef.current = busyTask
      busyDeleteRef.current = busyDelete
      modalOpenRef.current = !!(showEntry || showSettings || showChildren || photo || sheetPrintDate || originalPrintDate)

      function applyFreshState(next) {
        const prev = stateRef.current
        const previousSelected = selectedDateRef.current
        const childChanged = !!prev && prev.activeChildId !== next.activeChildId
        if (!prev || !previousSelected || childChanged || (next.today !== prev.today && previousSelected === prev.today)) {
          selectedDateRef.current = next.today
          viewMonthRef.current = monthOf(next.today)
          setSelectedDate(next.today)
          setViewMonth(monthOf(next.today))
        }
        stateRef.current = next
        setState(next)
        setRefreshError(false)
      }

      async function loadState(silent) {
        if (silent && (refreshingRef.current || switchingRef.current)) return
        const epoch = epochRef.current
        if (!silent) {
          setLoading(true)
          setLoadError('')
        } else {
          refreshingRef.current = true
        }
        try {
          const data = await apiFetch('/state')
          if (epoch !== epochRef.current) return
          applyFreshState(data)
        } catch (error) {
          if (epoch !== epochRef.current) return
          if (stateRef.current) setRefreshError(true)
          else setLoadError(errorText(error, t))
        } finally {
          if (silent) refreshingRef.current = false
          else if (epoch === epochRef.current) setLoading(false)
        }
      }

      useEffect(() => {
        let alive = true
        const epoch = epochRef.current
        ;(async () => {
          try {
            const data = await apiFetch('/state')
            if (!alive || epoch !== epochRef.current) return
            applyFreshState(data)
          } catch (error) {
            if (alive && epoch === epochRef.current) setLoadError(errorText(error, t))
          } finally {
            if (alive && epoch === epochRef.current) setLoading(false)
          }
        })()
        return () => { alive = false }
      }, [])

      useEffect(() => {
        function refreshIfIdle() {
          if (document.visibilityState !== 'visible') return
          if (!stateRef.current || modalOpenRef.current || busyTaskRef.current || busyDeleteRef.current || switchingRef.current) return
          loadState(true)
        }
        const timer = window.setInterval(refreshIfIdle, 60000)
        document.addEventListener('visibilitychange', refreshIfIdle)
        window.addEventListener('focus', refreshIfIdle)
        return () => {
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', refreshIfIdle)
          window.removeEventListener('focus', refreshIfIdle)
        }
      }, [])

      useEffect(() => () => {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      }, [])

      function dismissToast() {
        if (toastTimerRef.current) {
          window.clearTimeout(toastTimerRef.current)
          toastTimerRef.current = null
        }
        setToast(null)
      }
      function showToast(tone, message) {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
        setToast({ tone, message })
        toastTimerRef.current = window.setTimeout(() => {
          toastTimerRef.current = null
          setToast(null)
        }, 5200)
      }
      function selectDate(dateStr) {
        setSelectedDate(dateStr)
        setViewMonth(monthOf(dateStr))
      }
      function goToday() {
        if (stateRef.current) selectDate(stateRef.current.today)
      }

      async function handleSwitchChild(child) {
        if (!child || switchingRef.current || busyTaskRef.current || busyDeleteRef.current) return
        const before = stateRef.current
        if (!before || !child.id || child.id === before.activeChildId) return
        switchingRef.current = true
        setSwitching(true)
        const epoch = ++epochRef.current
        try {
          const data = await apiFetch('/children/select', { method: 'POST', body: JSON.stringify({ id: child.id }) })
          if (epoch !== epochRef.current) return
          applyFreshState(data.state)
        } catch (error) {
          if (epoch !== epochRef.current) return
          switchingRef.current = false
          setSwitching(false)
          showToast('error', errorText(error, t))
          loadState(true)
        } finally {
          if (epoch === epochRef.current) {
            switchingRef.current = false
            setSwitching(false)
          }
        }
      }

      function handleWorkspaceUpdated(nextState, message) {
        if (!nextState) return
        const previous = stateRef.current
        const activeChanged = !!previous && previous.activeChildId !== nextState.activeChildId
        applyFreshState(nextState)
        if (activeChanged) {
          setShowChildren(false)
          setShowEntry(false)
          setShowSettings(false)
          setPhoto(null)
          setSheetPrintDate(null)
          setOriginalPrintDate(null)
        }
        if (message) showToast('success', message)
      }

      async function handleReview(subject, id, result) {
        if (busyTaskRef.current || busyDeleteRef.current || switchingRef.current) return
        const before = stateRef.current
        const item = before && before.subjects[subject].items.find((entry) => entry.id === id)
        const task = { subject, id, result }
        busyTaskRef.current = task
        setBusyTask(task)
        try {
          const data = await apiFetch('/review', {
            method: 'POST', body: JSON.stringify({ subject, id, result, childId: before.activeChildId }),
            childId: before.activeChildId,
          })
          applyFreshState(data.state)
          const word = item ? item.text : ''
          showToast(result === 'correct' ? 'success' : 'warning', result === 'correct'
            ? t('toast.reviewCorrect', { word })
            : t('toast.reviewWrong', { word }))
        } catch (error) {
          showToast('error', errorText(error, t))
          loadState(true)
        } finally {
          busyTaskRef.current = null
          setBusyTask(null)
        }
      }

      async function handleBackfill(subject, id, result) {
        if (busyTaskRef.current || busyDeleteRef.current || switchingRef.current) return
        const before = stateRef.current
        const item = before && before.subjects[subject].items.find((entry) => entry.id === id)
        const task = { subject, id, result, backfill: true }
        busyTaskRef.current = task
        setBusyTask(task)
        try {
          const data = await apiFetch('/review/backfill', {
            method: 'POST', body: JSON.stringify({ subject, id, result, childId: before.activeChildId }),
            childId: before.activeChildId,
          })
          applyFreshState(data.state)
          const word = item ? item.text : ''
          showToast(result === 'correct' ? 'success' : 'warning', result === 'correct'
            ? t('toast.backfillCorrect', { word })
            : t('toast.backfillWrong', { word }))
        } catch (error) {
          showToast('error', errorText(error, t))
          loadState(true)
        } finally {
          busyTaskRef.current = null
          setBusyTask(null)
        }
      }

      async function handleDeleteEntry(subject, item) {
        if (!item || busyDeleteRef.current || busyTaskRef.current || switchingRef.current) return
        const before = stateRef.current
        if (!before || !before.activeChildId) return
        if (!window.confirm(t('day.deleteConfirm', { word: item.text }))) return
        if (busyDeleteRef.current || busyTaskRef.current || switchingRef.current) return
        const target = { subject, id: item.id }
        busyDeleteRef.current = target
        setBusyDelete(target)
        try {
          const data = await apiFetch(`/entries/${subject}/${encodeURIComponent(item.id)}`, {
            method: 'DELETE', childId: before.activeChildId,
          })
          if (data && data.state) applyFreshState(data.state)
          if (data && data.removed) showToast('success', t('toast.entryDeleted', { word: data.removed.text || item.text }))
        } catch (error) {
          showToast('error', errorText(error, t))
          loadState(true)
        } finally {
          busyDeleteRef.current = null
          setBusyDelete(null)
        }
      }

      function handleEntrySaved(result, nextState) {
        applyFreshState(nextState)
        setShowEntry(false)
        selectDate(nextState.today)
        const recorded = result && typeof result.recorded === 'number' ? result.recorded : 0
        const duplicates = result && typeof result.duplicates === 'number' ? result.duplicates : 0
        let message
        if (recorded === 0) message = t('entry.alreadyAdded')
        else if (duplicates > 0) message = t('entry.savedMixed', { n: recorded, dup: duplicates })
        else message = t('entry.savedNew', { n: recorded })
        showToast(recorded === 0 ? 'warning' : 'success', message)
      }

      function handleSettingsSaved(nextState, kind) {
        applyFreshState(nextState)
        setShowSettings(false)
        showToast('success', kind === 'exported' ? t('settings.exportedToast') : t('settings.savedToast'))
      }

      function handleRestored(nextState, summary) {
        applyFreshState(nextState)
        setShowSettings(false)
        selectDate(nextState.today)
        const items = summary && typeof summary.items === 'number'
          ? summary.items
          : SUBJECTS.reduce((total, subject) => total + nextState.subjects[subject].items.length, 0)
        const events = summary && typeof summary.events === 'number' ? summary.events : 0
        showToast('success', t('settings.restoredToast', { items, events }))
      }

      if (loading && !state) {
        return h(React.Fragment, null,
          h(StyleTag),
          h('div', { className: 'dr-app' },
            h('div', { className: 'dr-state-wrap', role: 'status', 'aria-live': 'polite' },
              h('div', { className: 'dr-state-card' },
                h('span', { className: 'dr-state-mark' }, h(NotebookMark, { size: 64 })),
                h(Spinner),
                h('p', { className: 'dr-state-text' }, t('loading.state')),
                h('p', { className: 'dr-state-version' }, t('app.version', { version: PLUGIN_VERSION }))
              )
            )
          )
        )
      }

      if (!state) {
        return h(React.Fragment, null,
          h(StyleTag),
          h('div', { className: 'dr-app' },
            h('div', { className: 'dr-state-wrap' },
              h('div', { className: 'dr-state-card is-error', role: 'alert' },
                h('span', { className: 'dr-state-error-icon' }, h(Icon, { name: 'alert', size: 28 })),
                h('h2', null, t('error.loadTitle')),
                h('p', { className: 'dr-state-text' }, loadError || t('common.unknownError')),
                h('p', { className: 'dr-state-version' }, t('app.version', { version: PLUGIN_VERSION })),
                h('button', { type: 'button', className: 'dr-button dr-button-primary', onClick: () => loadState(false) },
                  h(Icon, { name: 'rotate', size: 16 }), h('span', null, t('action.retry')))
              )
            )
          )
        )
      }

      const todayStats = dayStats(state, state.today)
      const totalWords = SUBJECTS.reduce((total, subject) => total + state.subjects[subject].items.length, 0)

      return h(React.Fragment, null,
        h(StyleTag),
        h('div', { className: 'dr-app' },
          h('div', { className: 'dr-shell' },
            h('header', { className: 'dr-hero' },
              h('div', { className: 'dr-brand' },
                h('span', { className: 'dr-brand-mark-wrap' }, h(NotebookMark, { size: 56 })),
                h('div', { className: 'dr-brand-copy' },
                  h('p', { className: 'dr-eyebrow' }, t('app.eyebrow')),
                  h('div', { className: 'dr-title-line' },
                    h('h1', null, t('app.title')),
                    h('span', {
                      className: 'dr-version-badge',
                      'aria-label': t('app.version', { version: PLUGIN_VERSION }),
                      title: t('app.versionHint', { version: PLUGIN_VERSION }),
                    }, `v${PLUGIN_VERSION}`)
                  ),
                  h('p', { className: 'dr-sub' }, t('app.subtitle'))
                )
              ),
              h('div', { className: 'dr-hero-side' },
                h('div', { className: 'dr-hero-stats', 'aria-label': fullDateLabel(state.today, t) },
                  h('span', { className: 'dr-hero-chip is-date' }, h(Icon, { name: 'calendar', size: 15 }), h('span', null, fullDateLabel(state.today, t))),
                  h('span', { className: 'dr-hero-chip is-danger' }, h(Icon, { name: 'pen', size: 14 }), h('span', null, t('hero.todayWrong', { n: todayStats.wrong }))),
                  h('span', { className: 'dr-hero-chip is-blue' }, h(Icon, { name: 'clock', size: 14 }), h('span', null, t('hero.todayPending', { n: todayStats.pending }))),
                  h('span', { className: 'dr-hero-chip' }, h(Icon, { name: 'book', size: 14 }), h('span', null, t('hero.totalWords', { n: totalWords })))
                ),
                h('div', { className: 'dr-hero-actions' },
                  h('button', { type: 'button', className: 'dr-button dr-button-ghost dr-settings-button', onClick: () => setShowSettings(true) },
                    h(Icon, { name: 'sliders', size: 16 }), h('span', null, t('action.settings'))),
                  h('button', { type: 'button', className: 'dr-button dr-button-primary dr-add-button', onClick: () => setShowEntry(true) },
                    h(Icon, { name: 'plus', size: 18, strokeWidth: 2.2 }), h('span', null, t('action.add')))
                )
              )
            ),
            h(ChildrenBar, {
              children: state.children,
              activeChildId: state.activeChildId,
              t,
              onSwitch: handleSwitchChild,
              onManage: () => { if (!busyTaskRef.current && !busyDeleteRef.current && !switchingRef.current) setShowChildren(true) },
              disabled: switching || !!busyTask || !!busyDelete,
              switching,
            }),
            refreshError ? h('div', { className: 'dr-refresh-banner', role: 'status' },
              h(Icon, { name: 'alert', size: 16 }),
              h('span', null, t('error.refresh')),
              h('button', { type: 'button', className: 'dr-link-button', onClick: () => loadState(true) }, t('action.retry'))
            ) : null,
            h('div', { className: 'dr-layout' },
              h('div', { className: 'dr-col-main' },
                h(CalendarMonth, {
                  viewMonth, selectedDate, today: state.today, state, t,
                  onSelect: selectDate,
                  onPrevMonth: () => setViewMonth((current) => shiftMonth(current, -1)),
                  onNextMonth: () => setViewMonth((current) => shiftMonth(current, 1)),
                  onGoToday: goToday,
                }),
                h(DayPanel, {
                  selectedDate, today: state.today, state, t, busyTask, busyDelete, onReview: handleReview, onBackfill: handleBackfill, onDelete: handleDeleteEntry,
                  onAdd: () => setShowEntry(true), onSelect: selectDate, onViewPhoto: setPhoto,
                  onPrint: () => { setOriginalPrintDate(null); setSheetPrintDate(selectedDate) },
                  onPrintOriginal: () => { setSheetPrintDate(null); setOriginalPrintDate(selectedDate) },
                })
              ),
              h('div', { className: 'dr-col-side' },
                h(VocabBook, { state, today: state.today, t, onViewPhoto: setPhoto, onAdd: () => setShowEntry(true) })
              )
            ),
            h('p', { className: 'dr-footnote' },
              h(Icon, { name: 'lock', size: 12 }), h('span', null, t('footer.local')),
              h('span', {
                className: 'dr-version-foot',
                'aria-label': t('app.version', { version: PLUGIN_VERSION }),
                title: t('app.versionHint', { version: PLUGIN_VERSION }),
              }, `v${PLUGIN_VERSION}`))
          )
        ),
        showEntry ? h(EntryDialog, {
          state, t, onClose: () => setShowEntry(false),
          onSaved: handleEntrySaved,
        }) : null,
        showSettings ? h(SettingsDialog, {
          state, t, onClose: () => setShowSettings(false),
          onSaved: handleSettingsSaved, onRestored: handleRestored,
        }) : null,
        showChildren ? h(ChildrenDialog, {
          state, t, onClose: () => setShowChildren(false),
          onUpdated: handleWorkspaceUpdated,
        }) : null,
        photo ? h(PhotoModal, { upload: photo, t, onClose: () => setPhoto(null) }) : null,
        sheetPrintDate ? h(PrintDialog, {
          key: `sheet:${sheetPrintDate}`,
          state, selectedDate: sheetPrintDate, t, mode: 'sheet', onClose: () => setSheetPrintDate(null),
          onStateUpdated: (next) => {
            if (next && stateRef.current && next.activeChildId === stateRef.current.activeChildId) applyFreshState(next)
          },
        }) : null,
        originalPrintDate ? h(PrintDialog, {
          key: `original:${originalPrintDate}`,
          state, selectedDate: originalPrintDate, t, mode: 'original', onClose: () => setOriginalPrintDate(null),
          onStateUpdated: (next) => {
            if (next && stateRef.current && next.activeChildId === stateRef.current.activeChildId) applyFreshState(next)
          },
        }) : null,
        h(ToastView, { toast, onDismiss: dismissToast, t })
      )
    }

    // ---------- Sidebar entry ----------

    function SidebarIcon(props) {
      return h(Icon, { name: 'book', size: props && props.size ? props.size : 20, strokeWidth: 1.8 })
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dictation-review: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'dictation-review',
          order: 12,
          locale: NS,
          label: () => t('app.title'),
        }, SidebarIcon)), 'dictation-review: sidebar entry')
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'dictation-review',
          locale: NS,
          inject: () => ({ t }),
        }, Page)), 'dictation-review: main page')
      },
    }
  },
})
