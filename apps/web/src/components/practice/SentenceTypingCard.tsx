"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Spinner } from "@/components/shared/Spinner";
import { synthesizeSpeech, toAudioDataUrl } from "@/lib/synthesizeSpeechClient";
import {
  SENTENCE_FREE_LISTENS,
  gradeSentence,
  partialCheck,
  scoreSentence,
  type DiffToken,
  type SentenceHint,
  type SentenceItem,
  type SentenceOutcome,
} from "@/lib/sentenceGrade";

interface SentenceTypingCardProps {
  item: SentenceItem;
  onDone(outcome: SentenceOutcome): void;
}

const STEPS: SentenceHint[] = ["vocab", "forms", "check"];
const STEP_NAME: Record<SentenceHint, string> = {
  vocab: "Từ vựng",
  forms: "Cách chia",
  check: "Kiểm tra giữa chừng",
};

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Wrap occurrences of the word under review in a bold, tinted span. */
function highlightWord(
  text: string,
  word: string,
  className: string,
): ReactNode {
  const w = word.trim();
  if (!w) return text;
  const parts = text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${escapeRe(w)})(?![\\p{L}\\p{N}])`, "iu"));
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      <span key={i} className={className}>
        {p}
      </span>
    ) : (
      p
    ),
  );
}

function DiffLine({
  tokens,
  mainWord,
  side,
}: {
  tokens: DiffToken[];
  mainWord: string;
  side: "learner" | "model";
}) {
  // The main word is highlighted as one contiguous phrase, never word by word.
  const mw = mainWord.toLowerCase().split(/\s+/).filter(Boolean);
  const norm = (t: string) => t.toLowerCase().replace(/[.,!?]+$/, "");
  const inMain = new Set<number>();
  if (side === "model" && mw.length > 0) {
    for (let i = 0; i + mw.length <= tokens.length; i++) {
      if (mw.every((w, k) => norm(tokens[i + k].text) === w)) {
        for (let k = 0; k < mw.length; k++) inMain.add(i + k);
        i += mw.length - 1;
      }
    }
  }
  return (
    <>
      {tokens.map((t, i) => {
        const cls =
          side === "learner"
            ? t.kind === "same"
              ? ""
              : "sentence-tok-bad"
            : inMain.has(i)
              ? "sentence-tok-main"
              : t.kind === "same"
                ? ""
                : "sentence-tok-fix";
        return (
          <span key={i}>
            {i > 0 ? " " : ""}
            <span className={cls || undefined}>{t.text}</span>
          </span>
        );
      })}
    </>
  );
}

export function SentenceTypingCard({ item, onDone }: SentenceTypingCardProps) {
  const [typed, setTyped] = useState("");
  const [hints, setHints] = useState<SentenceHint[]>([]);
  const [listens, setListens] = useState(0);
  const [checked, setChecked] = useState<
    { text: string; ok: boolean }[] | null
  >(null);
  const [audioState, setAudioState] = useState<"pending" | "ready" | "failed">(
    "pending",
  );
  const [result, setResult] = useState<SentenceOutcome | null>(null);
  const [input, setInput] = useState("");

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const doneSent = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    let alive = true;
    synthesizeSpeech({ text: item.answer, language: "en", voice: "female1" })
      .then((r) => {
        if (!alive) return;
        const audio = new Audio(toAudioDataUrl(r.audioBase64));
        audio.preload = "auto";
        audioRef.current = audio;
        setAudioState("ready");
      })
      .catch(() => {
        if (alive) setAudioState("failed");
      });
    return () => {
      alive = false;
    };
    // One synthesis per card (the parent keys this component by main word id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Resolves true only when playback actually started. */
  async function playAudio(): Promise<boolean> {
    const audio = audioRef.current;
    if (!audio) return false;
    try {
      audio.currentTime = 0;
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }

  const focus = () => inputRef.current?.focus();

  function finish(verdict: SentenceOutcome["verdict"]) {
    if (result !== null) return;
    setInput(typed);
    setResult({ verdict, usage: { hints, listens } });
  }

  function next() {
    if (result === null || doneSent.current) return;
    doneSent.current = true;
    onDoneRef.current(result);
  }

  function submit() {
    if (result !== null || typed.trim() === "") return;
    finish(gradeSentence(typed, item).correct ? "correct" : "wrong");
  }

  const openCount = hints.length;
  const nextStep: SentenceHint | null =
    openCount < item.hintSteps ? STEPS[openCount] : null;
  const canRerun = nextStep === null && item.hintSteps === 3;
  const hintButtonLabel = nextStep
    ? `Gợi ý · ${STEP_NAME[nextStep]}`
    : "Kiểm tra lại giữa chừng";
  const showHintButton = nextStep !== null || canRerun;

  function handleHint() {
    if (result !== null) return;
    if (nextStep) {
      setHints((h) => [...h, nextStep]);
      if (nextStep === "check") setChecked(partialCheck(typed, item));
    } else if (canRerun) {
      setChecked(partialCheck(typed, item));
    }
    focus();
  }

  const listenReady = audioState === "ready";
  function handleListen() {
    if (!listenReady) return;
    if (result === null) {
      void playAudio().then((ok) => {
        if (ok) setListens((n) => n + 1);
      });
    } else {
      void playAudio();
    }
    focus();
  }

  const overFree = listens >= SENTENCE_FREE_LISTENS;
  const listenLabel = overFree
    ? "Nghe (không tính điểm)"
    : `Nghe (còn ${SENTENCE_FREE_LISTENS - listens})`;

  function handleSkip() {
    finish("skipped");
    focus();
  }

  const grade = result !== null ? gradeSentence(input, item) : null;
  const score = result !== null ? scoreSentence(result) : null;
  const correct = result?.verdict === "correct";
  const hinted = score?.label === "hinted";
  const stepNames = STEPS.slice(0, item.hintSteps)
    .map((s) => STEP_NAME[s])
    .join(" → ");

  const scheduleEffect =
    score === null
      ? ""
      : score.quality === 5
        ? "tính bình thường"
        : score.quality === 1
          ? "quay lại ôn sớm"
          : "không tính lần này";
  const scheduleReason =
    score === null
      ? ""
      : score.quality === 5
        ? " (không mở gợi ý từ vựng, nghe chưa quá 2 lần)"
        : score.quality === 1
          ? correct
            ? " (đã mở gợi ý Từ vựng)"
            : ""
          : " (nghe quá 2 lần)";

  const usedChips: string[] = [];
  if (result) {
    for (const h of result.usage.hints) usedChips.push(STEP_NAME[h]);
    if (result.usage.listens > 0)
      usedChips.push(`Nghe ${result.usage.listens} lần`);
  }

  const speaker = (
    <svg
      className="sentence-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5L6 9H3v6h3l5 4z" />
      <path d="M15.5 8.5a5 5 0 010 7" />
    </svg>
  );

  const hintPanel =
    result === null && openCount > 0 ? (
      <div className="sentence-hint" role="region" aria-label="Gợi ý">
        <span className="sentence-hint-title">
          {`Gợi ý ${openCount}/${item.hintSteps} · ${STEP_NAME[hints[openCount - 1]]}`}
          {hints[openCount - 1] === "vocab" ? " (dạng gốc, đã xáo trộn)" : ""}
        </span>
        {hints[openCount - 1] === "check" ? (
          <>
            <span className="sentence-check">
              {(checked ?? []).map((w, i) => (
                <span
                  key={i}
                  className={w.ok ? "sentence-check-ok" : "sentence-check-no"}
                >
                  {w.text}{" "}
                </span>
              ))}
            </span>
            <span className="sentence-hint-note">
              Xanh = từ và cách chia đã đúng, giữ nguyên. Phần chưa tô chưa khớp
              — app không nói sai ở đâu. Sửa xong có thể kiểm tra lại.
            </span>
          </>
        ) : (
          <>
            <div className="sentence-chips">
              {item.chips.map((c, i) => (
                <span
                  key={i}
                  className={`sentence-chip${c.bank ? " sentence-chip-bank" : ""}`}
                >
                  <span className="sentence-chip-word">{c.text}</span>
                  {hints[openCount - 1] === "forms" && c.form && (
                    <span className="sentence-chip-form">{c.form}</span>
                  )}
                </span>
              ))}
            </div>
            {hints[openCount - 1] === "vocab" && (
              <span className="sentence-hint-note">
                {`Viền hồng = từ trong Ngân hàng của bạn. Đã mở gợi ý từ vựng → "${item.mainWord}" sẽ quay lại ôn sớm.`}
              </span>
            )}
          </>
        )}
      </div>
    ) : null;

  const model: ReactNode =
    grade && !correct && input.trim() !== "" ? (
      <DiffLine tokens={grade.model} mainWord={item.mainWord} side="model" />
    ) : (
      highlightWord(item.answer, item.mainWord, "sentence-tok-main")
    );

  return (
    <div
      className={`sentence-card${result !== null ? " sentence-card-done" : ""}`}
    >
      {result === null && (
        <span className="sentence-label">Dịch sang tiếng Anh</span>
      )}
      <p
        className={
          result === null ? "sentence-vi" : "sentence-vi sentence-vi-done"
        }
      >
        {item.vi}
      </p>

      {hintPanel}

      {result === null ? (
        <label className="sentence-field">
          <span className="sentence-field-label">Gõ câu tiếng Anh</span>
          <textarea
            ref={inputRef}
            aria-label="Gõ câu tiếng Anh"
            className="sentence-input"
            rows={2}
            value={typed}
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={(e) => setTyped(e.target.value.replace(/[\r\n]+/g, " "))}
            onKeyDown={(e) => keyDown(e)}
          />
        </label>
      ) : (
        <>
          {/* Visually hidden, read-only: keeps focus so Enter/Tab keep working. */}
          <textarea
            ref={inputRef}
            aria-label="Enter: Tiếp tục · Tab: Nghe câu mẫu"
            className="sentence-sr"
            rows={1}
            value={input}
            readOnly
            autoFocus
            onKeyDown={(e) => keyDown(e)}
          />
          {grade && (
            <div
              role="status"
              aria-live="polite"
              className={`sentence-verdict ${correct ? (hinted ? "sentence-verdict-hint" : "sentence-verdict-ok") : "sentence-verdict-bad"}`}
            >
              <span className="sentence-verdict-text">
                {!correct && input.trim() === "" ? null : correct ? (
                  highlightWord(
                    input.trim(),
                    item.mainWord,
                    "sentence-tok-main",
                  )
                ) : (
                  <DiffLine
                    tokens={grade.learner}
                    mainWord={item.mainWord}
                    side="learner"
                  />
                )}
              </span>
              <span className="sentence-verdict-badge">
                {correct
                  ? hinted
                    ? "✓ Đúng nhờ gợi ý"
                    : "✓ Đạt"
                  : input.trim() === ""
                    ? "Bỏ qua"
                    : "✗ Chưa đạt"}
              </span>
            </div>
          )}

          {correct && !hinted && (
            <p className="sentence-line">
              Đúng nghĩa và dùng đúng từ đang ôn <b>{item.mainWord}</b> — không
              dùng gợi ý.
            </p>
          )}
          {correct && hinted && (
            <>
              <div className="sentence-used">
                <span className="sentence-used-label">Đã dùng:</span>
                {usedChips.map((u) => (
                  <span key={u} className="sentence-used-chip">
                    {u}
                  </span>
                ))}
              </div>
              <p className="sentence-line">
                Lịch ôn của <b>{item.mainWord}</b>: {scheduleEffect}
                {scheduleReason}.
              </p>
            </>
          )}
          {!correct && grade && (
            <ul className="sentence-notes">
              {grade.missingMainWord && input.trim() !== "" && (
                <li>
                  <b className="sentence-note-bad">Chưa dùng từ đang ôn</b> —
                  câu này cần <b>{item.mainWord}</b>.
                </li>
              )}
              {item.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}

          <div className="sentence-model">
            <div className="sentence-model-body">
              <span className="sentence-model-label">
                {correct && !hinted
                  ? "Câu mẫu (cách nói tự nhiên hơn)"
                  : "Câu mẫu"}
              </span>
              <span className="sentence-model-text">{model}</span>
            </div>
            <button
              type="button"
              className="sentence-btn sentence-btn-sm"
              disabled={!listenReady}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleListen}
            >
              {audioState === "pending" ? <Spinner inline /> : speaker}
              Nghe câu mẫu
            </button>
          </div>

          <div className="sentence-actions">
            <button
              type="button"
              className="sentence-btn sentence-btn-solid"
              onMouseDown={(e) => e.preventDefault()}
              onClick={next}
            >
              Tiếp tục
            </button>
            <span className="sentence-note">
              {!correct
                ? `"${item.mainWord}" ${scheduleEffect === "không tính lần này" ? "không tính lần này" : "sẽ quay lại ôn sớm"}`
                : "Enter: sang câu tiếp · Tab hoặc chạm loa: nghe câu mẫu (nghe lại không giới hạn, không tính)"}
            </span>
          </div>
          {audioState === "failed" && (
            <p className="sentence-audio-fail">Không tải được âm thanh</p>
          )}
        </>
      )}

      {result === null && (
        <>
          <div className="sentence-actions">
            <button
              type="button"
              className="sentence-btn sentence-btn-solid"
              disabled={typed.trim() === ""}
              onMouseDown={(e) => e.preventDefault()}
              onClick={submit}
            >
              Kiểm tra
            </button>
            {showHintButton && (
              <button
                type="button"
                className="sentence-btn"
                aria-keyshortcuts="Alt+S"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleHint}
              >
                {hintButtonLabel}
              </button>
            )}
            <button
              type="button"
              className={`sentence-btn${overFree ? " sentence-btn-amber" : ""}`}
              disabled={!listenReady}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleListen}
            >
              {audioState === "pending" ? <Spinner inline /> : speaker}
              {listenLabel}
            </button>
            <button
              type="button"
              className="sentence-btn sentence-btn-quiet"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSkip}
            >
              Bỏ qua
            </button>
          </div>
          {audioState === "failed" && (
            <p className="sentence-audio-fail">Không tải được âm thanh</p>
          )}
          {overFree && (
            <p className="sentence-notice">
              Đã nghe {SENTENCE_FREE_LISTENS}/{SENTENCE_FREE_LISTENS} lần. Nghe
              thêm thì câu này vẫn được chấm, nhưng không tính vào lịch ôn của
              &quot;từ chính&quot;.
            </p>
          )}
          <p className="sentence-note">
            {`Enter: Kiểm tra · Tab: Nghe · Alt+S: Gợi ý · Gợi ý mở lần lượt: ${stepNames} (câu này có ${item.hintSteps} bước)`}
          </p>
        </>
      )}
    </div>
  );

  function keyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter") {
      // Never insert a newline; ignore Enter that confirms an IME composition.
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.repeat) return;
      if (result === null) submit();
      else next();
    } else if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      if (!e.repeat && !e.nativeEvent.isComposing) handleListen();
    } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyS") {
      // Alt+S (Mac: Option+S) = Gợi ý. Match the physical key: on a Mac
      // Option+S produces "ß" as e.key, and it must never be typed.
      e.preventDefault();
      if (!e.repeat && !e.nativeEvent.isComposing && showHintButton) handleHint();
    }
  }
}
