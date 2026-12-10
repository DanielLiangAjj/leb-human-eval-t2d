// Item data and the evaluator's session: per-sheet item orders, answers and progress.

import { seededShuffle } from './prng.js';

/** Stored with every answer; bump it whenever an answer format changes. */
export const APP_VERSION = '2.1'; // 2.0: every extracted field is a box; answers list the boxes marked wrong; a comment is required.
// 2.1: a sheet marked findings_only saves only the "findings" part; the time on screen is kept over a reload or a pause in the middle of a trial.

// 'statements' is the second sheet (short statements another program read from the same abstracts, rated blind).
// It lives in data/statements.json and is loaded only when config.js sets STATEMENTS_SHEET = true;
// the database already accepts it.
export const SHEET_ORDER = ['trials', 'statements'];
// Times per item behind the estimate on the welcome page, set on 2026-12-10 from the time on screen that the
// first rating page stored with its answers (the slower of the paces seen there, so that nobody plans too little time).
// The real time on screen is stored with every answer.
const SECONDS_PER_TRIAL = 142;      // reading the abstract and checking the trial block
const SECONDS_PER_FINDING = 24;     // every box of a finding
const SECONDS_PER_SEEN_TRIAL = 60;  // a sheet of findings only: reading an abstract again, no trial block
const SECONDS_PER_STATEMENT = 9; // two short answers; the abstract has been read before

export async function loadItems({ statements = false } = {}) {
  const res = await fetch('data/items.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`data/items.json: HTTP ${res.status}`);
  const data = await res.json();
  const byId = new Map(data.sheets.map((s) => [s.id, s]));
  if (statements) {
    // A sheet that is switched on must load: a rater must never be sent to the finish screen because a file was slow.
    const extra = await fetch('data/statements.json', { cache: 'no-cache' });
    if (!extra.ok) throw new Error(`data/statements.json: HTTP ${extra.status}`);
    const more = await extra.json();
    byId.set(more.sheet.id, more.sheet);
    data.statements_version = more.version;
  }
  data.sheets = SHEET_ORDER.map((id) => byId.get(id)).filter(Boolean);
  // A sheet marked findings_only asks about the findings alone; its items carry the mark for the trial screen.
  for (const sheet of data.sheets) {
    if (sheet.findings_only === true) for (const it of sheet.items) it.findings_only = true;
  }
  return data;
}

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export class Session {
  constructor(data, code, who, answers) {
    this.data = data;
    this.code = code;
    this.name = who.name;
    this.email = who.email;
    this.sheets = data.sheets;
    this.answers = answers; // Map "sheet/item_id" -> {answer, elapsed_ms, client_ts, app_version}
    this.serverCompleted = undefined; // true / false once the server has been asked, else undefined
    this.order = {};
    for (const sheet of this.sheets) {
      // Sort first so the order depends only on the code and the item ids, never on file order.
      this.order[sheet.id] = seededShuffle(sheet.items.slice().sort(byId), `${code}:${sheet.id}`);
    }
    this.total = this.sheets.reduce((n, s) => n + s.items.length, 0);
  }

  key(sheetId, itemId) { return `${sheetId}/${itemId}`; }
  record(sheetId, itemId) { return this.answers.get(this.key(sheetId, itemId)) || null; }
  answeredIn(sheetId) { return this.order[sheetId].reduce((n, it) => n + (this.answers.has(this.key(sheetId, it.id)) ? 1 : 0), 0); }
  totalAnswered() { return this.sheets.reduce((n, s) => n + this.answeredIn(s.id), 0); }

  /** Index of the first unanswered item of sheet number s, or -1 when the sheet is complete. */
  firstUnansweredIn(s) {
    const sheetId = this.sheets[s].id;
    return this.order[sheetId].findIndex((it) => !this.answers.has(this.key(sheetId, it.id)));
  }

  /** {s, i} of the first unanswered item in sheet order, or null when everything is answered. */
  firstUnanswered() {
    for (let s = 0; s < this.sheets.length; s++) {
      const i = this.firstUnansweredIn(s);
      if (i >= 0) return { s, i };
    }
    return null;
  }
}

/** Number of findings (or statements) inside the items of a sheet. */
export function partsIn(sheet) {
  return sheet.items.reduce((n, it) => n + ((it.findings || it.statements || []).length), 0);
}

/** What the parts of a sheet are called: "findings" or "statements". */
export function partWord(sheet) {
  return sheet.id === 'statements' ? 'statements' : 'findings';
}

export function minutesFor(sheet) {
  if (sheet.id === 'statements') return (partsIn(sheet) * SECONDS_PER_STATEMENT) / 60;
  const perTrial = sheet.findings_only === true ? SECONDS_PER_SEEN_TRIAL : SECONDS_PER_TRIAL;
  return (sheet.items.length * perTrial + partsIn(sheet) * SECONDS_PER_FINDING) / 60;
}

/** "about 25 min", "about 1 h 30 min" (rounded to 5 minutes). */
export function formatMinutes(min) {
  const m = Math.max(5, Math.round(min / 5) * 5);
  if (m < 60) return `about ${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `about ${h} h ${rest} min` : `about ${h} h`;
}

/** Total rounded to the quarter hour: "about 3 hours", "about 2 h 45 min". */
export function formatTotal(min) {
  const q = Math.max(15, Math.round(min / 15) * 15);
  const h = Math.floor(q / 60);
  const rest = q % 60;
  if (!h) return `about ${rest} min`;
  if (!rest) return `about ${h} hour${h === 1 ? '' : 's'}`;
  return `about ${h} h ${rest} min`;
}
