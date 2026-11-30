# Ôn tập "Gõ câu" + Gõ từ replay button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fourth Ôn tập mode where the learner translates AI-written Vietnamese sentences (each built around a due word) into English, with ordered hints, a counted "listen to the answer", local grading against pre-generated accepted answers, and SM-2 scoring per spec §3.7 — plus a tappable replay button after grading in Gõ từ.

**Architecture:** Pure grading/scoring (`lib/sentenceGrade.ts`) and generation (`lib/sentenceGen.ts`) modules; a queue hook that fetches batches of 10 up front and in the background (`lib/useSentenceQueue.ts`); a self-contained `SentenceTypingCard`; page wiring in `practice/page.tsx` reusing the existing result screen and SM-2 batch write.

**Tech Stack:** Next.js (apps/web), React, TypeScript, Vitest + Testing Library (fake timers), BYOK AI via `callInterviewAi`, TTS via `synthesizeSpeech`.

**Spec:** `docs/superpowers/specs/2026-11-30-sentence-typing-design.md` (mockup linked in its header — the spec text is the authority).

## Global Constraints

- Web only (`apps/web`); no backend or Firestore schema change; no AI call during grading.
- Mode chip **"Gõ câu"**, fourth in "Kiểu bài" after Flashcard, Trộn AI, Gõ từ. Enabled only when target language is English **and** `hasAiKey(settings)`; otherwise disabled with the reason ("Cần AI key — thêm trong Cài đặt" / "Gõ câu chỉ hỗ trợ tiếng Anh").
- Pool: same filters as Gõ từ (`inputType !== "sentence"`).
- Batch size **10**; first batch blocks the first card; later batches fetched in the background one at a time; a failed batch is retried **once**; a dropped word is retried **once** in a later batch, else skipped.
- Hint order **Từ vựng → Cách chia → Kiểm tra giữa chừng**, truncated to `hintSteps` (1–3); step 3 re-runnable.
- Listen: free plays **2** (`SENTENCE_FREE_LISTENS = 2`); labels "Nghe (còn 2)", "Nghe (còn 1)", "Nghe (không tính điểm)"; plays after grading not counted; voice `"female1"`, language `"en"`.
- Keys: Enter = Kiểm tra / Tiếp tục; Tab (no Shift) = Nghe / Nghe câu mẫu; IME composition guard; no newlines (`enterKeyHint="send"`).
- Scoring (spec §3.7): nothing → 5 "pass"; only forms/check → 5 "hinted"; vocab → 1 "hinted"; listens ≤ 2 → 5 "hinted"; listens ≥ 3 → **no SM-2 write** "hinted"; wrong/skipped → 1 "fail" (but listens ≥ 3 → no write). Precedence: no-write > 1 > 5.
- Result card waits for **Tiếp tục**; "Nghe câu mẫu" labelled button, unlimited.
- Summary columns **"Đạt"**, **"Đúng nhờ gợi ý"**, **"Chưa đạt / bỏ qua"**; percentage = (pass + hinted) / graded.
- Every `font-size` via `--type-scale` (bloom.fontSize.test.ts); phone inputs 16 px; touch targets ≥ 44 px; Bloom tokens only (`--accent`, `--ink`, `--ink-soft`, `--success`, `--success-bg`, `--danger`, `--danger-bg`, `--amber`, `--amber-bg`, `--surface`, `--surface-2`, `--border`); shared `Spinner`.
- Commands from `apps/web`: `npx vitest run <path>`, `npx tsc --noEmit -p .`. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- A learner sentence that is correct but uses a contraction or different punctuation ("We're" vs "We are", no final period) must be graded correct — Task 2 normalisation tests.
- The AI returning an `answer` that does not contain the main word (or uses only a synonym) must never reach the learner — Task 3 validation test.
- Pressing Enter twice fast / Enter on the result card must record exactly one outcome and advance exactly once — Task 4 card test.
- A background batch finishing after the learner reached the end of the generated items must let the session continue (loading card, then the next item), and a failed background batch must end the session cleanly — Task 5 queue tests.
- Listening exactly 2 times then answering correctly must still write quality 5; a 3rd play must switch to no-write even if the answer is then wrong — Task 2 scoring tests + Task 4 label test.

---

### Task 1: Gõ từ — tappable replay after grading

**Files:**
- Modify: `apps/web/src/components/practice/RecallTypingCard.tsx` (the two `<SpeakerIcon />` in the reveal blocks, ~lines 160–175)
- Modify: `apps/web/src/styles/bloom.css` (one `.recall-replay` rule)
- Test: `apps/web/src/components/practice/RecallTypingCard.test.tsx`

**Interfaces:** none new; reuses the card's existing post-grading Tab replay handler.

- [ ] **Step 1: Failing tests**
  - `"after a correct answer the speaker is a button that replays"` → answer correctly; `getByRole("button", { name: "Nghe lại phát âm" })` exists; clicking it calls the stub audio's `play()` once more (currentTime reset to 0).
  - `"after a wrong answer the speaker is a button that replays"` → same for the "Đáp án" reveal.
- [ ] **Step 2: Run** `npx vitest run src/components/practice/RecallTypingCard.test.tsx` — FAIL.
- [ ] **Step 3: Implement** — replace the decorative `SpeakerIcon` in both reveal blocks with `<button type="button" className="recall-replay" aria-label="Nghe lại phát âm" onMouseDown={preventDefault} onClick={<same function Tab calls after grading>}>` wrapping the icon; `.recall-replay` ≥ 44 × 44 px, transparent, `color: var(--accent)`. Disabled when the audio failed (same condition the Tab replay uses).
- [ ] **Step 4: Run** the test file + `src/styles/bloom.fontSize.test.ts` — PASS; `npx tsc --noEmit -p .` clean.
- [ ] **Step 5: Commit** — `fix(web): Gõ từ replay is a tappable button after grading`

---

### Task 2: Sentence grading and scoring (pure)

**Files:**
- Create: `apps/web/src/lib/sentenceGrade.ts`, `apps/web/src/lib/sentenceGrade.test.ts`

**Interfaces:**
- Consumes: `maskHeadword(text, headword)` from `@/lib/recallHint` (main-word presence = `maskHeadword(input, mainWord) !== input`).
- Produces:
  - `export const SENTENCE_FREE_LISTENS = 2;`
  - `export interface SentenceChip { text: string; form?: string; bank?: boolean }`
  - `export interface SentenceItem { mainWordId: string; mainWord: string; vi: string; answer: string; accepted: string[]; chips: SentenceChip[]; notes: string[]; hintSteps: 1 | 2 | 3 }`
  - `export type SentenceHint = "vocab" | "forms" | "check";`
  - `export interface SentenceUsage { hints: SentenceHint[]; listens: number }` (listens = plays before grading)
  - `export type SentenceVerdict = "correct" | "wrong" | "skipped";`
  - `export interface SentenceOutcome { verdict: SentenceVerdict; usage: SentenceUsage }`
  - `export function normalizeSentence(s: string): string`
  - `export interface DiffToken { text: string; kind: "same" | "changed" | "extra" | "missing" }`
  - `export interface SentenceGrade { correct: boolean; candidate: string; learner: DiffToken[]; model: DiffToken[]; missingMainWord: boolean }` (`learner` = learner's words with `changed`/`extra` marks and `missing` placeholders rendered as `^`; `model` = candidate words with `changed`/`missing`-filled positions marked so the result card can highlight the corrected words)
  - `export function gradeSentence(input: string, item: SentenceItem): SentenceGrade`
  - `export function partialCheck(input: string, item: SentenceItem): { text: string; ok: boolean }[]` (learner words; `ok` when part of the in-order LCS with the closest candidate)
  - `export function scoreSentence(o: SentenceOutcome): { quality: 1 | 5 | null; label: "pass" | "hinted" | "fail" }`

- [ ] **Step 1: Failing tests** (item: answer "The project is two weeks behind schedule because of a staff shortage.", accepted ["The project is two weeks behind schedule because we are short of staff."], mainWord "behind schedule")
  - `normalizeSentence("We're  late, aren’t we?")` → `"we are late are not we"`; `normalizeSentence("It's OK.")` → `"it is ok"`.
  - `gradeSentence("the project is two weeks behind schedule because of a staff shortage", item).correct` → true; `gradeSentence("The project is two weeks behind schedule because we're short of staff", item).correct` → true (accepted + contraction).
  - `gradeSentence("The project are two week behind schedule because of staff shortage.", item)` → `correct` false; `learner` marks "are" and "week" as `changed` and contains a `missing` token before "staff"; `model` marks "is", "weeks", "a".
  - `gradeSentence("The project is two weeks late because of a staff shortage.", item).missingMainWord` → true.
  - `partialCheck("The project is two weeks behind schedule because of staff shortage.", item)` → first 9 tokens `ok: true`, "staff"/"shortage." per LCS (assert "The".."of" ok).
  - `scoreSentence` table: `{correct,[],0}`→`{5,"pass"}`; `{correct,["forms","check"],0}`→`{5,"hinted"}`; `{correct,["vocab"],0}`→`{1,"hinted"}`; `{correct,[],2}`→`{5,"hinted"}`; `{correct,[],3}`→`{null,"hinted"}`; `{correct,["vocab"],3}`→`{null,"hinted"}`; `{wrong,[],0}`→`{1,"fail"}`; `{wrong,[],3}`→`{null,"fail"}`; `{skipped,[],0}`→`{1,"fail"}`.
- [ ] **Step 2: Run** `npx vitest run src/lib/sentenceGrade.test.ts` — FAIL.
- [ ] **Step 3: Implement** — normalisation per spec §3.6 (lowercase, NFC, `’`→`'`, `–`/`—`→`-`, expand contractions: don't, doesn't, didn't, isn't, aren't, wasn't, weren't, can't→cannot, won't→will not, it's, that's, there's, I'm, we're, they're, you're, I've, we've, they've, I'll, we'll, they'll; then drop commas and sentence-final `.?!`, collapse whitespace). Closest candidate = fewest word edits. Diff = word-level LCS. Tokens keep the learner's original spelling for display.
- [ ] **Step 4: Run** — PASS; `tsc` clean.
- [ ] **Step 5: Commit** — `feat(web): Gõ câu grading, partial check and scoring`

---

### Task 3: Sentence generation (prompt, parse, validate)

**Files:**
- Create: `apps/web/src/lib/sentenceGen.ts`, `apps/web/src/lib/sentenceGen.test.ts`

**Interfaces:**
- Consumes: `SentenceItem`, `SentenceChip` (Task 2); `VocabRecord`; `parseAiJsonObject` (`@/lib/parseAiJson`); `callInterviewAi(settings, prompt)` (`@/lib/interviewAi`); `maskHeadword` (`@/lib/recallHint`).
- Produces:
  - `export const SENTENCE_BATCH = 10;`
  - `export function buildSentencePrompt(words: VocabRecord[], bankHeadwords: string[]): string`
  - `export function parseSentenceBatch(raw: string, words: VocabRecord[]): { items: SentenceItem[]; dropped: string[] }` (`dropped` = word ids with no valid item; items in the order of `words`)
  - `export async function generateSentenceBatch(settings: UserSettings, words: VocabRecord[], bankHeadwords: string[], call?: typeof callInterviewAi): Promise<{ items: SentenceItem[]; dropped: string[] }>`

- [ ] **Step 1: Failing tests**
  - prompt: contains each word's id, headword, meaning and CEFR; contains the bank headwords (max 30, excluding the batch's own words); asks for JSON `{"items":[{ "id","vi","answer","accepted","chips","notes","hintSteps" }]}`; states the rules (Vietnamese only in `vi`; `answer` and every `accepted` must use the main word; chips = content words of `answer` in base form with Vietnamese `form` notes; 1–3 Vietnamese `notes`; `hintSteps` 1–3 by difficulty).
  - parse: valid item → `SentenceItem` with `mainWordId`/`mainWord` from the matching record, `hintSteps` clamped to 1..3, `accepted` capped at 2, `chips` text trimmed, `bank` true for the main word chip.
  - parse drops: item whose `answer` lacks the main word → its id in `dropped`; an `accepted` entry lacking the main word is removed but the item stays; unknown ids ignored; missing items → `dropped`; empty `vi`/`answer` → dropped.
  - `generateSentenceBatch` passes the prompt to the injected `call` and returns the parse.
- [ ] **Step 2: Run** `npx vitest run src/lib/sentenceGen.test.ts` — FAIL.
- [ ] **Step 3: Implement** per Interfaces; prompt wording is the builder's within the rules above.
- [ ] **Step 4: Run** — PASS; `tsc` clean.
- [ ] **Step 5: Commit** — `feat(web): Gõ câu sentence generation prompt and parser`

---

### Task 4: SentenceTypingCard

**Files:**
- Create: `apps/web/src/components/practice/SentenceTypingCard.tsx`, `.test.tsx`
- Modify: `apps/web/src/styles/bloom.css` (`.sentence-*` rules near `.recall-*`)

**Interfaces:**
- Consumes: Task 2 (`SentenceItem`, `SentenceOutcome`, `SentenceHint`, `gradeSentence`, `partialCheck`, `scoreSentence`, `SENTENCE_FREE_LISTENS`); `synthesizeSpeech`, `toAudioDataUrl`; `Spinner`.
- Produces: `export function SentenceTypingCard(props: { item: SentenceItem; onDone(outcome: SentenceOutcome): void }): JSX.Element` — calls `onDone` exactly once, when the learner presses Tiếp tục after grading.

Behaviour per spec §3.3–3.8 and the mockup: prompt + textarea + Kiểm tra / Gợi ý · <step> / Nghe (còn n) / Bỏ qua; hint panels; result states (pass green, hinted amber with used-chips and schedule line, fail red with diff + notes + "Chưa dùng từ đang ôn" line); Câu mẫu box with "Nghe câu mẫu"; Tiếp tục. Audio: synthesize `item.answer` on mount (voice "female1"), keep the data URL; spinner on Nghe while pending; silent failure (Nghe disabled).

- [ ] **Step 1: Failing tests** (mock `@/lib/synthesizeSpeechClient`, stub `Audio`, fake timers)
  - `"hint steps open in order and stop at hintSteps"` (hintSteps 2: Từ vựng → Cách chia, then no Gợi ý button); chips show; forms appear after step 2.
  - `"check step marks matching words and can be re-run"` (hintSteps 3).
  - `"listen label counts down and turns amber after two plays"` → "Nghe (còn 2)" → "(còn 1)" → "(không tính điểm)"; Tab triggers the same.
  - `"correct with no help → pass, Enter then Enter reports once"` → onDone called once with `{verdict:"correct", usage:{hints:[],listens:0}}` after the second Enter, not before.
  - `"wrong answer shows the diff, notes and the missing main word line"`.
  - `"skip reports skipped"`; `"plays after grading do not change usage.listens"`; `"Nghe câu mẫu replays without limit"`.
  - `"textarea never inserts a newline on Enter"`; `"IME composing Enter does nothing"`.
- [ ] **Step 2: Run** `npx vitest run src/components/practice/SentenceTypingCard.test.tsx` — FAIL.
- [ ] **Step 3: Implement**; keep focus in the textarea on button clicks (mousedown preventDefault + refocus).
- [ ] **Step 4: Run** the test file + `bloom.fontSize.test.ts` — PASS; `tsc` clean.
- [ ] **Step 5: Commit** — `feat(web): SentenceTypingCard for the Gõ câu mode`

---

### Task 5: Queue hook, page wiring, summary, docs

**Files:**
- Create: `apps/web/src/lib/useSentenceQueue.ts`, `.test.ts`
- Modify: `apps/web/src/app/(app)/practice/page.tsx`, `page.test.tsx`
- Modify: `README.md` (Ôn tập section), spec Status → `Implemented (<date>).`, `.superpowers/sdd/progress.md` (one entry)

**Interfaces:**
- Consumes: Tasks 2–4; `generateSentenceBatch`, `SENTENCE_BATCH`.
- Produces:
  - `export function useSentenceQueue(): { start(words: VocabRecord[], bankHeadwords: string[], settings: UserSettings): void; items: SentenceItem[]; status: "idle" | "loading" | "ready" | "error"; done: boolean; error: string | null; retry(): void }` — `items` grows as batches arrive; `done` true when no more batches will come; `status "error"` only when the **first** batch failed twice; background failures (after one retry) set `done` and stop.
  - `PracticeMode` gains `"sentence"`; `SessionGradeResult` gains `sentence?: { outcome: SentenceOutcome; label: "pass" | "hinted" | "fail"; vi: string }` and `quality: 1 | 5 | null`.

- [ ] **Step 1: Failing tests**
  - queue: first batch of 10 then the next; dropped ids retried once in the next batch then skipped; background failure retried once then `done`; first-batch failure → `status "error"`, `retry()` refetches; a 23-word session issues batches of 10, 10, 3.
  - page: chip "Gõ câu" disabled without AI key / non-English target with the reason text; starting shows "AI đang viết câu cho bạn…" then the card; when the learner is ahead of the queue the loading card shows until the next item; finishing writes SM-2 with quality per `scoreSentence` and **skips** the write for `quality: null`; summary shows the three columns and "Đúng X / N câu · A tự làm, B nhờ gợi ý"; "Ôn tập lại ngay" restarts Gõ câu; flashcard/mixed/recall flows unchanged.
- [ ] **Step 2: Run** `npx vitest run src/lib/useSentenceQueue.test.ts "src/app/(app)/practice/page.test.tsx"` — FAIL.
- [ ] **Step 3: Implement** — page passes the pool words (session order) and up to 30 other bank headwords; renders `SentenceTypingCard key={item.mainWordId}`; session length = items actually generated; daily activity counts graded sentences; summary rows show main word, truncated `vi`, used-hints line and "Nghe câu mẫu" (TTS of the item's `answer`). Docs: README bullet in Vietnamese; spec status; ledger entry.
- [ ] **Step 4: Run** both files, then full `npx vitest run`, `npx tsc --noEmit -p .` — all pass.
- [ ] **Step 5: Commit** — `feat(web): Gõ câu mode in Ôn tập`
