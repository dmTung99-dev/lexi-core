# LexiCore — Ôn tập: "Gõ câu" sentence-translation mode (web) + Gõ từ replay fix

**Date:** 2026-11-30
**Status:** Draft — awaiting owner approval.
**UI mockup (approved):** https://claude.ai/artifact/XEfktt1znrk51fr3ZaQRcK
**Covers:** (1) A fourth Ôn tập mode, **Gõ câu**: translate an AI-written Vietnamese sentence built around a due word into English, with step-by-step hints and a limited "listen to the answer", graded locally against pre-generated accepted answers. (2) A small Gõ từ fix: the speaker after grading becomes a tappable button on phones.
**Platform:** web only (`apps/web`).

---

## 1. Why

- Gõ từ trains recall of single words. The owner now wants to **use** their words in full sentences, typed, with help when stuck — and honest scoring.
- Difficulty levels were considered and dropped: the owner prefers **one mode with hints**, sized per sentence by the system, plus the ability to **hear the answer** when unsure (e.g. to check before submitting).
- Gõ từ: after grading, phones cannot replay the pronunciation (desktop uses Tab; the speaker icon is decorative).

**Success:** sessions that start after one short wait and then never wait again; a learner who is unsure can climb hints or listen and still finish the sentence; the result screen tells them honestly what they did alone and what needed help; the word's review schedule moves only when the word was really recalled.

## 2. Goals / non-goals / anti-goals

**Goals**
- Each sentence is built around one **main word** (a due word from the session pool) and may weave in 1–2 other words from the learner's bank.
- All sentences for the session are generated up front (with background batching for long sessions); **no AI call while grading**.
- Hints in fixed order: **Từ vựng → Cách chia → Kiểm tra giữa chừng**; a separate **Nghe** button (Tab) plays the model answer.
- Local grading against a canonical answer plus 1–2 accepted variants; differences marked; per-sentence grammar notes shown on a miss.
- Scoring rules of §3.7 exactly.

**Non-goals**
- Flutter; difficulty picker; AI grading; reading the learner's own (wrong) sentence aloud; drag-and-drop word chips.

**Anti-goals**
- Waiting between sentences after the session has started.
- Counting a sentence as "remembered" when the main word was revealed by a hint or the answer was heard more than twice.
- Hints that silently give away more than their step says (e.g. "kiểm tra giữa chừng" pointing at the error).

## 3. Design

### 3.1 Setup (practice page)
- Fourth chip **"Gõ câu"** in "Kiểu bài" after Flashcard, Trộn AI, Gõ từ. Same topic / level / word-count filters and preview count.
- Pool: as Gõ từ (`inputType !== "sentence"`), English target language only (other targets: chip disabled with a one-line reason). Needs an AI key (`hasAiKey`); without one the chip is disabled with "Cần AI key — thêm trong Cài đặt".
- One line under the chips (mockup board 1): what the mode does; no difficulty control.

### 3.2 Generation (one AI call per batch, BYOK via `callInterviewAi`)
- At "Bắt đầu": request a batch of up to **10** sentences (session order); the first card shows as soon as the batch parses. Longer sessions: further batches of 10 are requested in the background, one at a time, starting immediately after the first.
- Each item (JSON) contains:
  - `mainWordId` (echo of the input id) and `mainWord`;
  - `vi`: the Vietnamese sentence (natural, ≤ 25 words, level suited to the main word's CEFR);
  - `answer`: the canonical English sentence — must use the main word (any correct inflection) and be a faithful translation;
  - `accepted`: 0–2 other correct translations that also use the main word;
  - `chips`: the content words of `answer` in base form, shuffled, each `{ text, form? , bank? }` — `form` is the Vietnamese conjugation/article note (e.g. "hiện tại · số ít", "số nhiều", "thêm a"); `bank: true` for the main word and any woven-in bank word;
  - `notes`: 1–3 short Vietnamese grammar notes about the traps in this sentence;
  - `hintSteps`: 1–3 (system-judged difficulty: short/simple sentences get fewer steps, e.g. only Từ vựng). Steps are always taken in order Từ vựng → Cách chia → Kiểm tra giữa chừng, truncated to `hintSteps`.
- Input to the prompt: for each word its headword, meaning, CEFR, examples; plus up to 30 other bank headwords the AI may weave in. Prompt rules: Vietnamese written by a native speaker, no English words in `vi`, sentences independent of each other.
- Validation per item: drop items whose `answer` doesn't contain the main word (case-insensitive, allowing the inflections Gõ từ's mask already recognises) or that fail to parse; a dropped word is retried once in the next batch, else skipped (and not counted).
- Failure of the first batch: error card with "Thử lại". Failure of a background batch: retried once; if it still fails the session ends after the generated sentences, with a one-line notice on the summary.

### 3.3 Card (mockup boards 3–7)
- Shows the Vietnamese sentence, a textarea that auto-wraps (no newlines: Enter / the phone's send key submits; `enterKeyHint="send"`), and buttons **Kiểm tra**, **Gợi ý · <next step name>**, **Nghe (còn n)**, **Bỏ qua**.
- Keys: **Enter** = Kiểm tra (then Tiếp tục after grading); **Tab** = Nghe (Shift+Tab still moves focus); IME composition guard as in Gõ từ.
- Buttons keep focus in the textarea (mousedown preventDefault + refocus), as in Gõ từ.

### 3.4 Hints
1. **Từ vựng:** shows `chips` (base forms, shuffled; bank words with the accent border). Marks the main word as revealed (§3.7).
2. **Cách chia:** the same chips now show their `form` notes.
3. **Kiểm tra giữa chừng:** local word-by-word comparison of the current text with the closest of `answer`/`accepted` (§3.6): words that match in order are highlighted green; nothing is marked wrong and no position of an error is given. Re-runnable any number of times; the button reads "Kiểm tra lại giữa chừng" after first use.
- When all `hintSteps` are open the Gợi ý button shows the re-run of step 3 (if step 3 is included) or disappears.

### 3.5 Nghe
- Plays the canonical `answer` via `synthesizeSpeech` (English, a fixed voice). Audio is synthesized when the card appears (prefetch) and reused for every play of that card.
- Label: "Nghe (còn 2)" → "Nghe (còn 1)" → "Nghe (không tính điểm)" (amber, with a one-line notice after the 2nd play). Plays before grading are counted; plays after grading are not.
- While audio is still synthesizing, the button shows the shared spinner.

### 3.6 Grading (local, no AI)
- Normalise both sides: lowercase, NFC, trim/collapse whitespace, straight/curly quotes equal, dashes equal, strip sentence-final punctuation, ignore commas, expand common contractions (don't→do not, it's→it is, we're→we are, can't→cannot, won't→will not, isn't/aren't/wasn't/weren't, I'm, they're, you're, that's, there's).
- **Correct** = the normalised input equals the normalised `answer` or any `accepted`.
- Otherwise **wrong**: compute a word-level diff against the closest candidate (fewest edits); show the learner's sentence with differing/extra words underlined in danger colour and missing positions marked `^`; show the canonical answer as **Câu mẫu**, with the corrected words highlighted; list `notes`. If the main word is absent from the input, the first line says "Chưa dùng từ đang ôn — câu này cần <mainWord>".
- **Skip** = wrong, shown the same way (no learner sentence if empty).

### 3.7 Scoring
| Before grading the learner used | Main word SM-2 (if correct) | Result label |
|---|---|---|
| nothing | quality 5 | Đạt |
| Cách chia and/or Kiểm tra giữa chừng only | quality 5 | Đúng nhờ gợi ý |
| Từ vựng (reveals the main word) | quality 1 | Đúng nhờ gợi ý |
| Nghe ≤ 2 times (no Từ vựng) | quality 5 | Đúng nhờ gợi ý |
| Nghe ≥ 3 times | **no SM-2 write** | Đúng nhờ gợi ý |
- Wrong or skipped → quality 1, label "Chưa đạt / bỏ qua" (Nghe ≥ 3 + wrong → still no SM-2 write).
- Precedence when several apply: no-write (Nghe ≥ 3) > quality 1 (Từ vựng) > quality 5.
- Woven-in bank words are never graded. Daily activity counts every graded sentence.

### 3.8 Result card (boards 9–11)
- Correct: green box "✓ Đạt" or amber "✓ Đúng nhờ gợi ý" with chips of what was used ("Từ vựng", "Cách chia", "Kiểm tra giữa chừng", "Nghe n lần") and one line on the schedule effect ("tính bình thường" / "quay lại ôn sớm" / "không tính lần này").
- Wrong: §3.6.
- **Câu mẫu** box always shown with a labelled button **"Nghe câu mẫu"** (Tab too), unlimited, uncounted.
- **Tiếp tục** (Enter) to move on — no auto-advance (matches Gõ từ's current flow).

### 3.9 Summary (board 12)
- Percentage = correct (Đạt + Đúng nhờ gợi ý) / graded; line "Đúng X / N câu · A tự làm, B nhờ gợi ý".
- Three columns: **Đạt**, **Đúng nhờ gợi ý**, **Chưa đạt / bỏ qua**; each row: main word, the Vietnamese sentence (truncated), a small amber line of what was used and its effect, and "Nghe câu mẫu".
- "Ôn tập lại ngay" restarts in Gõ câu (new sentences).

### 3.10 Gõ từ fix
- In `RecallTypingCard`, after grading (correct and wrong/skipped reveals) the decorative `SpeakerIcon` becomes a real button (`aria-label="Nghe lại phát âm"`, ≥ 44 px touch target) doing exactly what Tab does after grading (replay the preloaded pronunciation). Nothing else in Gõ từ changes.

## 4. Constraints
- Web only; BYOK AI via existing `callInterviewAi`; TTS via existing `synthesizeSpeech` (live Cloud Run, not cached); no backend or Firestore schema change (SM-2 via existing batch write).
- Bloom tokens; every `font-size` via `--type-scale`; phone inputs 16px; touch targets ≥ 44 px; spinner = shared `Spinner`.
- Tests: prompt/parse/validation, normalisation + diff + grading, hint sequencing, listen counting, scoring table, card keyboard flow (fake timers), page wiring and summary groups, Gõ từ replay button.

## 5. Approaches considered
- **A. One AI call per sentence + AI grading every submission** — simplest, but two calls per sentence and a wait on every Kiểm tra.
- **B. Whole session generated up front + AI grading** — no waits after start, still a wait per grade.
- **C. Batches of 3 + hybrid grading (local match, else AI)** — my first recommendation.
- **Chosen (owner): generate everything up front, grade locally with no AI** — the owner's reasoning: hints and listening already cover uncertainty, so a lenient AI grader isn't needed. Added with owner's approval: 1–2 accepted variants and per-sentence grammar notes, both generated up front; background batches of 10 for long sessions (my call).

## 6. Calls made by me
- Batch size 10; one retry per failed batch; dropped items retried once.
- Contraction list and punctuation rules in §3.6.
- `hintSteps` 1–3 chosen by the AI per sentence; step 3 re-runnable.
- Nghe prefetch on card show; fixed English voice.
- Mode disabled for non-English targets and without an AI key.
- Result card always waits for Tiếp tục.

## 7. Left to the builder
- Exact prompt wording within §3.2; diff algorithm (word-level LCS is enough); file split (expected: `lib/sentenceTyping*.ts` for prompt/parse/grade/diff/scoring, a `SentenceTypingCard` component, page wiring); exact styling per the mockup.
