'use strict';

const MS_PER_DAY = 86_400_000;
const TICK_INTERVAL_MS = 100;

const STORAGE_KEYS = Object.freeze({
  PROFILE: 'existenceApp',
  MODE: 'existenceAppTypeId',
  THEME: 'existenceAppTheme',
  LEGACY_BG: 'existenceAppBackgroundClass',
});

const THEMES = Object.freeze([
  {
    id: 'obsidian',
    name: 'Obsidian Carbon',
    motif: 'Celestial Horology',
    artwork: 'assets/themes/obsidian.svg',
    accent: '#5cb0ff',
  },
  {
    id: 'midnight-aurora',
    name: 'Midnight Aurora',
    motif: 'Polar Star Trails',
    artwork: 'assets/themes/midnight-aurora.svg',
    accent: '#38f2c2',
  },
  {
    id: 'minimal-paper',
    name: 'Minimal Paper',
    motif: 'Sculptural Hourglass',
    artwork: 'assets/themes/minimal-paper.svg',
    accent: '#cf4a30',
  },
  {
    id: 'nordic-slate',
    name: 'Nordic Slate',
    motif: 'Ancient Tree Rings',
    artwork: 'assets/themes/nordic-slate.svg',
    accent: '#7cc4fa',
  },
  {
    id: 'sunset-dusk',
    name: 'Sunset Dusk',
    motif: 'Golden Horizon',
    artwork: 'assets/themes/sunset-dusk.svg',
    accent: '#ffb46e',
  },
  {
    id: 'forest-moss',
    name: 'Forest Canopy',
    motif: 'Turning Seasons',
    artwork: 'assets/themes/forest-moss.svg',
    accent: '#52d69a',
  },
  {
    id: 'cyber-terminal',
    name: 'Phosphor Terminal',
    motif: 'Pulse & Epoch',
    artwork: 'assets/themes/cyber-terminal.svg',
    accent: '#39ff88',
  },
  {
    id: 'sakura-mist',
    name: 'Sakura Mist',
    motif: 'Fleeting Blossoms',
    artwork: 'assets/themes/sakura-mist.svg',
    accent: '#c93e6b',
  },
  {
    id: 'desert-sand',
    name: 'Desert Dune',
    motif: 'Shifting Sands',
    artwork: 'assets/themes/desert-sand.svg',
    accent: '#ba4e20',
  },
  {
    id: 'cosmic-nebula',
    name: 'Cosmic Nebula',
    motif: 'Lunar Phases',
    artwork: 'assets/themes/cosmic-nebula.svg',
    accent: '#c084fc',
  },
]);

const LEGACY_THEME_MAP = Object.freeze({
  pattern0: 'nordic-slate',
  pattern1: 'obsidian',
  pattern2: 'sunset-dusk',
  pattern3: 'minimal-paper',
  pattern4: 'desert-sand',
});

const QUOTES = Object.freeze([
  "It's not the smartest people who achieve success. It's the people who procrastinate less, make fewer excuses, and take action every day toward their goals.",
  'Not making a decision is a decision.',
  'Working hard for the sake of working hard is wasted effort; direct your energy toward what matters.',
  'Happiness is removing pain points, not endlessly chasing pleasure.',
  'Hard choices, easy life. Easy choices, hard life.',
  "It's all about first principles and understanding the fundamentals completely.",
  'It is not the strongest of the species that survives, nor the most intelligent, but the one most responsive to change. — Charles Darwin',
  'How we spend our days is, of course, how we spend our lives. — Annie Dillard',
]);

/**
 * Storage adapter using chrome.storage.local in extension contexts,
 * with a safe localStorage fallback for standalone browser previews.
 */
const storage = {
  hasChromeStorage() {
    return typeof chrome !== 'undefined' && Boolean(chrome.storage && chrome.storage.local);
  },

  async get(keys) {
    if (this.hasChromeStorage()) {
      return chrome.storage.local.get(keys);
    }
    const result = {};
    for (const key of keys) {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        try {
          result[key] = JSON.parse(raw);
        } catch {
          result[key] = raw;
        }
      }
    }
    return result;
  },

  async set(items) {
    if (this.hasChromeStorage()) {
      await chrome.storage.local.set(items);
      return;
    }
    for (const [key, value] of Object.entries(items)) {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  },

  async remove(keys) {
    if (this.hasChromeStorage()) {
      await chrome.storage.local.remove(keys);
      return;
    }
    const list = Array.isArray(keys) ? keys : [keys];
    for (const key of list) {
      window.localStorage.removeItem(key);
    }
  },
};

const state = {
  profile: null,
  mode: 1, // 1 = breakdown, 2 = decimal
  themeId: 'obsidian',
  activeBgSlot: 'a',
  bgTransitionToken: 0,
  quoteIndex: Math.floor(Math.random() * QUOTES.length),
  timerId: null,
  isEditing: false,
};

const els = {};

function cacheElements() {
  els.bgA = document.getElementById('theme-bg-a');
  els.bgB = document.getElementById('theme-bg-b');

  els.formSection = document.getElementById('form-section');
  els.formHeading = document.getElementById('form-heading');
  els.birthForm = document.getElementById('birth-form');
  els.nameInput = document.getElementById('name');
  els.dateInput = document.getElementById('birth-date');
  els.timeInput = document.getElementById('birth-time');
  els.formError = document.getElementById('form-error');
  els.submitBtn = document.getElementById('submit-birth');
  els.cancelEditBtn = document.getElementById('cancel-edit');

  els.ageSection = document.getElementById('age-section');
  els.themeMotif = document.getElementById('theme-motif');
  els.greeting = document.getElementById('greeting');
  els.modeBreakdown = document.getElementById('mode-breakdown');
  els.modeDecimal = document.getElementById('mode-decimal');

  els.years = document.getElementById('years');
  els.days = document.getElementById('days');
  els.seconds = document.getElementById('seconds');
  els.progressBar = document.getElementById('year-progress-bar');
  els.progressFill = document.getElementById('year-progress-fill');
  els.progressPct = document.getElementById('year-progress-pct');
  els.nextBirthday = document.getElementById('next-birthday-countdown');

  els.decimalInt = document.getElementById('decimal-int');
  els.decimalFrac = document.getElementById('decimal-frac');

  els.quoteBtn = document.getElementById('quote-btn');
  els.quoteText = document.getElementById('quote-text');

  els.ageControls = document.getElementById('age-controls');
  els.toggleModeBtn = document.getElementById('toggle-mode-btn');
  els.editProfileBtn = document.getElementById('edit-profile-btn');
  els.resetBtn = document.getElementById('reset-btn');

  els.themePickerBtn = document.getElementById('theme-picker-btn');
  els.currentThemeThumb = document.getElementById('current-theme-thumb');
  els.currentThemeName = document.getElementById('current-theme-name');
  els.randomThemeBtn = document.getElementById('random-theme-btn');
  els.themePanel = document.getElementById('theme-panel');
  els.closeThemePanelBtn = document.getElementById('close-theme-panel');
  els.themeGrid = document.getElementById('theme-grid');

  els.resetDialog = document.getElementById('reset-dialog');
  els.cancelResetBtn = document.getElementById('cancel-reset');
  els.confirmResetBtn = document.getElementById('confirm-reset');
}

/* ==========================================================================
   Date & Age Math (Local Timezone, Leap-Year & DST Accurate)
   ========================================================================== */

function formatTodayLocalISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a YYYY-MM-DD date string and optional HH:MM time string in local time.
 * Returns null if invalid.
 */
function parseLocalBirthParts(birthDateStr, birthTimeStr = '') {
  if (typeof birthDateStr !== 'string') return null;
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDateStr.trim());
  if (!dateMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  let hours = 0;
  let minutes = 0;
  if (typeof birthTimeStr === 'string' && birthTimeStr.trim() !== '') {
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(birthTimeStr.trim());
    if (!timeMatch) return null;
    hours = Number(timeMatch[1]);
    minutes = Number(timeMatch[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  }

  const constructed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(constructed.getTime()) ||
    constructed.getFullYear() !== year ||
    constructed.getMonth() !== month - 1 ||
    constructed.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day, hours, minutes, date: constructed };
}

function makeBirthdayInYear(targetYear, parts) {
  return new Date(targetYear, parts.month - 1, parts.day, parts.hours, parts.minutes, 0, 0);
}

/**
 * Computes exact calendar years, days since last birthday, seconds into current day,
 * year progress fraction, days until next birthday, and precision decimal years.
 */
function computeAgeMetrics(parts, now = new Date()) {
  const nowMs = now.getTime();
  const birthMs = parts.date.getTime();

  if (nowMs <= birthMs) {
    return {
      years: 0,
      days: 0,
      secondsStr: '0.0',
      decimalInt: '0',
      decimalFrac: '.000000000',
      yearProgressPct: 0,
      daysUntilNextBirthday: 365,
      isBirthday: false,
    };
  }

  let years = now.getFullYear() - parts.year;
  let lastBirthday = makeBirthdayInYear(parts.year + years, parts);
  if (lastBirthday.getTime() > nowMs) {
    years -= 1;
    lastBirthday = makeBirthdayInYear(parts.year + years, parts);
  }
  const nextBirthday = makeBirthdayInYear(parts.year + years + 1, parts);

  const lastMs = lastBirthday.getTime();
  const nextMs = nextBirthday.getTime();
  const elapsedThisYearMs = Math.max(0, nowMs - lastMs);
  const totalYearMs = Math.max(1, nextMs - lastMs);

  // Align daily rollover to the user's local birth time (DST-safe)
  let dayAnchor = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    parts.hours,
    parts.minutes,
    0,
    0
  );
  if (dayAnchor.getTime() > nowMs) {
    dayAnchor = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      parts.hours,
      parts.minutes,
      0,
      0
    );
  }

  const anchorUtc = Date.UTC(dayAnchor.getFullYear(), dayAnchor.getMonth(), dayAnchor.getDate());
  const lastBdayUtc = Date.UTC(lastBirthday.getFullYear(), lastBirthday.getMonth(), lastBirthday.getDate());
  const days = Math.max(0, Math.round((anchorUtc - lastBdayUtc) / MS_PER_DAY));

  const remMs = Math.max(0, nowMs - dayAnchor.getTime());
  const wholeSeconds = Math.floor(remMs / 1000);
  const tenths = Math.floor((remMs % 1000) / 100);
  const secondsStr = `${wholeSeconds}.${tenths}`;

  const yearFraction = Math.min(0.999999999, elapsedThisYearMs / totalYearMs);
  const decimalStr = (years + yearFraction).toFixed(9);
  const dotIdx = decimalStr.indexOf('.');

  const msUntilNext = Math.max(0, nextMs - nowMs);
  const daysUntilNextBirthday = Math.ceil(msUntilNext / MS_PER_DAY);

  return {
    years,
    days,
    secondsStr,
    decimalInt: decimalStr.slice(0, dotIdx),
    decimalFrac: decimalStr.slice(dotIdx),
    yearProgressPct: yearFraction * 100,
    daysUntilNextBirthday,
    isBirthday: days === 0,
  };
}

/* ==========================================================================
   Theme Management (10 Illustrated Scenes with Crossfade)
   ========================================================================== */

function getThemeById(themeId) {
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}

function resolveInitialTheme(savedTheme, legacyBg) {
  if (savedTheme && THEMES.some((t) => t.id === savedTheme)) {
    return savedTheme;
  }
  if (legacyBg && LEGACY_THEME_MAP[legacyBg]) {
    return LEGACY_THEME_MAP[legacyBg];
  }
  return THEMES[0].id;
}

function swapBackgroundArtwork(artworkPath, immediate = false) {
  const token = ++state.bgTransitionToken;
  const currentImg = state.activeBgSlot === 'a' ? els.bgA : els.bgB;
  const nextSlot = state.activeBgSlot === 'a' ? 'b' : 'a';
  const nextImg = nextSlot === 'a' ? els.bgA : els.bgB;

  if (currentImg.getAttribute('src') === artworkPath) {
    currentImg.classList.add('is-active');
    nextImg.classList.remove('is-active');
    return;
  }

  if (immediate) {
    currentImg.onload = null;
    currentImg.onerror = null;
    currentImg.setAttribute('src', artworkPath);
    currentImg.classList.add('is-active');
    nextImg.classList.remove('is-active');
    return;
  }

  let finished = false;
  const reveal = () => {
    if (finished || token !== state.bgTransitionToken) return;
    finished = true;
    nextImg.onload = null;
    nextImg.onerror = null;
    nextImg.classList.add('is-active');
    currentImg.classList.remove('is-active');
    state.activeBgSlot = nextSlot;
  };

  nextImg.onload = reveal;
  nextImg.onerror = reveal;
  nextImg.setAttribute('src', artworkPath);
  if (nextImg.complete && nextImg.naturalWidth > 0) {
    reveal();
  }
}

function applyTheme(themeId, { immediate = false } = {}) {
  const theme = getThemeById(themeId);
  state.themeId = theme.id;
  document.documentElement.setAttribute('data-theme', theme.id);
  els.currentThemeName.textContent = theme.name;
  els.currentThemeThumb.setAttribute('src', theme.artwork);
  els.themeMotif.textContent = theme.motif;

  swapBackgroundArtwork(theme.artwork, immediate);

  const cards = els.themeGrid.querySelectorAll('.theme-card');
  for (const card of cards) {
    card.setAttribute('aria-pressed', String(card.dataset.themeId === theme.id));
  }
}

async function selectTheme(themeId) {
  const theme = getThemeById(themeId);
  applyTheme(theme.id);
  try {
    await storage.set({ [STORAGE_KEYS.THEME]: theme.id });
  } catch (err) {
    console.error('Failed to save theme:', err);
  }
}

async function shuffleTheme() {
  const candidates = THEMES.filter((t) => t.id !== state.themeId);
  const next = candidates[Math.floor(Math.random() * candidates.length)];
  await selectTheme(next.id);
}

function buildThemePicker() {
  const fragment = document.createDocumentFragment();
  for (const theme of THEMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-card';
    btn.dataset.themeId = theme.id;
    btn.setAttribute('aria-pressed', String(theme.id === state.themeId));

    const previewBox = document.createElement('span');
    previewBox.className = 'theme-preview-box';

    const previewImg = document.createElement('img');
    previewImg.className = 'theme-preview-img';
    previewImg.src = theme.artwork;
    previewImg.alt = '';
    previewImg.loading = 'lazy';

    const badge = document.createElement('span');
    badge.className = 'theme-active-badge';
    badge.textContent = 'Active';

    previewBox.append(previewImg, badge);

    const info = document.createElement('span');
    info.className = 'theme-card-info';

    const meta = document.createElement('span');
    meta.className = 'theme-meta';

    const nameEl = document.createElement('span');
    nameEl.className = 'theme-name';
    nameEl.textContent = theme.name;

    const tagEl = document.createElement('span');
    tagEl.className = 'theme-tag';
    tagEl.textContent = theme.motif;

    meta.append(nameEl, tagEl);

    const dot = document.createElement('span');
    dot.className = 'theme-accent-dot';
    dot.style.backgroundColor = theme.accent;

    info.append(meta, dot);
    btn.append(previewBox, info);
    btn.addEventListener('click', () => {
      selectTheme(theme.id);
    });

    fragment.appendChild(btn);
  }
  els.themeGrid.replaceChildren(fragment);
}

function setThemePanelOpen(open) {
  els.themePanel.hidden = !open;
  els.themePickerBtn.setAttribute('aria-expanded', String(open));
}

/* ==========================================================================
   Quotes
   ========================================================================== */

function renderQuote() {
  els.quoteText.textContent = `“${QUOTES[state.quoteIndex]}”`;
}

function cycleQuote() {
  state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
  renderQuote();
}

/* ==========================================================================
   Timer & Rendering
   ========================================================================== */

function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function renderTick(parts) {
  const m = computeAgeMetrics(parts);

  if (state.mode === 1) {
    els.years.textContent = String(m.years);
    els.days.textContent = String(m.days);
    els.seconds.textContent = m.secondsStr;

    const pctRounded = m.yearProgressPct.toFixed(1);
    els.progressFill.style.width = `${m.yearProgressPct.toFixed(3)}%`;
    els.progressBar.setAttribute('aria-valuenow', pctRounded);
    els.progressPct.textContent = `${pctRounded}% of year ${m.years + 1}`;
    els.nextBirthday.textContent = m.isBirthday
      ? 'Happy birthday!'
      : `${m.daysUntilNextBirthday} ${m.daysUntilNextBirthday === 1 ? 'day' : 'days'} until next birthday`;
  } else {
    els.decimalInt.textContent = m.decimalInt;
    els.decimalFrac.textContent = m.decimalFrac;
  }
}

function startTimer(parts) {
  stopTimer();
  renderTick(parts);
  if (!document.hidden) {
    state.timerId = setInterval(() => renderTick(parts), TICK_INTERVAL_MS);
  }
}

function updateModeVisibility() {
  const isBreakdown = state.mode === 1;
  els.modeBreakdown.hidden = !isBreakdown;
  els.modeDecimal.hidden = isBreakdown;
  els.toggleModeBtn.textContent = isBreakdown ? 'Decimal view' : 'Breakdown view';
}

function showAgeView() {
  if (!state.profile) {
    showFormView(false);
    return;
  }

  const parts = parseLocalBirthParts(state.profile.birthDate, state.profile.birthTime);
  if (!parts) {
    showFormView(false);
    return;
  }

  state.isEditing = false;
  els.formSection.hidden = true;
  els.ageSection.hidden = false;
  els.ageControls.hidden = false;

  els.greeting.textContent = `Tick tack, ${state.profile.name}`;
  updateModeVisibility();
  renderQuote();
  startTimer(parts);
}

function showFormView(editing = false) {
  stopTimer();
  state.isEditing = editing;

  els.ageSection.hidden = true;
  els.ageControls.hidden = true;
  els.formSection.hidden = false;
  els.formError.hidden = true;
  els.formError.textContent = '';

  els.dateInput.max = formatTodayLocalISO();
  els.dateInput.min = '1900-01-01';

  if (editing && state.profile) {
    els.formHeading.textContent = 'Update your details';
    els.submitBtn.textContent = 'Save changes';
    els.cancelEditBtn.hidden = false;
    els.nameInput.value = state.profile.name || '';
    els.dateInput.value = state.profile.birthDate || '';
    els.timeInput.value = state.profile.birthTime || '';
  } else {
    els.formHeading.textContent = 'Begin your live counter';
    els.submitBtn.textContent = 'Start counter';
    els.cancelEditBtn.hidden = true;
    els.birthForm.reset();
  }

  els.nameInput.focus();
}

function showFormError(message) {
  els.formError.textContent = message;
  els.formError.hidden = false;
}

/* ==========================================================================
   Event Handlers
   ========================================================================== */

async function handleFormSubmit(event) {
  event.preventDefault();

  const name = els.nameInput.value.trim();
  const birthDate = els.dateInput.value.trim();
  const birthTime = els.timeInput.value.trim();

  if (!name) {
    showFormError('Please enter your name.');
    els.nameInput.focus();
    return;
  }

  if (!birthDate) {
    showFormError('Please enter your birth date.');
    els.dateInput.focus();
    return;
  }

  const parts = parseLocalBirthParts(birthDate, birthTime);
  if (!parts) {
    showFormError('Please enter a valid calendar date and time.');
    els.dateInput.focus();
    return;
  }

  if (parts.year < 1900) {
    showFormError('Birth year must be 1900 or later.');
    els.dateInput.focus();
    return;
  }

  if (parts.date.getTime() > Date.now()) {
    showFormError('Birth date and time cannot be in the future.');
    els.dateInput.focus();
    return;
  }

  const profile = {
    name,
    birthDate,
    birthTime,
  };

  state.profile = profile;
  try {
    await storage.set({
      [STORAGE_KEYS.PROFILE]: profile,
      [STORAGE_KEYS.MODE]: state.mode,
      [STORAGE_KEYS.THEME]: state.themeId,
    });
  } catch (err) {
    console.error('Failed to save profile:', err);
    showFormError('Could not save your details. Please try again.');
    return;
  }

  showAgeView();
}

async function handleToggleMode() {
  if (!state.profile) return;
  state.mode = state.mode === 1 ? 2 : 1;
  updateModeVisibility();

  const parts = parseLocalBirthParts(state.profile.birthDate, state.profile.birthTime);
  if (parts) {
    renderTick(parts);
  }

  try {
    await storage.set({ [STORAGE_KEYS.MODE]: state.mode });
  } catch (err) {
    console.error('Failed to save display mode:', err);
  }
}

async function handleConfirmReset() {
  stopTimer();
  state.profile = null;
  if (els.resetDialog.open) {
    els.resetDialog.close();
  }
  try {
    await storage.remove([STORAGE_KEYS.PROFILE]);
  } catch (err) {
    console.error('Failed to clear profile:', err);
  }
  showFormView(false);
}

function handleKeydown(event) {
  if (event.key === 'Escape' && !els.themePanel.hidden) {
    setThemePanelOpen(false);
    els.themePickerBtn.focus();
    return;
  }

  const tag = event.target?.tagName;
  if (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    els.resetDialog.open
  ) {
    return;
  }

  if (event.key === 'r' || event.key === 'R') {
    shuffleTheme();
  } else if ((event.key === 't' || event.key === 'T') && state.profile && !state.isEditing) {
    handleToggleMode();
  }
}

function handleDocumentClick(event) {
  if (els.themePanel.hidden) return;
  if (
    !els.themePanel.contains(event.target) &&
    !els.themePickerBtn.contains(event.target)
  ) {
    setThemePanelOpen(false);
  }
}

function handleVisibilityChange() {
  if (!state.profile || state.isEditing) return;
  const parts = parseLocalBirthParts(state.profile.birthDate, state.profile.birthTime);
  if (!parts) return;

  if (document.hidden) {
    stopTimer();
  } else {
    startTimer(parts);
  }
}

function subscribeStorageChanges() {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.onChanged) {
    return;
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    if (changes[STORAGE_KEYS.THEME]) {
      const nextTheme = changes[STORAGE_KEYS.THEME].newValue;
      if (nextTheme) applyTheme(nextTheme);
    }

    if (changes[STORAGE_KEYS.MODE]) {
      const nextMode = changes[STORAGE_KEYS.MODE].newValue === 2 ? 2 : 1;
      if (nextMode !== state.mode) {
        state.mode = nextMode;
        if (state.profile && !state.isEditing) {
          updateModeVisibility();
          const parts = parseLocalBirthParts(state.profile.birthDate, state.profile.birthTime);
          if (parts) renderTick(parts);
        }
      }
    }

    if (changes[STORAGE_KEYS.PROFILE]) {
      state.profile = changes[STORAGE_KEYS.PROFILE].newValue || null;
      if (state.profile) {
        showAgeView();
      } else {
        showFormView(false);
      }
    }
  });
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */

async function init() {
  cacheElements();
  buildThemePicker();

  els.birthForm.addEventListener('submit', handleFormSubmit);
  els.cancelEditBtn.addEventListener('click', () => showAgeView());
  els.toggleModeBtn.addEventListener('click', handleToggleMode);
  els.editProfileBtn.addEventListener('click', () => showFormView(true));
  els.resetBtn.addEventListener('click', () => els.resetDialog.showModal());
  els.cancelResetBtn.addEventListener('click', () => els.resetDialog.close());
  els.confirmResetBtn.addEventListener('click', handleConfirmReset);
  els.quoteBtn.addEventListener('click', cycleQuote);

  els.themePickerBtn.addEventListener('click', () => {
    setThemePanelOpen(els.themePanel.hidden);
  });
  els.closeThemePanelBtn.addEventListener('click', () => {
    setThemePanelOpen(false);
    els.themePickerBtn.focus();
  });
  els.randomThemeBtn.addEventListener('click', shuffleTheme);

  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  subscribeStorageChanges();

  try {
    const saved = await storage.get([
      STORAGE_KEYS.PROFILE,
      STORAGE_KEYS.MODE,
      STORAGE_KEYS.THEME,
      STORAGE_KEYS.LEGACY_BG,
    ]);

    const initialTheme = resolveInitialTheme(
      saved[STORAGE_KEYS.THEME],
      saved[STORAGE_KEYS.LEGACY_BG]
    );
    applyTheme(initialTheme, { immediate: true });

    state.mode = saved[STORAGE_KEYS.MODE] === 2 ? 2 : 1;

    if (saved[STORAGE_KEYS.PROFILE] && saved[STORAGE_KEYS.PROFILE].birthDate) {
      state.profile = saved[STORAGE_KEYS.PROFILE];
      showAgeView();
    } else {
      showFormView(false);
    }
  } catch (err) {
    console.error('Failed to initialize Existence:', err);
    applyTheme(THEMES[0].id, { immediate: true });
    showFormView(false);
  }
}

document.addEventListener('DOMContentLoaded', init);
