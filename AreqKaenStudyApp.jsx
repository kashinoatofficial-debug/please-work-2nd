import { useState, useEffect, useCallback } from "react";

// ─── CONSTANTS ───────────────────────────────────────────────────────────────
const SUBJECTS = ["Chemistry", "Physics", "Maths", "Biology", "English", "History", "Geography"];
const SUB_SUBJECTS = {
  Chemistry: ["Organic", "Inorganic", "Physical"],
  Physics: ["Mechanics", "Optics", "Electricity", "Thermodynamics", "Modern Physics"],
  Maths: ["Calculus", "Algebra", "Trigonometry", "Coordinate Geometry", "Statistics"],
  Biology: ["Botany", "Zoology", "Genetics", "Ecology"],
  English: ["Grammar", "Literature", "Writing"],
  History: ["Ancient", "Medieval", "Modern"],
  Geography: ["Physical", "Human", "Indian"],
};

// Card accent colors — used for left border tinting and glow
const CARD_COLORS = ["#2563eb", "#8b5cf6", "#16a34a", "#ca8a04", "#dc2626", "#0891b2"];

const CHAPTER_CHECKLIST = {
  NOTES: {
    weight: 30,
    items: [
      { id: "rough_notes", label: "Lecture rough notes" },
      { id: "short_notes", label: "Short notes with re-notes" },
    ],
  },
  "QUESTION PRACTICE": {
    weight: 30,
    items: [
      { id: "dpp", label: "Questions with DPP" },
      { id: "modules", label: "Modules" },
      { id: "ncert", label: "Help book & NCERT" },
    ],
  },
  REVISION: {
    weight: 25,
    items: [
      { id: "revise_notes", label: "Revise notes" },
      { id: "revise_summary", label: "Revise with summary" },
      { id: "cheat_sheet", label: "Lecture cheat sheet" },
    ],
  },
  TESTING: {
    weight: 15,
    items: [{ id: "test_batch", label: "Test by the batch" }],
  },
};

// Spaced rep intervals in days after each quality rating
const NEXT_INTERVAL = { nailed: 5, decent: 3, struggled: 1 };

// ─── STORAGE HELPERS ─────────────────────────────────────────────────────────
const STORAGE_KEY = "areqkaen_v2";
const saveData = (data) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
};
const loadData = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};

const makeEmptyChecks = () => {
  const checks = {};
  Object.values(CHAPTER_CHECKLIST).forEach(g => g.items.forEach(i => { checks[i.id] = false; }));
  return checks;
};

const defaultState = () => ({
  chapters: [
    {
      id: "ch1",
      name: "Carbon & Isotopes",
      subject: "Chemistry",
      subSubject: "Organic",
      colorIndex: 0,
      chapterNum: "Ch. 3",
      bookName: "Atomic Structure",
      checks: { rough_notes: true, short_notes: true, dpp: true, modules: false, ncert: false, revise_notes: false, revise_summary: false, cheat_sheet: false, test_batch: false },
      retentionLog: [{ day: 1, retention: 80 }, { day: 2, retention: 72 }, { day: 3, retention: 82 }, { day: 4, retention: 79 }, { day: 5, retention: 82 }],
      currentRetention: 82,
      revisionDueAt: null,
      lastRevised: Date.now() - 2 * 86400000,
      revisionHistory: [],
      createdAt: Date.now() - 5 * 86400000,
    },
    {
      id: "ch2",
      name: "Laws of Motion",
      subject: "Physics",
      subSubject: "Mechanics",
      colorIndex: 4,
      chapterNum: "Ch. 5",
      bookName: "Newton's Laws",
      checks: { rough_notes: true, short_notes: true, dpp: false, modules: false, ncert: false, revise_notes: false, revise_summary: false, cheat_sheet: false, test_batch: false },
      retentionLog: [{ day: 1, retention: 80 }, { day: 2, retention: 60 }, { day: 3, retention: 40 }],
      currentRetention: 40,
      revisionDueAt: Date.now() - 86400000, // overdue by 1 day
      lastRevised: null,
      revisionHistory: [],
      createdAt: Date.now() - 3 * 86400000,
    },
    {
      id: "ch3",
      name: "Integration Basics",
      subject: "Maths",
      subSubject: "Calculus",
      colorIndex: 2,
      chapterNum: "Ch. 7",
      bookName: "Integral Calculus",
      checks: { rough_notes: true, short_notes: true, dpp: true, modules: false, ncert: false, revise_notes: false, revise_summary: false, cheat_sheet: false, test_batch: false },
      retentionLog: [{ day: 1, retention: 80 }, { day: 2, retention: 65 }, { day: 3, retention: 50 }, { day: 4, retention: 40 }, { day: 5, retention: 35 }, { day: 6, retention: 31 }],
      currentRetention: 31,
      revisionDueAt: Date.now() - 2 * 86400000, // overdue
      lastRevised: null,
      revisionHistory: [],
      createdAt: Date.now() - 7 * 86400000,
    },
  ],
  userName: "Kaen",
  totalChaptersTarget: 30,
});

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const calcProgress = (checks) => {
  let total = 0;
  Object.entries(CHAPTER_CHECKLIST).forEach(([, group]) => {
    const done = group.items.filter((i) => checks[i.id]).length;
    total += (done / group.items.length) * group.weight;
  });
  return Math.round(total);
};

const getZone = (retention) => {
  if (retention >= 80) return "green";
  if (retention >= 50) return "yellow";
  return "red";
};

const isRevisionDue = (ch) => {
  if (!ch.revisionDueAt) return false;
  return Date.now() >= ch.revisionDueAt;
};

const getRevisionDayLabel = (ch) => {
  if (!ch.revisionDueAt) return null;
  const daysSince = Math.round((Date.now() - ch.createdAt) / 86400000);
  return `Day ${daysSince}`;
};

// ─── CSS ─────────────────────────────────────────────────────────────────────
const css = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg-grad: linear-gradient(160deg, #07080f 0%, #0a0d1a 50%, #080a14 100%);
    --bg-solid: #07080f;
    --bg-sheet: #090b15;
    --bg-input: #0c0e1c;
    --card-bg: linear-gradient(145deg, rgba(10,22,50,0.97), rgba(8,14,32,0.99));
    --card-border: 0.5px solid rgba(77,143,255,0.22);
    --card-shadow: 0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(77,143,255,0.1);
    --glass-bg: rgba(255,255,255,0.04);
    --glass-border: 0.5px solid rgba(255,255,255,0.09);
    --glass-blur: blur(24px);
    --nav-bg: rgba(255,255,255,0.03);
    --accent-grad: linear-gradient(135deg, #0a3d8f, #4d8fff);
    --accent-dark: #0a3d8f;
    --accent: #2563eb;
    --accent-light: #4d8fff;
    --silver: #b8c8e0;
    --silver-dim: #4e6280;
    --white: #e8eeff;
    --red: #e05050;
    --yellow: #e0a030;
    --green: #30c060;
    --font: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif;
    --radius-card: 20px;
    --radius-stat: 16px;
    --radius-btn: 14px;
    --radius-sm: 10px;
    --glow: 0 0 24px rgba(77,143,255,0.18);
    --glow-strong: 0 0 36px rgba(77,143,255,0.28);
  }

  html, body {
    background: var(--bg-solid);
    color: var(--white);
    font-family: var(--font);
    overflow: hidden;
    height: 100%;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  .app {
    max-width: 420px;
    margin: 0 auto;
    height: 100vh;
    background: var(--bg-grad);
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  /* ── AMBIENT BACKGROUND ORBS ── */
  .app::before {
    content: '';
    position: absolute;
    top: -80px;
    left: -60px;
    width: 280px;
    height: 280px;
    background: radial-gradient(circle, rgba(77,143,255,0.12) 0%, transparent 70%);
    filter: blur(40px);
    pointer-events: none;
    z-index: 0;
  }
  .app::after {
    content: '';
    position: absolute;
    bottom: 80px;
    right: -60px;
    width: 240px;
    height: 240px;
    background: radial-gradient(circle, rgba(77,143,255,0.09) 0%, transparent 70%);
    filter: blur(40px);
    pointer-events: none;
    z-index: 0;
  }

  /* ── SCROLL AREA ── */
  .screen-scroll {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding-bottom: 20px;
    scrollbar-width: none;
    position: relative;
    z-index: 1;
  }
  .screen-scroll::-webkit-scrollbar { display: none; }

  /* ── NAV BAR ── */
  .nav {
    flex-shrink: 0;
    background: var(--nav-bg);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border-top: var(--glass-border);
    display: flex;
    height: 68px;
    position: relative;
    z-index: 10;
  }
  .nav-item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    cursor: pointer;
    color: var(--silver-dim);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    transition: color 0.2s;
    border: none;
    background: none;
    padding: 0;
    font-family: var(--font);
  }
  .nav-item.active { color: var(--accent-light); }
  .nav-item svg { width: 20px; height: 20px; }

  /* ── HEADER / TOPBAR ── */
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px 10px;
    flex-shrink: 0;
    background: var(--nav-bg);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border-bottom: var(--glass-border);
    position: relative;
    z-index: 10;
  }
  .logo {
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--white);
  }
  .logo span { color: var(--accent-light); }
  .avatar {
    width: 34px; height: 34px;
    background: var(--accent-grad);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 12px; font-weight: 700; color: white;
    box-shadow: var(--glow);
    cursor: pointer;
    flex-shrink: 0;
  }

  /* ── HOME HERO ── */
  .home-hero {
    padding: 20px 20px 18px;
    margin-bottom: 16px;
  }
  .hero-date {
    font-size: 10px;
    color: var(--silver-dim);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    margin-bottom: 6px;
    font-weight: 500;
  }
  .hero-sub { font-size: 15px; color: var(--silver); margin-bottom: 0; font-weight: 400; }
  .hero-name {
    font-size: 48px;
    font-weight: 800;
    color: var(--accent-light);
    line-height: 1.0;
    margin-bottom: 10px;
    letter-spacing: -0.02em;
  }
  .hero-meta { display: flex; gap: 8px; align-items: center; font-size: 13px; flex-wrap: wrap; }
  .hero-due { color: var(--red); font-weight: 600; }
  .hero-remaining { color: var(--silver-dim); }

  /* ── STATS ROW ── */
  .stats-row {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 10px;
    padding: 0 20px 18px;
  }
  .stat-card {
    background: var(--glass-bg);
    border: var(--glass-border);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border-radius: var(--radius-stat);
    padding: 14px 10px;
    text-align: center;
    position: relative;
    overflow: hidden;
  }
  /* shimmer on stat cards */
  .stat-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.05), transparent);
    pointer-events: none;
  }
  .stat-num {
    font-size: 30px;
    font-weight: 800;
    line-height: 1;
    color: var(--white);
    letter-spacing: -0.02em;
  }
  .stat-num.accent { color: var(--accent-light); }
  .stat-num.red { color: var(--red); }
  .stat-label { font-size: 9px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--silver-dim); margin-top: 4px; font-weight: 500; }

  /* ── SECTION HEADER ── */
  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 20px 12px;
  }
  .section-title {
    font-size: 10px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--silver-dim);
    font-weight: 600;
  }
  .add-btn {
    width: 30px; height: 30px;
    background: var(--accent-grad);
    border-radius: 50%;
    border: none; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    color: white; font-size: 18px; line-height: 1;
    box-shadow: var(--glow);
    transition: transform 0.15s, box-shadow 0.15s;
  }
  .add-btn:hover { transform: scale(1.1); box-shadow: var(--glow-strong); }

  /* ── CHAPTER CARDS ── */
  .chapters-list { padding: 0 20px; display: flex; flex-direction: column; gap: 10px; }

  .chapter-card {
    background: var(--card-bg);
    border: var(--card-border);
    box-shadow: var(--card-shadow);
    border-radius: var(--radius-card);
    padding: 14px 16px;
    cursor: pointer;
    transition: box-shadow 0.2s, transform 0.15s;
    position: relative;
    overflow: hidden;
  }
  .chapter-card:hover {
    box-shadow: var(--card-shadow), var(--glow);
    transform: translateY(-1px);
  }
  /* shimmer */
  .chapter-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.05), transparent);
    pointer-events: none;
    border-radius: var(--radius-card) var(--radius-card) 0 0;
    z-index: 0;
  }
  /* glow orb */
  .chapter-card::after {
    content: '';
    position: absolute;
    top: -40px; right: -40px;
    width: 120px; height: 120px;
    background: radial-gradient(circle, rgba(77,143,255,0.18), transparent 70%);
    filter: blur(20px);
    pointer-events: none;
    z-index: 0;
  }
  .chapter-card > * { position: relative; z-index: 1; }
  .chapter-card .card-color-bar {
    position: absolute;
    top: 0; left: 0; bottom: 0;
    width: 3px;
    border-radius: 20px 0 0 20px;
    z-index: 2;
  }

  .card-inner { padding-left: 8px; }
  .card-eyebrow {
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--accent-light);
    margin-bottom: 3px;
    font-weight: 500;
  }
  .card-title-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1px; }
  .card-title { font-size: 17px; font-weight: 700; color: var(--white); line-height: 1.2; letter-spacing: -0.01em; }
  .card-pct {
    font-size: 12px;
    font-weight: 700;
    background: rgba(77,143,255,0.12);
    border: 0.5px solid rgba(77,143,255,0.3);
    border-radius: 6px;
    padding: 2px 8px;
    color: var(--accent-light);
    white-space: nowrap;
    margin-left: 10px;
    flex-shrink: 0;
  }
  .card-pct.red { background: rgba(224,80,80,0.12); border-color: rgba(224,80,80,0.3); color: var(--red); }
  .card-pct.yellow { background: rgba(224,160,48,0.12); border-color: rgba(224,160,48,0.3); color: var(--yellow); }
  .card-sub { font-size: 11px; color: var(--silver-dim); margin-bottom: 10px; }

  .progress-bar-track {
    height: 2px;
    background: rgba(255,255,255,0.06);
    border-radius: 2px;
    margin-bottom: 10px;
    overflow: hidden;
  }
  .progress-bar-fill {
    height: 100%;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--accent-dark), var(--accent-light));
    transition: width 0.5s ease;
  }

  .card-checks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
  }
  .check-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--silver-dim);
    cursor: pointer;
    user-select: none;
    transition: color 0.15s;
    padding: 2px 0;
  }
  .check-item.done { color: var(--silver); }
  .check-box {
    width: 15px; height: 15px;
    border-radius: 4px;
    border: 1px solid rgba(255,255,255,0.16);
    background: rgba(255,255,255,0.03);
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
    transition: all 0.15s;
  }
  .check-box.checked { background: var(--accent); border-color: var(--accent); }
  .check-box svg { width: 9px; height: 9px; }

  .revision-dot {
    width: 7px; height: 7px;
    border-radius: 50%;
    background: var(--red);
    box-shadow: 0 0 8px rgba(224,80,80,0.7);
    position: absolute;
    top: 14px; right: 14px;
    animation: pulse 2s infinite;
    z-index: 3;
  }
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.5; transform: scale(0.85); }
  }

  /* ── REMAINING SECTION ── */
  .remaining-section {
    margin: 16px 20px 0;
    background: var(--card-bg);
    border: var(--card-border);
    box-shadow: var(--card-shadow);
    border-radius: var(--radius-card);
    padding: 14px 16px;
    display: flex;
    gap: 14px;
    align-items: flex-start;
    position: relative;
    overflow: hidden;
  }
  .remaining-section::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.05), transparent);
    pointer-events: none;
    border-radius: var(--radius-card) var(--radius-card) 0 0;
  }
  .remaining-section::after {
    content: '';
    position: absolute;
    top: -40px; right: -40px;
    width: 120px; height: 120px;
    background: radial-gradient(circle, rgba(77,143,255,0.18), transparent 70%);
    filter: blur(20px);
    pointer-events: none;
  }
  .remaining-section > * { position: relative; z-index: 1; }
  .circle-counter {
    position: relative;
    width: 68px; height: 68px;
    flex-shrink: 0;
  }
  .circle-num {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 1px;
  }
  .circle-num-val { font-size: 22px; font-weight: 800; line-height: 1; color: var(--white); letter-spacing: -0.02em; }
  .circle-num-lbl { font-size: 8px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--silver-dim); font-weight: 500; }

  .remaining-info { flex: 1; min-width: 0; }
  .remaining-title { font-size: 15px; font-weight: 700; color: var(--white); margin-bottom: 3px; letter-spacing: -0.01em; }
  .remaining-desc { font-size: 11px; color: var(--silver-dim); margin-bottom: 8px; }
  .revision-pills { display: flex; flex-wrap: wrap; gap: 5px; }
  .pill {
    font-size: 10px;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 20px;
    background: rgba(224,80,80,0.1);
    border: 0.5px solid rgba(224,80,80,0.32);
    color: var(--red);
    cursor: pointer;
    transition: opacity 0.15s;
  }
  .pill:hover { opacity: 0.8; }
  .pill.yellow { background: rgba(224,160,48,0.1); border-color: rgba(224,160,48,0.32); color: var(--yellow); }
  .pill.blue { background: rgba(77,143,255,0.1); border-color: rgba(77,143,255,0.32); color: var(--accent-light); }

  /* ── BOTTOM SHEET ── */
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.7);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    z-index: 200;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    animation: fadeIn 0.18s ease;
  }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

  .bottom-sheet {
    width: 100%;
    max-width: 420px;
    background: linear-gradient(180deg, #0c0f1e, #08090f);
    border-radius: 24px 24px 0 0;
    border-top: var(--card-border);
    box-shadow: 0 -8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(77,143,255,0.12);
    padding: 10px 20px 36px;
    animation: slideUp 0.28s cubic-bezier(0.32, 0.72, 0, 1);
    max-height: 88vh;
    overflow-y: auto;
    scrollbar-width: none;
  }
  .bottom-sheet::-webkit-scrollbar { display: none; }
  @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }

  .sheet-handle {
    width: 34px; height: 4px;
    background: rgba(255,255,255,0.1);
    border-radius: 2px;
    margin: 0 auto 14px;
  }
  .sheet-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 18px;
  }
  .sheet-title { font-size: 19px; font-weight: 700; color: var(--white); letter-spacing: -0.02em; }
  .cancel-btn {
    background: rgba(255,255,255,0.05);
    border: 0.5px solid rgba(255,255,255,0.12);
    border-radius: var(--radius-btn);
    padding: 5px 12px;
    color: var(--silver);
    font-size: 13px;
    cursor: pointer;
    font-family: var(--font);
    transition: background 0.15s;
  }
  .cancel-btn:hover { background: rgba(255,255,255,0.08); }

  .field-group { margin-bottom: 16px; }
  .field-label { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--silver-dim); margin-bottom: 6px; font-weight: 600; }
  .field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

  .text-input {
    width: 100%;
    background: var(--bg-input);
    border: 0.5px solid rgba(77,143,255,0.18);
    border-radius: var(--radius-btn);
    padding: 11px 13px;
    color: var(--white);
    font-size: 14px;
    font-family: var(--font);
    outline: none;
    transition: border-color 0.2s;
  }
  .text-input:focus { border-color: rgba(77,143,255,0.5); }
  .text-input::placeholder { color: var(--silver-dim); opacity: 0.7; }

  .select-input {
    width: 100%;
    background: var(--bg-input);
    border: 0.5px solid rgba(77,143,255,0.18);
    border-radius: var(--radius-btn);
    padding: 11px 32px 11px 13px;
    color: var(--white);
    font-size: 13px;
    font-family: var(--font);
    outline: none;
    appearance: none;
    cursor: pointer;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='7' viewBox='0 0 11 7'%3E%3Cpath d='M1 1l4.5 4.5L10 1' stroke='%234e6280' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 11px center;
    transition: border-color 0.2s;
  }
  .select-input:focus { border-color: rgba(77,143,255,0.5); }
  .select-input option { background: #0c0f1e; }

  .color-swatches { display: flex; gap: 9px; flex-wrap: wrap; }
  .swatch {
    width: 48px; height: 38px;
    border-radius: 9px;
    cursor: pointer;
    border: 2px solid transparent;
    transition: transform 0.15s, border-color 0.15s;
    position: relative;
  }
  .swatch:hover { transform: scale(1.08); }
  .swatch.selected { border-color: rgba(255,255,255,0.9); }
  .swatch.selected::after {
    content: '';
    position: absolute;
    top: 50%; left: 50%;
    transform: translate(-50%,-50%);
    width: 8px; height: 8px;
    border-radius: 50%;
    background: white;
  }

  .create-btn {
    width: 100%;
    padding: 15px;
    background: var(--accent-grad);
    border: none;
    border-radius: var(--radius-btn);
    color: white;
    font-size: 15px;
    font-weight: 600;
    font-family: var(--font);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: opacity 0.2s, transform 0.15s;
    box-shadow: var(--glow);
    margin-top: 6px;
  }
  .create-btn:hover { opacity: 0.9; transform: translateY(-1px); }
  .create-btn:active { transform: translateY(0); }
  .create-btn:disabled { opacity: 0.35; cursor: not-allowed; transform: none; }

  /* ── CURVE SCREEN ── */
  .curve-screen { padding: 0 20px 20px; }
  .curve-heading { font-size: 10px; letter-spacing: 0.15em; text-transform: uppercase; color: var(--silver-dim); font-weight: 600; margin-bottom: 12px; }
  .zone-counters {
    display: flex;
    gap: 9px;
    margin-bottom: 18px;
  }
  .zone-badge {
    flex: 1;
    background: var(--glass-bg);
    border: var(--glass-border);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border-radius: var(--radius-stat);
    padding: 10px 8px;
    text-align: center;
    position: relative;
    overflow: hidden;
  }
  .zone-badge::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.05), transparent);
    pointer-events: none;
  }
  .zone-badge.green { border-color: rgba(48,192,96,0.22); }
  .zone-badge.yellow { border-color: rgba(224,160,48,0.22); }
  .zone-badge.red-z { border-color: rgba(224,80,80,0.22); }
  .zone-num { font-size: 26px; font-weight: 800; line-height: 1; letter-spacing: -0.02em; }
  .zone-num.green { color: var(--green); }
  .zone-num.yellow { color: var(--yellow); }
  .zone-num.red { color: var(--red); }
  .zone-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--silver-dim); margin-top: 2px; font-weight: 500; }

  .curve-cards { display: flex; flex-direction: column; gap: 10px; }
  .curve-card {
    background: var(--card-bg);
    border: var(--card-border);
    box-shadow: var(--card-shadow);
    border-radius: var(--radius-card);
    padding: 12px 14px;
    cursor: pointer;
    transition: box-shadow 0.2s, transform 0.15s;
    position: relative;
    overflow: hidden;
  }
  .curve-card:hover { box-shadow: var(--card-shadow), var(--glow); transform: translateY(-1px); }
  .curve-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.05), transparent);
    pointer-events: none;
    border-radius: var(--radius-card) var(--radius-card) 0 0;
    z-index: 0;
  }
  .curve-card::after {
    content: '';
    position: absolute;
    top: -40px; right: -40px;
    width: 120px; height: 120px;
    background: radial-gradient(circle, rgba(77,143,255,0.18), transparent 70%);
    filter: blur(20px);
    pointer-events: none;
    z-index: 0;
  }
  .curve-card > * { position: relative; z-index: 1; }
  .curve-card .card-color-bar {
    position: absolute;
    top: 0; left: 0; bottom: 0;
    width: 3px;
    z-index: 2;
  }
  .curve-card-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
  .curve-card-info .eyebrow { font-size: 9px; color: var(--silver-dim); letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 2px; font-weight: 500; }
  .curve-card-info .name { font-size: 15px; font-weight: 700; color: var(--white); letter-spacing: -0.01em; }
  .retention-badge {
    font-size: 12px;
    font-weight: 700;
    padding: 2px 9px;
    border-radius: 6px;
    white-space: nowrap;
    margin-left: 8px;
    flex-shrink: 0;
  }
  .retention-badge.green { background: rgba(48,192,96,0.12); color: var(--green); border: 0.5px solid rgba(48,192,96,0.3); }
  .retention-badge.yellow { background: rgba(224,160,48,0.12); color: var(--yellow); border: 0.5px solid rgba(224,160,48,0.3); }
  .retention-badge.red { background: rgba(224,80,80,0.12); color: var(--red); border: 0.5px solid rgba(224,80,80,0.3); }

  .mini-curve-graph { height: 32px; width: 100%; display: block; }

  /* ── REVISION POPUP ── */
  .popup-sheet {
    background: linear-gradient(180deg, #0c0f1e, #08090f);
    border-radius: 24px 24px 0 0;
    border-top: var(--card-border);
    box-shadow: 0 -8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(77,143,255,0.12);
    padding: 10px 20px 40px;
    width: 100%;
    max-width: 420px;
    animation: slideUp 0.28s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .popup-title { font-size: 19px; font-weight: 700; color: var(--white); margin-bottom: 2px; letter-spacing: -0.02em; }
  .popup-meta { font-size: 11px; color: var(--silver-dim); margin-bottom: 14px; }

  .full-curve-wrap {
    background: rgba(255,255,255,0.03);
    border: 0.5px solid rgba(77,143,255,0.12);
    border-radius: 12px;
    padding: 8px 10px 4px;
    margin-bottom: 18px;
  }

  .revision-question { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--silver-dim); font-weight: 600; margin-bottom: 9px; }
  .revision-options { display: flex; flex-direction: column; gap: 7px; }
  .rev-option {
    background: var(--card-bg);
    border: var(--card-border);
    box-shadow: 0 4px 16px rgba(0,0,0,0.3), inset 0 1px 0 rgba(77,143,255,0.08);
    border-radius: var(--radius-btn);
    padding: 13px 14px;
    cursor: pointer;
    transition: box-shadow 0.15s, transform 0.1s;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-left-width: 3px;
    position: relative;
    overflow: hidden;
  }
  .rev-option::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.04), transparent);
    pointer-events: none;
  }
  .rev-option > * { position: relative; z-index: 1; }
  .rev-option:hover { box-shadow: var(--card-shadow), var(--glow); transform: translateY(-1px); }
  .rev-option.nailed { border-left-color: var(--green); }
  .rev-option.decent { border-left-color: var(--yellow); }
  .rev-option.struggled { border-left-color: var(--red); }
  .rev-option .opt-title { font-size: 14px; font-weight: 600; }
  .rev-option .opt-sub { font-size: 11px; color: var(--silver-dim); margin-top: 2px; }
  .opt-title.green { color: var(--green); }
  .opt-title.yellow { color: var(--yellow); }
  .opt-title.red { color: var(--red); }
  .rev-arrow { color: var(--silver-dim); font-size: 18px; flex-shrink: 0; margin-left: 10px; }

  /* ── CHAPTER DETAIL ── */
  .detail-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.7);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    z-index: 150;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: none;
    display: flex;
    flex-direction: column;
    animation: fadeIn 0.18s ease;
  }
  .detail-overlay::-webkit-scrollbar { display: none; }
  .detail-card {
    width: 100%;
    max-width: 420px;
    margin: auto auto 0;
    background: linear-gradient(180deg, #0c0f1e, #08090f);
    border-radius: 24px 24px 0 0;
    border-top: var(--card-border);
    box-shadow: 0 -8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(77,143,255,0.12);
    padding: 14px 20px 60px;
    min-height: 75vh;
    animation: slideUp 0.28s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .detail-eyebrow { font-size: 10px; color: var(--accent-light); letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 4px; font-weight: 500; }
  .detail-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
  .detail-title-block { flex: 1; min-width: 0; }
  .detail-title { font-size: 22px; font-weight: 800; color: var(--white); line-height: 1.2; letter-spacing: -0.02em; }
  .detail-sub { font-size: 12px; color: var(--silver-dim); margin-top: 2px; }
  .close-btn {
    width: 30px; height: 30px;
    background: rgba(255,255,255,0.06);
    border-radius: 50%;
    border: 0.5px solid rgba(255,255,255,0.12);
    color: var(--silver);
    font-size: 14px;
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
    margin-left: 12px;
    transition: background 0.15s;
  }
  .close-btn:hover { background: rgba(255,255,255,0.1); }

  .detail-charts { display: grid; grid-template-columns: auto 1fr; gap: 12px; margin-bottom: 18px; align-items: start; }
  .donut-wrap { display: flex; flex-direction: column; align-items: center; gap: 7px; }
  .donut-legend { display: flex; flex-direction: column; gap: 4px; }
  .legend-item { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--silver-dim); }
  .legend-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }

  .retention-chart-wrap {
    background: rgba(255,255,255,0.03);
    border: 0.5px solid rgba(77,143,255,0.12);
    border-radius: 12px;
    padding: 10px 10px 6px;
    display: flex;
    flex-direction: column;
  }
  .chart-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; }
  .chart-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--silver-dim); font-weight: 600; }
  .chart-pct { font-size: 18px; font-weight: 800; color: var(--accent-light); letter-spacing: -0.02em; }
  .chart-axis { display: flex; justify-content: space-between; margin-top: 4px; }
  .chart-axis-lbl { font-size: 9px; color: var(--silver-dim); }

  .checklist-section-title {
    font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase;
    color: var(--silver-dim); font-weight: 600; margin-bottom: 12px;
  }
  .checklist-group { margin-bottom: 14px; }
  .group-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; }
  .group-name { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--silver-dim); font-weight: 600; }
  .group-weight { font-size: 11px; color: var(--accent-light); font-weight: 700; }
  .group-items { display: flex; flex-direction: column; gap: 6px; }
  .checklist-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    background: var(--card-bg);
    border: var(--card-border);
    border-radius: var(--radius-btn);
    cursor: pointer;
    transition: box-shadow 0.15s;
    font-size: 13px;
    color: var(--silver);
    user-select: none;
    position: relative;
    overflow: hidden;
  }
  .checklist-item::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg, rgba(255,255,255,0.04), transparent);
    pointer-events: none;
  }
  .checklist-item > * { position: relative; z-index: 1; }
  .checklist-item.done { color: var(--white); }
  .checklist-item:hover { box-shadow: var(--glow); }
  .big-check {
    width: 19px; height: 19px;
    border-radius: 5px;
    border: 1px solid rgba(255,255,255,0.16);
    background: rgba(255,255,255,0.03);
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
    transition: all 0.15s;
  }
  .big-check.checked { background: var(--accent); border-color: var(--accent); }
  .big-check svg { width: 11px; height: 11px; }

  /* ── SCHEDULE/SETTINGS PLACEHOLDER ── */
  .placeholder-screen {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 55vh;
    gap: 10px;
  }
  .placeholder-screen h2 { font-size: 30px; font-weight: 800; color: var(--silver); letter-spacing: -0.02em; }
  .placeholder-screen p { font-size: 13px; color: var(--silver-dim); }

  /* ── TOAST ── */
  .toast {
    position: fixed;
    bottom: 82px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(10,14,28,0.97);
    border: 0.5px solid rgba(77,143,255,0.22);
    box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    border-radius: 12px;
    padding: 9px 16px;
    font-size: 13px;
    font-weight: 500;
    color: var(--white);
    z-index: 999;
    white-space: nowrap;
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    animation: toastIn 0.2s ease;
    pointer-events: none;
  }
  @keyframes toastIn {
    from { opacity: 0; transform: translateX(-50%) translateY(8px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }

  /* ── EMPTY STATE ── */
  .empty-state {
    text-align: center;
    padding: 40px 20px;
    color: var(--silver-dim);
  }
  .empty-state .empty-icon { font-size: 32px; margin-bottom: 12px; opacity: 0.5; }
  .empty-state p { font-size: 14px; line-height: 1.5; }
`;

// ─── SVG COMPONENTS ───────────────────────────────────────────────────────────
function MiniCurve({ data, color, height = 32 }) {
  if (!data || data.length < 2) {
    return (
      <svg viewBox="0 0 200 32" preserveAspectRatio="none" className="mini-curve-graph">
        <line x1="0" y1="24" x2="200" y2="24" stroke="rgba(255,255,255,0.1)" strokeWidth="1" strokeDasharray="4,3" />
      </svg>
    );
  }
  const W = 200, H = height;
  const pts = data.map((p, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - (p.retention / 100) * H * 0.9 - H * 0.05;
    return `${x},${y}`;
  }).join(" ");
  const last = data[data.length - 1];
  const lx = W;
  const ly = H - (last.retention / 100) * H * 0.9 - H * 0.05;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mini-curve-graph">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx - 2} cy={ly} r="3" fill={color} />
    </svg>
  );
}

function FullCurve({ data, color, height = 56 }) {
  const W = 280, H = height;
  const y80 = H - (80 / 100) * H * 0.85 - H * 0.075;
  const y50 = H - (50 / 100) * H * 0.85 - H * 0.075;

  if (!data || data.length < 2) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
        <line x1="0" y1={y80} x2={W} y2={y80} stroke="rgba(48,192,96,0.3)" strokeDasharray="4,3" strokeWidth="1" />
        <line x1="0" y1={y50} x2={W} y2={y50} stroke="rgba(224,160,48,0.3)" strokeDasharray="4,3" strokeWidth="1" />
        <text x="4" y={y80 - 3} fill="rgba(48,192,96,0.6)" fontSize="7">80%</text>
        <text x="4" y={y50 - 3} fill="rgba(224,160,48,0.6)" fontSize="7">50%</text>
      </svg>
    );
  }

  const pts = data.map((p, i) => {
    const x = 8 + (i / (data.length - 1)) * (W - 16);
    const y = H - (p.retention / 100) * H * 0.85 - H * 0.075;
    return `${x},${y}`;
  }).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
      <line x1="8" y1={y80} x2={W - 8} y2={y80} stroke="rgba(48,192,96,0.3)" strokeDasharray="4,3" strokeWidth="1" />
      <line x1="8" y1={y50} x2={W - 8} y2={y50} stroke="rgba(224,160,48,0.3)" strokeDasharray="4,3" strokeWidth="1" />
      <text x="10" y={y80 - 3} fill="rgba(48,192,96,0.6)" fontSize="7">80%</text>
      <text x="10" y={y50 - 3} fill="rgba(224,160,48,0.6)" fontSize="7">50%</text>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((p, i) => {
        const x = 8 + (i / (data.length - 1)) * (W - 16);
        const y = H - (p.retention / 100) * H * 0.85 - H * 0.075;
        return <circle key={i} cx={x} cy={y} r="2" fill={color} />;
      })}
    </svg>
  );
}

function DonutChart({ pct, size = 96 }) {
  const r = (size - 16) / 2;
  const cx = size / 2, cy = size / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return (
    <svg width={size} height={size}>
      <defs>
        <linearGradient id="donutGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0a3d8f" />
          <stop offset="100%" stopColor="#4d8fff" />
        </linearGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
      <circle cx={cx} cy={cy} r={r} fill="none"
        stroke="url(#donutGrad)" strokeWidth="8"
        strokeDasharray={circ} strokeDashoffset={dashOffset}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
      <text x={cx} y={cy - 4} textAnchor="middle" fill="white" fontSize="17" fontWeight="800" fontFamily="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">{pct}%</text>
      <text x={cx} y={cy + 11} textAnchor="middle" fill="#4e6280" fontSize="9" fontFamily="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">done</text>
    </svg>
  );
}

function CheckBox({ checked, size = 15 }) {
  return (
    <span className={`check-box${checked ? " checked" : ""}`} style={{ width: size, height: size }}>
      {checked && (
        <svg viewBox="0 0 10 10" fill="none">
          <polyline points="2,5.5 4.5,8 8.5,3" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

// ─── HOME SCREEN ─────────────────────────────────────────────────────────────
function HomeScreen({ chapters, onToggleCheck, onOpenCreate, onOpenDetail }) {
  const totalTarget = 30;
  const dueChapters = chapters.filter(isRevisionDue);
  const avgProgress = chapters.length
    ? Math.round(chapters.reduce((s, c) => s + calcProgress(c.checks), 0) / chapters.length)
    : 0;
  const remaining = Math.max(0, totalTarget - chapters.length);

  const today = new Date();
  const dateStr = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toUpperCase();

  const circleR = 27, circleC = 2 * Math.PI * circleR;
  const doneFrac = Math.min(1, chapters.length / totalTarget);

  const quickChecks = [
    { id: "rough_notes", label: "Rough notes" },
    { id: "short_notes", label: "Short notes" },
    { id: "dpp", label: "DPP practice" },
    { id: "revise_notes", label: "Revision" },
  ];

  return (
    <div>
      {/* Hero */}
      <div className="home-hero">
        <div className="hero-date">{dateStr}</div>
        <div className="hero-sub">Time to lock in,</div>
        <div className="hero-name">Kaen.</div>
        <div className="hero-meta">
          {dueChapters.length > 0 && (
            <span className="hero-due">{dueChapters.length} revision{dueChapters.length !== 1 ? "s" : ""} due</span>
          )}
          {dueChapters.length > 0 && <span style={{ color: "var(--silver-dim)" }}>·</span>}
          <span className="hero-remaining">{remaining} chapters remaining</span>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-num accent">{chapters.length}</div>
          <div className="stat-label">Chapters</div>
        </div>
        <div className="stat-card">
          <div className="stat-num red">{dueChapters.length}</div>
          <div className="stat-label">Due Today</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{avgProgress}%</div>
          <div className="stat-label">Complete</div>
        </div>
      </div>

      {/* Chapter list */}
      <div className="section-header">
        <span className="section-title">Chapters</span>
        <button className="add-btn" onClick={onOpenCreate} aria-label="Add chapter">+</button>
      </div>

      {chapters.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <p>No chapters yet.<br />Hit + to add your first one.</p>
        </div>
      ) : (
        <div className="chapters-list">
          {chapters.map(ch => {
            const prog = calcProgress(ch.checks);
            const zone = getZone(ch.currentRetention);
            const pctClass = zone === "green" ? "" : zone;
            const accentColor = CARD_COLORS[ch.colorIndex ?? 0];
            const isDue = isRevisionDue(ch);

            return (
              <div key={ch.id} className="chapter-card" onClick={() => onOpenDetail(ch.id)}>
                <div className="card-color-bar" style={{ background: accentColor }} />
                <div className="card-inner">
                  <div className="card-eyebrow">{ch.subject.toUpperCase()} · {ch.subSubject.toUpperCase()}</div>
                  <div className="card-title-row">
                    <div className="card-title">{ch.name}</div>
                    <div className={`card-pct ${pctClass}`}>{prog}%</div>
                  </div>
                  <div className="card-sub">{ch.chapterNum} — {ch.bookName}</div>
                  <div className="progress-bar-track">
                    <div className="progress-bar-fill" style={{ width: `${prog}%` }} />
                  </div>
                  <div className="card-checks">
                    {quickChecks.map(qc => (
                      <div key={qc.id}
                        className={`check-item${ch.checks[qc.id] ? " done" : ""}`}
                        onClick={e => { e.stopPropagation(); onToggleCheck(ch.id, qc.id); }}>
                        <CheckBox checked={!!ch.checks[qc.id]} />
                        {qc.label}
                      </div>
                    ))}
                  </div>
                </div>
                {isDue && <div className="revision-dot" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Remaining section */}
      <div className="remaining-section">
        <div className="circle-counter" style={{ width: 68, height: 68 }}>
          <svg width="68" height="68" viewBox="0 0 68 68">
            <circle cx="34" cy="34" r={circleR} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="6" />
            <circle cx="34" cy="34" r={circleR} fill="none"
              stroke="var(--accent)"
              strokeWidth="6"
              strokeDasharray={circleC}
              strokeDashoffset={circleC * (1 - doneFrac)}
              strokeLinecap="round"
              transform="rotate(-90 34 34)"
              style={{ transition: "stroke-dashoffset 0.6s ease" }}
            />
          </svg>
          <div className="circle-num">
            <span className="circle-num-val">{remaining}</span>
            <span className="circle-num-lbl">left</span>
          </div>
        </div>
        <div className="remaining-info">
          {dueChapters.length > 0 ? (
            <>
              <div className="remaining-title">Revision due</div>
              <div className="remaining-desc">{dueChapters.length} topic{dueChapters.length !== 1 ? "s" : ""} need attention today</div>
              <div className="revision-pills">
                {dueChapters.map(ch => {
                  const zone = getZone(ch.currentRetention);
                  const pillClass = zone === "green" ? "blue" : zone === "yellow" ? "yellow" : "";
                  const label = getRevisionDayLabel(ch);
                  return (
                    <span key={ch.id} className={`pill ${pillClass}`}>
                      {ch.name.split(" ")[0]} — {label}
                    </span>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="remaining-title">All clear</div>
              <div className="remaining-desc">
                {remaining > 0 ? `${remaining} chapters still to cover.` : "All chapters covered. Beast mode."}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CURVE SCREEN ─────────────────────────────────────────────────────────────
function CurveScreen({ chapters, onOpenRevision }) {
  const sorted = [...chapters].sort((a, b) => a.currentRetention - b.currentRetention);
  const greenCount = chapters.filter(c => getZone(c.currentRetention) === "green").length;
  const yellowCount = chapters.filter(c => getZone(c.currentRetention) === "yellow").length;
  const redCount = chapters.filter(c => getZone(c.currentRetention) === "red").length;

  return (
    <div className="curve-screen">
      <div className="curve-heading">Retention Lab</div>
      {/* Zone counters */}
      <div className="zone-counters">
        <div className="zone-badge green">
          <div className="zone-num green">{greenCount}</div>
          <div className="zone-label">Strong</div>
        </div>
        <div className="zone-badge yellow">
          <div className="zone-num yellow">{yellowCount}</div>
          <div className="zone-label">Fading</div>
        </div>
        <div className="zone-badge red-z">
          <div className="zone-num red">{redCount}</div>
          <div className="zone-label">Critical</div>
        </div>
      </div>

      {chapters.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📈</div>
          <p>Add chapters from Home to start<br />tracking your retention curve.</p>
        </div>
      ) : (
        <div className="curve-cards">
          {sorted.map(ch => {
            const zone = getZone(ch.currentRetention);
            const zoneColor = zone === "green" ? "var(--green)" : zone === "yellow" ? "var(--yellow)" : "var(--red)";
            const accentColor = CARD_COLORS[ch.colorIndex ?? 0];
            const dayCount = Math.max(1, Math.floor((Date.now() - ch.createdAt) / 86400000));
            const isDue = isRevisionDue(ch);

            return (
              <div key={ch.id} className="curve-card" onClick={() => onOpenRevision(ch.id)}>
                <div className="card-color-bar" style={{ background: accentColor }} />
                <div className="card-inner">
                  <div className="curve-card-header">
                    <div className="curve-card-info">
                      <div className="eyebrow">
                        {ch.subject} · {ch.subSubject} · Day {dayCount}
                        {isDue ? " · ⚠ Revise now" : ""}
                      </div>
                      <div className="name">{ch.name}</div>
                    </div>
                    <div className={`retention-badge ${zone}`}>{ch.currentRetention}%</div>
                  </div>
                  <MiniCurve data={ch.retentionLog} color={zoneColor} height={32} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── CREATE CHAPTER SHEET ─────────────────────────────────────────────────────
function CreateSheet({ onClose, onCreate }) {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("Chemistry");
  const [subSubject, setSubSubject] = useState("Organic");
  const [colorIdx, setColorIdx] = useState(0);
  const [chapterNum, setChapterNum] = useState("");
  const [bookName, setBookName] = useState("");

  const handleSubjectChange = (s) => {
    setSubject(s);
    setSubSubject(SUB_SUBJECTS[s]?.[0] || "");
  };

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      subject,
      subSubject,
      colorIndex: colorIdx,
      chapterNum: chapterNum.trim() || "Ch. —",
      bookName: bookName.trim() || subject,
    });
    onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="bottom-sheet" onClick={e => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div className="sheet-title">New Chapter</div>
          <button className="cancel-btn" onClick={onClose}>Cancel</button>
        </div>

        <div className="field-group">
          <div className="field-label">Chapter Name</div>
          <input className="text-input" value={name} onChange={e => setName(e.target.value)}
            placeholder="e.g. Carbon & Isotopes" autoFocus
            onKeyDown={e => e.key === "Enter" && handleCreate()} />
        </div>

        <div className="field-group">
          <div className="field-row">
            <div>
              <div className="field-label">Chapter No.</div>
              <input className="text-input" value={chapterNum} onChange={e => setChapterNum(e.target.value)}
                placeholder="Ch. 3" />
            </div>
            <div>
              <div className="field-label">Book / Topic</div>
              <input className="text-input" value={bookName} onChange={e => setBookName(e.target.value)}
                placeholder="Atomic Structure" />
            </div>
          </div>
        </div>

        <div className="field-group">
          <div className="field-row">
            <div>
              <div className="field-label">Subject</div>
              <select className="select-input" value={subject} onChange={e => handleSubjectChange(e.target.value)}>
                {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <div className="field-label">Sub-Subject</div>
              <select className="select-input" value={subSubject} onChange={e => setSubSubject(e.target.value)}>
                {(SUB_SUBJECTS[subject] || []).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">Card Theme</div>
          <div className="color-swatches">
            {CARD_COLORS.map((c, i) => (
              <div key={i}
                className={`swatch${colorIdx === i ? " selected" : ""}`}
                style={{ background: `linear-gradient(135deg, ${c}cc, ${c}55)` }}
                onClick={() => setColorIdx(i)}
              />
            ))}
          </div>
        </div>

        <button className="create-btn" onClick={handleCreate} disabled={!name.trim()}>
          <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Create Chapter
        </button>
      </div>
    </div>
  );
}

// ─── REVISION POPUP ───────────────────────────────────────────────────────────
function RevisionPopup({ chapter, onClose, onRevise }) {
  const zone = getZone(chapter.currentRetention);
  const zoneColor = zone === "green" ? "var(--green)" : zone === "yellow" ? "var(--yellow)" : "var(--red)";
  const dayCount = Math.max(1, Math.floor((Date.now() - chapter.createdAt) / 86400000));

  return (
    <div className="overlay" onClick={onClose}>
      <div className="popup-sheet" onClick={e => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="popup-title">{chapter.name}</div>
        <div className="popup-meta">
          {chapter.subject} · {chapter.subSubject} · Day {dayCount} · Retention {chapter.currentRetention}%
        </div>
        <div className="full-curve-wrap">
          <FullCurve data={chapter.retentionLog} color={zoneColor} height={60} />
        </div>
        <div className="revision-question">How well did you revise?</div>
        <div className="revision-options">
          {[
            { key: "nailed", cls: "green", label: "Nailed it — Above 80%", sub: "Reset curve · Next revision in 5 days" },
            { key: "decent", cls: "yellow", label: "Decent — Above 50%", sub: "Partial reset · Revisit in 3 days" },
            { key: "struggled", cls: "red", label: "Struggled — Below 50%", sub: "Curve restarts · Revise again tomorrow" },
          ].map(opt => (
            <div key={opt.key}
              className={`rev-option ${opt.key}`}
              onClick={() => { onRevise(chapter.id, opt.key); onClose(); }}>
              <div>
                <div className={`opt-title ${opt.cls}`}>{opt.label}</div>
                <div className="opt-sub">{opt.sub}</div>
              </div>
              <span className="rev-arrow">›</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── CHAPTER DETAIL ───────────────────────────────────────────────────────────
function ChapterDetail({ chapter, onClose, onToggleCheck }) {
  const prog = calcProgress(chapter.checks);
  const zone = getZone(chapter.currentRetention);
  const zoneColor = zone === "green" ? "var(--green)" : zone === "yellow" ? "var(--yellow)" : "var(--red)";

  return (
    <div className="detail-overlay" onClick={onClose}>
      <div className="detail-card" onClick={e => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="detail-eyebrow">{chapter.subject} · {chapter.subSubject}</div>
        <div className="detail-header">
          <div className="detail-title-block">
            <div className="detail-title">{chapter.name}</div>
            <div className="detail-sub">{chapter.chapterNum} — {chapter.bookName}</div>
          </div>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Charts row */}
        <div className="detail-charts">
          <div className="donut-wrap">
            <DonutChart pct={prog} size={96} />
            <div className="donut-legend">
              <div className="legend-item">
                <span className="legend-dot" style={{ background: "var(--accent-light)" }} />
                {prog}% complete
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: "rgba(255,255,255,0.12)" }} />
                {100 - prog}% left
              </div>
            </div>
          </div>
          <div className="retention-chart-wrap">
            <div className="chart-header">
              <span className="chart-label">Retention Curve</span>
              <span className="chart-pct">{chapter.currentRetention}%</span>
            </div>
            <FullCurve data={chapter.retentionLog} color={zoneColor} height={56} />
            <div className="chart-axis">
              <span className="chart-axis-lbl">Day 1</span>
              <span className="chart-axis-lbl">Now</span>
            </div>
          </div>
        </div>

        {/* Checklist */}
        <div className="checklist-section-title">Chapter Checklist</div>
        {Object.entries(CHAPTER_CHECKLIST).map(([groupName, group]) => {
          const donePct = Math.round(
            (group.items.filter(i => chapter.checks[i.id]).length / group.items.length) * group.weight
          );
          return (
            <div key={groupName} className="checklist-group">
              <div className="group-header">
                <span className="group-name">{groupName}</span>
                <span className="group-weight">{donePct}%</span>
              </div>
              <div className="group-items">
                {group.items.map(item => (
                  <div key={item.id}
                    className={`checklist-item${chapter.checks[item.id] ? " done" : ""}`}
                    onClick={() => onToggleCheck(chapter.id, item.id)}>
                    <span className={`big-check${chapter.checks[item.id] ? " checked" : ""}`}>
                      {chapter.checks[item.id] && (
                        <svg viewBox="0 0 11 11" fill="none">
                          <polyline points="2.5,6 5,8.5 9,3.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── NAV ICONS ───────────────────────────────────────────────────────────────
const NavIcons = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  ),
  curve: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  ),
  schedule: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  ),
};

// ─── ROOT APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState(() => loadData() || defaultState());
  const [screen, setScreen] = useState("home");
  const [showCreate, setShowCreate] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [revisionId, setRevisionId] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => { saveData(data); }, [data]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }, []);

  const toggleCheck = useCallback((chapterId, checkId) => {
    setData(prev => ({
      ...prev,
      chapters: prev.chapters.map(ch =>
        ch.id !== chapterId ? ch : { ...ch, checks: { ...ch.checks, [checkId]: !ch.checks[checkId] } }
      ),
    }));
  }, []);

  const createChapter = useCallback((fields) => {
    const newCh = {
      id: `ch_${Date.now()}`,
      ...fields,
      checks: makeEmptyChecks(),
      retentionLog: [{ day: 1, retention: 80 }],
      currentRetention: 80,
      // First revision due in 1 day (spaced rep day 1)
      revisionDueAt: Date.now() + 86400000,
      lastRevised: null,
      revisionHistory: [],
      createdAt: Date.now(),
    };
    setData(prev => ({ ...prev, chapters: [...prev.chapters, newCh] }));
    showToast(`"${fields.name}" added ✓`);
  }, [showToast]);

  const handleRevise = useCallback((chapterId, quality) => {
    setData(prev => ({
      ...prev,
      chapters: prev.chapters.map(ch => {
        if (ch.id !== chapterId) return ch;

        // Retention update based on quality
        let newRetention;
        if (quality === "nailed") {
          newRetention = ch.currentRetention >= 80
            ? Math.min(96, ch.currentRetention + 4)
            : 82;
        } else if (quality === "decent") {
          newRetention = 65;
        } else {
          // struggled: curve restarts — drop back
          newRetention = Math.max(25, ch.currentRetention - 20);
        }

        const newLog = [
          ...ch.retentionLog,
          { day: ch.retentionLog.length + 1, retention: newRetention }
        ];

        const nextDays = NEXT_INTERVAL[quality];

        return {
          ...ch,
          currentRetention: newRetention,
          retentionLog: newLog,
          revisionDueAt: quality === "nailed" && ch.currentRetention >= 90
            ? null // fully consolidated
            : Date.now() + nextDays * 86400000,
          lastRevised: Date.now(),
          revisionHistory: [...ch.revisionHistory, { quality, at: Date.now(), retention: newRetention }],
        };
      }),
    }));
    const msgs = {
      nailed: "💪 Locked. Next in 5 days.",
      decent: "📈 Getting there. Back in 3.",
      struggled: "🔁 Curve reset. Tomorrow.",
    };
    showToast(msgs[quality]);
  }, [showToast]);

  const detailChapter = detailId ? data.chapters.find(c => c.id === detailId) : null;
  const revisionChapter = revisionId ? data.chapters.find(c => c.id === revisionId) : null;

  return (
    <>
      <style>{css}</style>
      <div className="app">
        {/* Header */}
        <div className="header">
          <div className="logo">Areq<span>Kaen</span></div>
          <div className="avatar">AK</div>
        </div>

        {/* Screen content */}
        <div className="screen-scroll">
          {screen === "home" && (
            <HomeScreen
              chapters={data.chapters}
              onToggleCheck={toggleCheck}
              onOpenCreate={() => setShowCreate(true)}
              onOpenDetail={id => setDetailId(id)}
            />
          )}
          {screen === "curve" && (
            <CurveScreen
              chapters={data.chapters}
              onOpenRevision={id => setRevisionId(id)}
            />
          )}
          {screen === "schedule" && (
            <div className="placeholder-screen">
              <h2>Schedule</h2>
              <p style={{ color: "var(--silver-dim)" }}>Coming in Phase 2</p>
            </div>
          )}
          {screen === "settings" && (
            <div className="placeholder-screen">
              <h2>Settings</h2>
              <p style={{ color: "var(--silver-dim)" }}>Coming in Phase 2</p>
            </div>
          )}
        </div>

        {/* Bottom nav */}
        <nav className="nav">
          {(["home", "curve", "schedule", "settings"]).map(id => (
            <button key={id}
              className={`nav-item${screen === id ? " active" : ""}`}
              onClick={() => setScreen(id)}>
              {NavIcons[id]}
              {id.toUpperCase()}
            </button>
          ))}
        </nav>

        {/* Overlays */}
        {showCreate && (
          <CreateSheet onClose={() => setShowCreate(false)} onCreate={createChapter} />
        )}
        {detailChapter && (
          <ChapterDetail
            chapter={detailChapter}
            onClose={() => setDetailId(null)}
            onToggleCheck={toggleCheck}
          />
        )}
        {revisionChapter && (
          <RevisionPopup
            chapter={revisionChapter}
            onClose={() => setRevisionId(null)}
            onRevise={handleRevise}
          />
        )}
        {toast && <div className="toast">{toast}</div>}
      </div>
    </>
  );
}
