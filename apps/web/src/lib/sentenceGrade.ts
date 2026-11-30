import { maskHeadword } from "@/lib/recallHint";

export const SENTENCE_FREE_LISTENS = 2;

export interface SentenceChip {
  text: string;
  form?: string;
  bank?: boolean;
}

export interface SentenceItem {
  mainWordId: string;
  mainWord: string;
  vi: string;
  answer: string;
  accepted: string[];
  chips: SentenceChip[];
  notes: string[];
  hintSteps: 1 | 2 | 3;
}

export type SentenceHint = "vocab" | "forms" | "check";

export interface SentenceUsage {
  hints: SentenceHint[];
  /** Plays before grading. */
  listens: number;
}

export type SentenceVerdict = "correct" | "wrong" | "skipped";

export interface SentenceOutcome {
  verdict: SentenceVerdict;
  usage: SentenceUsage;
}

export interface DiffToken {
  text: string;
  kind: "same" | "changed" | "extra" | "missing";
}

export interface SentenceGrade {
  correct: boolean;
  candidate: string;
  learner: DiffToken[];
  model: DiffToken[];
  missingMainWord: boolean;
}

const SPECIAL_CONTRACTIONS: Record<string, string> = {
  "can't": "cannot",
  "won't": "will not",
  "shan't": "shall not",
  "let's": "let us",
  "i'm": "i am",
};
const SUFFIX_FULL: Record<string, string> = {
  ll: "will",
  d: "would",
  ve: "have",
  re: "are",
};

function expandContraction(t: string): string {
  const special = SPECIAL_CONTRACTIONS[t];
  if (special) return special;
  let m = /^(.+)n't$/.exec(t);
  if (m) return `${m[1]} not`;
  // 's only after a pronoun / wh-word, so possessives ("project's") stay intact.
  m = /^(he|she|it|that|there|here|what|who|where|how)'s$/.exec(t);
  if (m) return `${m[1]} is`;
  m = /^(.+)'(ll|d|ve|re)$/.exec(t);
  if (m) return `${m[1]} ${SUFFIX_FULL[m[2]]}`;
  return t;
}

/** Normalised words for one whitespace-separated raw token (may be 0, 1 or 2+). */
function normToken(raw: string): string[] {
  let t = raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/,/g, "")
    .replace(/^["']+|["']+$/g, "")
    .replace(/[.?!]+$/, "")
    .replace(/["']+$/, "");
  t = expandContraction(t);
  return t.split(/\s+/).filter(Boolean);
}

function words(s: string): string[] {
  return s.split(/\s+/).filter(Boolean).flatMap(normToken);
}

export function normalizeSentence(s: string): string {
  return words(s).join(" ");
}

interface Unit {
  /** Normalised word. */
  w: string;
  /** Display text (learner's original spelling when unambiguous). */
  text: string;
}

function units(s: string): Unit[] {
  const out: Unit[] = [];
  for (const raw of s.split(/\s+/).filter(Boolean)) {
    const ws = normToken(raw);
    for (const w of ws) out.push({ w, text: ws.length === 1 ? raw : w });
  }
  return out;
}

function lcsTable(a: string[], b: string[]): number[][] {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    }
  }
  return t;
}

type Op = { op: "same" | "del" | "ins"; i: number; j: number };

function align(a: string[], b: string[]): Op[] {
  const t = lcsTable(a, b);
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      ops.push({ op: "same", i: i++, j: j++ });
    } else if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) {
      ops.push({ op: "del", i: i++, j });
    } else {
      ops.push({ op: "ins", i, j: j++ });
    }
  }
  return ops;
}

function candidates(item: SentenceItem): string[] {
  return [item.answer, ...item.accepted];
}

function closest(inputWords: string[], item: SentenceItem): string {
  let best = item.answer;
  let bestDist = Infinity;
  for (const c of candidates(item)) {
    const cw = words(c);
    const lcs = lcsTable(inputWords, cw)[0][0];
    const dist = inputWords.length + cw.length - 2 * lcs;
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

export function gradeSentence(input: string, item: SentenceItem): SentenceGrade {
  const inUnits = units(input);
  const inWords = inUnits.map((u) => u.w);
  const norm = inWords.join(" ");
  const correct = candidates(item).some((c) => normalizeSentence(c) === norm);
  const candidate = closest(inWords, item);
  const cUnits = units(candidate);
  const ops = align(
    inWords,
    cUnits.map((u) => u.w),
  );

  const learner: DiffToken[] = [];
  const model: DiffToken[] = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].op === "same") {
      learner.push({ text: inUnits[ops[k].i].text, kind: "same" });
      model.push({ text: cUnits[ops[k].j].text, kind: "same" });
      k++;
      continue;
    }
    const dels: number[] = [];
    const inss: number[] = [];
    while (k < ops.length && ops[k].op !== "same") {
      if (ops[k].op === "del") dels.push(ops[k].i);
      else inss.push(ops[k].j);
      k++;
    }
    const paired = Math.min(dels.length, inss.length);
    for (let p = 0; p < paired; p++) {
      learner.push({ text: inUnits[dels[p]].text, kind: "changed" });
      model.push({ text: cUnits[inss[p]].text, kind: "changed" });
    }
    for (const d of dels.slice(paired)) learner.push({ text: inUnits[d].text, kind: "extra" });
    for (const j of inss.slice(paired)) {
      learner.push({ text: "^", kind: "missing" });
      model.push({ text: cUnits[j].text, kind: "missing" });
    }
  }

  return {
    correct,
    candidate,
    learner,
    model,
    missingMainWord: maskHeadword(input, item.mainWord) === input,
  };
}

export function partialCheck(input: string, item: SentenceItem): { text: string; ok: boolean }[] {
  const inUnits = units(input);
  if (inUnits.length === 0) return [];
  const inWords = inUnits.map((u) => u.w);
  const cw = words(closest(inWords, item));
  const ok = new Array<boolean>(inUnits.length).fill(false);
  for (const o of align(inWords, cw)) if (o.op === "same") ok[o.i] = true;

  // Re-group per raw token so display text is the learner's original word.
  const out: { text: string; ok: boolean }[] = [];
  let u = 0;
  for (const raw of input.split(/\s+/).filter(Boolean)) {
    const n = normToken(raw).length;
    if (n === 0) continue;
    let all = true;
    for (let x = 0; x < n; x++) all = all && ok[u + x];
    out.push({ text: raw, ok: all });
    u += n;
  }
  return out;
}

export function scoreSentence(o: SentenceOutcome): {
  quality: 1 | 5 | null;
  label: "pass" | "hinted" | "fail";
} {
  const failed = o.verdict !== "correct";
  const noWrite = o.usage.listens > SENTENCE_FREE_LISTENS;
  const hinted = o.usage.hints.length > 0 || o.usage.listens > 0;
  const label = failed ? "fail" : hinted ? "hinted" : "pass";
  if (noWrite) return { quality: null, label };
  if (failed || o.usage.hints.includes("vocab")) return { quality: 1, label };
  return { quality: 5, label };
}
