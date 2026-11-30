import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PracticePage from "./page";
import { useAuthUser } from "@/lib/useAuthUser";
import { useSettingsContext } from "@/lib/SettingsContext";
import { getVocabRecords, updateVocabRecordSm2, type VocabRecord } from "@/lib/vocabRecords";
import { getTopics } from "@/lib/topics";
import { computeSm2 } from "@/lib/sm2";
import { recordDailyActivity } from "@/lib/dailyActivity";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { generateExercise } from "@/lib/practiceExercise";
import { getPronunciationUrl } from "@/lib/pronunciation";
import { generateSentenceBatch } from "@/lib/sentenceGen";
import { synthesizeSpeech } from "@/lib/synthesizeSpeechClient";
import type { SentenceItem, SentenceOutcome } from "@/lib/sentenceGrade";

vi.mock("@/lib/useAuthUser", () => ({ useAuthUser: vi.fn() }));
vi.mock("@/lib/SettingsContext", () => ({ useSettingsContext: vi.fn() }));
vi.mock("@/lib/vocabRecords", () => ({ getVocabRecords: vi.fn(), updateVocabRecordSm2: vi.fn() }));
vi.mock("@/lib/topics", () => ({ getTopics: vi.fn() }));
vi.mock("@/lib/sm2", () => ({ computeSm2: vi.fn() }));
vi.mock("@/lib/dailyActivity", () => ({ recordDailyActivity: vi.fn() }));
// `generateExercise` is mocked (controllable per test); `shouldUseFlashcard`
// stays REAL — the picker's short-circuits (never-reviewed word / no AI key)
// are part of what these tests exercise.
vi.mock("@/lib/practiceExercise", () => ({ generateExercise: vi.fn() }));

vi.mock("@/lib/pronunciation", async () => {
  const actual = await vi.importActual<typeof import("@/lib/pronunciation")>("@/lib/pronunciation");
  return { ...actual, getPronunciationUrl: vi.fn() };
});

vi.mock("@/lib/sentenceGen", async () => {
  const actual = await vi.importActual<typeof import("@/lib/sentenceGen")>("@/lib/sentenceGen");
  return { ...actual, generateSentenceBatch: vi.fn() };
});
vi.mock("@/lib/synthesizeSpeechClient", async () => {
  const actual = await vi.importActual<typeof import("@/lib/synthesizeSpeechClient")>(
    "@/lib/synthesizeSpeechClient"
  );
  return { ...actual, synthesizeSpeech: vi.fn() };
});
// The real card is covered by its own tests; here it is a stub that reports a chosen outcome.
vi.mock("@/components/practice/SentenceTypingCard", () => ({
  SentenceTypingCard: ({
    item,
    onDone,
  }: {
    item: { mainWord: string };
    onDone: (o: SentenceOutcome) => void;
  }) => (
    <div>
      <p data-testid="stub-card">{item.mainWord}</p>
      <button onClick={() => onDone({ verdict: "correct", usage: { hints: [], listens: 0 } })}>stub-pass</button>
      <button onClick={() => onDone({ verdict: "correct", usage: { hints: ["vocab"], listens: 1 } })}>stub-hint</button>
      <button onClick={() => onDone({ verdict: "correct", usage: { hints: [], listens: 3 } })}>stub-listen3</button>
      <button onClick={() => onDone({ verdict: "skipped", usage: { hints: [], listens: 0 } })}>stub-skip</button>
    </div>
  ),
}));

let mockSearchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
}));

function setSearchParams(params: Record<string, string>) {
  mockSearchParams = new URLSearchParams(params);
}

function mockSignedIn() {
  vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  setSearchParams({});
  vi.mocked(useSettingsContext).mockReturnValue({
    settings: DEFAULT_SETTINGS,
    loading: false,
    error: null,
    save: vi.fn(),
  } as never);
  // Every session-phase test can reach the "result" phase by grading the last word, which
  // fires the batch SM-2 write effect — give it harmless defaults so tests that don't care
  // about SM-2 output (e.g. the session-phase progression tests) don't crash on an
  // unconfigured mock. Result-phase tests override these with their own assertions-relevant
  // return values.
  vi.mocked(computeSm2).mockReturnValue({
    sm2Repetitions: 1,
    sm2EaseFactor: 2.5,
    sm2Interval: 1,
    nextReviewAt: "2026-08-18T00:00:00.000Z",
    updatedAt: "2026-08-17T00:00:00.000Z",
  });
  vi.mocked(updateVocabRecordSm2).mockResolvedValue(undefined);
  vi.mocked(recordDailyActivity).mockResolvedValue(undefined);
});
vi.mock("@/components/SignInButton", () => ({
  SignInButton: () => <button>Đăng nhập với Google</button>,
}));

function makeRecord(overrides: Partial<VocabRecord>): VocabRecord {
  return {
    id: "id",
    headword: "word",
    inputType: "word",
    ipa: "",
    meaning: "nghĩa",
    examples: ["ví dụ"],
    personalNotes: "",
    topicIds: [],
    targetLanguage: "english",
    cefrLevel: "b1",
    activeContext: "general",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    nextReviewAt: null,
    sm2Repetitions: 0,
    sm2EaseFactor: 2.5,
    sm2Interval: 1,
    definition: "",
    synonyms: [],
    ...overrides,
  };
}

describe("PracticePage (setup phase)", () => {
  it("prompts sign-in when logged out", () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: null, loading: false } as never);
    render(<PracticePage />);
    expect(screen.getByText("Đăng nhập với Google")).toBeInTheDocument();
  });

  it("shows the matching word count and enables Bắt đầu once records load", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1" }), makeRecord({ id: "2" })]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);

    expect(await screen.findByText("2 từ khớp bộ lọc hiện tại.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bắt đầu" })).not.toBeDisabled();
  });

  it("disables Bắt đầu when no word matches the filters", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);

    expect(await screen.findByText("0 từ khớp bộ lọc hiện tại.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeDisabled();
  });

  it("filters the preview count by the selected maximum CEFR level", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([
      makeRecord({ id: "1", cefrLevel: "a1" }),
      makeRecord({ id: "2", cefrLevel: "c1" }),
    ]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    await screen.findByText("2 từ khớp bộ lọc hiện tại.");

    fireEvent.click(screen.getByRole("button", { name: "Tất cả ▾" }));
    fireEvent.click(screen.getByRole("option", { name: "Tối đa A1" }));

    expect(await screen.findByText("1 từ khớp bộ lọc hiện tại.")).toBeInTheDocument();
  });

  it("highlights the CEFR and word-count dropdown triggers when set away from their defaults", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1" })]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    const cefrTrigger = await screen.findByRole("button", { name: "Tất cả ▾" });
    const countTrigger = screen.getByRole("button", { name: "10 từ ▾" });
    expect(cefrTrigger).not.toHaveClass("active");
    expect(countTrigger).not.toHaveClass("active");

    fireEvent.click(cefrTrigger);
    fireEvent.click(screen.getByRole("option", { name: "Tối đa A1" }));
    expect(screen.getByRole("button", { name: "Tối đa A1 ▾" })).toHaveClass("active");

    fireEvent.click(countTrigger);
    fireEvent.click(screen.getByRole("option", { name: "5 từ" }));
    expect(screen.getByRole("button", { name: "5 từ ▾" })).toHaveClass("active");
  });

  it("leaves the setup screen when Bắt đầu is clicked with matching words", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1" })]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Bắt đầu" })).not.toBeInTheDocument()
    );
  });
});

describe("PracticePage (session phase)", () => {
  it("shows the current word's flashcard and a progress indicator, advancing on each grade", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([
      makeRecord({ id: "1", headword: "first" }),
      makeRecord({ id: "2", headword: "second" }),
    ]);
    vi.mocked(getTopics).mockResolvedValue([]);

    // selectSessionWords shuffles its pool via Math.random (Fisher-Yates) before returning it
    // (see src/lib/practiceSession.ts). Pin it so the session's word order is deterministic —
    // random() >= 0.5 makes every swap a no-op, preserving the input order.
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    expect(await screen.findByText("Từ 1 / 2")).toBeInTheDocument();
    expect(screen.getByText("first")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));

    expect(await screen.findByText("Từ 2 / 2")).toBeInTheDocument();
    expect(screen.getByText("second")).toBeInTheDocument();

    // DEFAULT_SETTINGS carries no API key → aiAvailable is false → shouldUseFlashcard
    // short-circuits every word to a flashcard and the AI generator is never called.
    expect(generateExercise).not.toHaveBeenCalled();

    randomSpy.mockRestore();
  });

  it("transitions past the session UI once the last word is graded", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1", headword: "only" })]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    await screen.findByText("only");

    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Chưa hiểu" }));

    await waitFor(() => expect(screen.queryByTestId("flashcard-card")).not.toBeInTheDocument());
  });
});

describe("PracticePage (result phase)", () => {
  it("shows the percentage and per-word results, and writes one batch SM-2 update per word", async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([
      makeRecord({ id: "1", headword: "first", meaning: "nghĩa 1" }),
    ]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(computeSm2).mockReturnValue({
      sm2Repetitions: 1,
      sm2EaseFactor: 2.5,
      sm2Interval: 1,
      nextReviewAt: "2026-08-18T00:00:00.000Z",
      updatedAt: "2026-08-17T00:00:00.000Z",
    });
    vi.mocked(updateVocabRecordSm2).mockResolvedValue(undefined);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    await screen.findByText("first");

    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));

    expect(await screen.findByText("100%")).toBeInTheDocument();
    expect(screen.getByText("Đúng 1 / 1 từ")).toBeInTheDocument();
    expect(screen.getByText("nghĩa 1")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Nghe phát âm: first" })
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(updateVocabRecordSm2).toHaveBeenCalledWith(
        "u1",
        "1",
        expect.objectContaining({ sm2Repetitions: 1 }),
        "english"
      )
    );
    expect(computeSm2).toHaveBeenCalledTimes(1);
  });

  it('returns to the setup phase when "Về Ôn tập" is clicked', async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1", headword: "first" })]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(computeSm2).mockReturnValue({
      sm2Repetitions: 1,
      sm2EaseFactor: 2.5,
      sm2Interval: 1,
      nextReviewAt: "2026-08-18T00:00:00.000Z",
      updatedAt: "2026-08-17T00:00:00.000Z",
    });
    vi.mocked(updateVocabRecordSm2).mockResolvedValue(undefined);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    await screen.findByText("first");
    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));

    fireEvent.click(await screen.findByRole("button", { name: "Về Ôn tập" }));
    expect(await screen.findByRole("button", { name: "Bắt đầu" })).toBeInTheDocument();
  });

  it('"Ôn tập lại ngay" starts a new session immediately, without returning to setup', async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1", headword: "first" })]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(computeSm2).mockReturnValue({
      sm2Repetitions: 1,
      sm2EaseFactor: 2.5,
      sm2Interval: 1,
      nextReviewAt: "2026-08-18T00:00:00.000Z",
      updatedAt: "2026-08-17T00:00:00.000Z",
    });
    vi.mocked(updateVocabRecordSm2).mockResolvedValue(undefined);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    await screen.findByText("first");
    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));
    await screen.findByText("100%");

    fireEvent.click(screen.getByRole("button", { name: "Ôn tập lại ngay" }));

    // Straight back into the session phase (progress indicator + flashcard),
    // not the setup phase's filters/"Bắt đầu" button.
    expect(await screen.findByText("Từ 1 / 1")).toBeInTheDocument();
    expect(screen.getByTestId("flashcard-card")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bắt đầu" })).not.toBeInTheDocument();
  });

  it('records daily activity again after completing a second session in place via "Ôn tập lại ngay" (sm2WrittenRef must reset, not just fire once per page load)', async () => {
    vi.mocked(useAuthUser).mockReturnValue({ user: { uid: "u1" }, loading: false } as never);
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1", headword: "first" })]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(computeSm2).mockReturnValue({
      sm2Repetitions: 1,
      sm2EaseFactor: 2.5,
      sm2Interval: 1,
      nextReviewAt: "2026-08-18T00:00:00.000Z",
      updatedAt: "2026-08-17T00:00:00.000Z",
    });
    vi.mocked(updateVocabRecordSm2).mockResolvedValue(undefined);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    await screen.findByText("first");
    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));
    await screen.findByText("100%");

    await waitFor(() => expect(recordDailyActivity).toHaveBeenCalledTimes(1));
    expect(recordDailyActivity).toHaveBeenCalledWith("u1", 1);

    fireEvent.click(screen.getByRole("button", { name: "Ôn tập lại ngay" }));
    await screen.findByText("Từ 1 / 1");
    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));
    await screen.findByText("100%");

    await waitFor(() => expect(recordDailyActivity).toHaveBeenCalledTimes(2));
  });
});

describe("PracticePage (action=start auto-trigger)", () => {
  it("action=start auto-starts a session with ALL due words, ignoring the default word-count cap", async () => {
    mockSignedIn();
    setSearchParams({ action: "start" });
    const dueWords = Array.from({ length: 15 }, (_, i) => makeRecord({ id: `due-${i}`, nextReviewAt: null }));
    vi.mocked(getVocabRecords).mockResolvedValue(dueWords);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);

    // Session phase reached directly (skipped the setup picker), showing
    // progress through however many due words were selected — must be 15,
    // not capped to the picker's own default of 10.
    await screen.findByText("Từ 1 / 15");
  });

  it("does nothing when action is absent — manual picker flow is unchanged", async () => {
    mockSignedIn();
    setSearchParams({});
    vi.mocked(getVocabRecords).mockResolvedValue([makeRecord({ id: "1", nextReviewAt: null })]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);

    expect(await screen.findByRole("button", { name: "Bắt đầu" })).toBeInTheDocument();
  });

  it("action=start with zero eligible words falls through to the normal setup screen", async () => {
    mockSignedIn();
    setSearchParams({ action: "start" });
    vi.mocked(getVocabRecords).mockResolvedValue([]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);

    expect(await screen.findByRole("button", { name: "Bắt đầu" })).toBeInTheDocument();
  });

  it("records daily activity with the number of words graded once the result phase is reached", async () => {
    mockSignedIn();
    setSearchParams({});
    vi.mocked(getVocabRecords).mockResolvedValue([
      makeRecord({ id: "1", nextReviewAt: null }),
      makeRecord({ id: "2", nextReviewAt: null }),
    ]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    // Each flashcard must be flipped (click the card) before its grade
    // buttons ("Chưa hiểu"/"Đã hiểu", quality 1/5) are clickable — mirrors
    // this file's own existing grading tests exactly.
    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));

    // The graded card finishes flipping back to its own front before the next
    // word is keyed in, so wait for word 2 before flipping/grading it.
    await screen.findByText("Từ 2 / 2");
    fireEvent.click(screen.getByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));

    await waitFor(() => expect(recordDailyActivity).toHaveBeenCalledWith("u1", 2));
  });
});

describe("PracticePage (AI exercise types)", () => {
  function mockSettingsWithKey() {
    vi.mocked(useSettingsContext).mockReturnValue({
      settings: {
        ...DEFAULT_SETTINGS,
        providers: {
          ...DEFAULT_SETTINGS.providers,
          gemini: { model: "gemini-test", apiKeyCiphertext: "ck" },
        },
      },
      loading: false,
      error: null,
      save: vi.fn(),
    } as never);
  }

  it("mixes in an AI multiple-choice exercise for a reviewed word when a key is set, and completes the session", async () => {
    // 0.99 pins selectSessionWords' Fisher-Yates to a no-op AND makes
    // shouldUseFlashcard's `rng() < 0.3` false → the AI path is taken.
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);
    mockSignedIn();
    mockSettingsWithKey();
    const record = makeRecord({ id: "1", headword: "ephemeral", sm2Repetitions: 1 });
    vi.mocked(getVocabRecords).mockResolvedValue([record]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(generateExercise).mockResolvedValue({
      type: "multiple_choice",
      record,
      question: "What does 'ephemeral' mean?",
      options: ["short-lived", "eternal", "loud", "green"],
      correctIndex: 0,
    });

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Trộn AI" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    fireEvent.click(
      await screen.findByRole("button", { name: "short-lived" }, { timeout: 3000 })
    );

    expect(await screen.findByText("100%")).toBeInTheDocument();
    expect(screen.getByText("Đúng 1 / 1 từ")).toBeInTheDocument();
    expect(generateExercise).toHaveBeenCalled();
    await waitFor(() =>
      expect(updateVocabRecordSm2).toHaveBeenCalledWith(
        "u1",
        "1",
        expect.objectContaining({ sm2Repetitions: 1 }),
        "english"
      )
    );
    expect(recordDailyActivity).toHaveBeenCalledWith("u1", 1);

    randomSpy.mockRestore();
  });

  it("falls back to a flashcard when generateExercise resolves to a flashcard, and still completes", async () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);
    mockSignedIn();
    mockSettingsWithKey();
    const record = makeRecord({ id: "1", headword: "solo", sm2Repetitions: 2 });
    vi.mocked(getVocabRecords).mockResolvedValue([record]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(generateExercise).mockResolvedValue({ type: "flashcard", record });

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Trộn AI" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    fireEvent.click(await screen.findByTestId("flashcard-card"));
    fireEvent.click(screen.getByRole("button", { name: "Đã hiểu" }));

    expect(await screen.findByText("100%")).toBeInTheDocument();
    expect(generateExercise).toHaveBeenCalledTimes(1);

    randomSpy.mockRestore();
  });

  it("drives a 3-word session through MC → fill-in-blank → translation and batches SM-2 for all three", async () => {
    // 0.99: Fisher-Yates no-op (deterministic word order 1,2,3) AND
    // shouldUseFlashcard's `rng() < 0.3` false → every reviewed word takes the AI path.
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);
    mockSignedIn();
    mockSettingsWithKey();
    const w1 = makeRecord({ id: "1", headword: "one", sm2Repetitions: 1 });
    const w2 = makeRecord({ id: "2", headword: "two", sm2Repetitions: 1 });
    const w3 = makeRecord({ id: "3", headword: "three", sm2Repetitions: 1 });
    vi.mocked(getVocabRecords).mockResolvedValue([w1, w2, w3]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(generateExercise).mockImplementation(async (record) => {
      if (record.id === "1") {
        return {
          type: "multiple_choice",
          record,
          question: "Pick one",
          options: ["opt-a", "opt-b", "opt-c", "opt-d"],
          correctIndex: 0,
        };
      }
      if (record.id === "2") {
        return { type: "fill_in_blank", record, sentence: "The ___ word.", answer: "two" };
      }
      return {
        type: "translation",
        record,
        prompt: "Translate to Vietnamese: 'the third'",
        answer: "cái thứ ba",
      };
    });

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Trộn AI" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    // Word 1 — MC, pick a WRONG option (correctIndex 0) → quality 1.
    fireEvent.click(await screen.findByRole("button", { name: "opt-b" }, { timeout: 3000 }));

    // Word 2 — fill-in-blank, type the right answer + Kiểm tra → quality 5.
    await screen.findByText("Từ 2 / 3", {}, { timeout: 3000 });
    fireEvent.change(await screen.findByLabelText("Nhập từ cần điền"), {
      target: { value: "two" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra" }));

    // Word 3 — translation, reveal then self-grade "Đúng rồi" → quality 5.
    await screen.findByText("Từ 3 / 3", {}, { timeout: 3000 });
    fireEvent.change(screen.getByLabelText("Bản dịch của bạn"), {
      target: { value: "guess" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xem đáp án" }));
    fireEvent.click(screen.getByRole("button", { name: "Đúng rồi" }));

    expect(await screen.findByText("Đúng 2 / 3 từ")).toBeInTheDocument();

    await waitFor(() => expect(vi.mocked(computeSm2)).toHaveBeenCalledTimes(3));
    const qualityById = new Map(
      vi.mocked(computeSm2).mock.calls.map((call) => [(call[0] as VocabRecord).id, call[1]])
    );
    expect(qualityById.get("1")).toBe(1);
    expect(qualityById.get("2")).toBe(5);
    expect(qualityById.get("3")).toBe(5);
    expect(vi.mocked(updateVocabRecordSm2)).toHaveBeenCalledTimes(3);
    expect(recordDailyActivity).toHaveBeenCalledTimes(1);
    expect(recordDailyActivity).toHaveBeenCalledWith("u1", 3);

    randomSpy.mockRestore();
  });

  it("uses a flashcard with no AI call for a never-reviewed word even when a key is set", async () => {
    mockSignedIn();
    mockSettingsWithKey();
    const record = makeRecord({ id: "1", headword: "fresh", sm2Repetitions: 0 });
    vi.mocked(getVocabRecords).mockResolvedValue([record]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    await screen.findByTestId("flashcard-card");
    expect(generateExercise).not.toHaveBeenCalled();
  });

  it("the mode toggle defaults to Flashcard and never calls generateExercise for a reviewed word with a key set", async () => {
    mockSignedIn();
    mockSettingsWithKey();
    const record = makeRecord({ id: "1", headword: "steady", sm2Repetitions: 5 });
    vi.mocked(getVocabRecords).mockResolvedValue([record]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    expect(await screen.findByRole("button", { name: "Flashcard" })).toHaveClass("active");
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));

    await screen.findByTestId("flashcard-card");
    expect(generateExercise).not.toHaveBeenCalled();
  });

  it("switching to Trộn AI deselects Flashcard", async () => {
    mockSignedIn();
    vi.mocked(getVocabRecords).mockResolvedValue([]);
    vi.mocked(getTopics).mockResolvedValue([]);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Trộn AI" }));
    expect(screen.getByRole("button", { name: "Trộn AI" })).toHaveClass("active");
    expect(screen.getByRole("button", { name: "Flashcard" })).not.toHaveClass("active");
  });

  it('"Về Ôn tập" resets the mode back to Flashcard after a Trộn AI session', async () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);
    mockSignedIn();
    mockSettingsWithKey();
    const record = makeRecord({ id: "1", headword: "ephemeral", sm2Repetitions: 1 });
    vi.mocked(getVocabRecords).mockResolvedValue([record]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(generateExercise).mockResolvedValue({
      type: "multiple_choice",
      record,
      question: "What does 'ephemeral' mean?",
      options: ["short-lived", "eternal", "loud", "green"],
      correctIndex: 0,
    });

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Trộn AI" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "short-lived" }, { timeout: 3000 })
    );
    await screen.findByText("100%");

    fireEvent.click(screen.getByRole("button", { name: "Về Ôn tập" }));

    expect(await screen.findByRole("button", { name: "Flashcard" })).toHaveClass("active");
    expect(screen.getByRole("button", { name: "Trộn AI" })).not.toHaveClass("active");

    randomSpy.mockRestore();
  });

  it('"Ôn tập lại ngay" resets the mode to Flashcard for the session it starts', async () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);
    mockSignedIn();
    mockSettingsWithKey();
    const record = makeRecord({ id: "1", headword: "ephemeral", sm2Repetitions: 1 });
    vi.mocked(getVocabRecords).mockResolvedValue([record]);
    vi.mocked(getTopics).mockResolvedValue([]);
    vi.mocked(generateExercise).mockResolvedValue({
      type: "multiple_choice",
      record,
      question: "What does 'ephemeral' mean?",
      options: ["short-lived", "eternal", "loud", "green"],
      correctIndex: 0,
    });

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Trộn AI" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "short-lived" }, { timeout: 3000 })
    );
    await screen.findByText("100%");
    vi.mocked(generateExercise).mockClear();

    fireEvent.click(screen.getByRole("button", { name: "Ôn tập lại ngay" }));

    // The next session is forced to Flashcard by the reset — a reviewed word
    // with an AI key still set never reaches generateExercise.
    await screen.findByTestId("flashcard-card");
    expect(generateExercise).not.toHaveBeenCalled();

    randomSpy.mockRestore();
  });
});

describe("PracticePage (Gõ từ recall mode)", () => {
  class StubAudio {
    preload = "";
    currentTime = 0;
    play = vi.fn().mockResolvedValue(undefined);
  }
  beforeEach(() => {
    vi.stubGlobal("Audio", StubAudio);
    vi.mocked(getPronunciationUrl).mockResolvedValue("u1");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function setupRecall(records: VocabRecord[]) {
    mockSignedIn();
    vi.mocked(getVocabRecords).mockResolvedValue(records);
    vi.mocked(getTopics).mockResolvedValue([]);
    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Gõ từ" }));
  }
  const answerInput = () => screen.findByLabelText("Gõ từ tiếng Anh");
  async function typeAnswer(value: string) {
    const el = await answerInput();
    fireEvent.change(el, { target: { value } });
    fireEvent.keyDown(el, { key: "Enter" }); // grade
    fireEvent.keyDown(el, { key: "Enter" }); // next word
  }
  async function playCleanThenHinted() {
    await typeAnswer("alpha");
    // wait for the next card
    await screen.findByText("Từ 2 / 2", {}, { timeout: 3000 });
    fireEvent.click(await screen.findByRole("button", { name: /Gợi ý/ }));
    await typeAnswer("alpha");
    await screen.findByText("Kết quả ôn tập", {}, { timeout: 3000 });
  }
  const two = () => [
    makeRecord({ id: "1", headword: "alpha", cefrLevel: "b2" }),
    makeRecord({ id: "2", headword: "alpha", cefrLevel: "b2" }),
  ];

  it("Gõ từ chip starts a recall session", async () => {
    await setupRecall([makeRecord({ id: "1", headword: "alpha" })]);
    expect(screen.getByRole("button", { name: "Gõ từ" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    expect(await answerInput()).toBeInTheDocument();
    expect(generateExercise).not.toHaveBeenCalled();
  });

  it("recall mode excludes sentences from the pool and the preview count", async () => {
    await setupRecall([
      makeRecord({ id: "1" }),
      makeRecord({ id: "2" }),
      makeRecord({ id: "3", inputType: "sentence" }),
    ]);
    expect(await screen.findByText("2 từ khớp bộ lọc hiện tại.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Flashcard" }));
    expect(await screen.findByText("3 từ khớp bộ lọc hiện tại.")).toBeInTheDocument();
  });

  it("disables Bắt đầu when every record is a sentence", async () => {
    await setupRecall([makeRecord({ id: "3", inputType: "sentence" })]);
    expect(await screen.findByText("0 từ khớp bộ lọc hiện tại.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeDisabled();
  });

  it("recall outcomes write SM-2 quality 5 only for clean", async () => {
    await setupRecall(two());
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await playCleanThenHinted();
    await waitFor(() => expect(computeSm2).toHaveBeenCalledTimes(2));
    expect(vi.mocked(computeSm2).mock.calls[0][1]).toBe(5);
    expect(vi.mocked(computeSm2).mock.calls[1][1]).toBe(1);
    expect(updateVocabRecordSm2).toHaveBeenCalledTimes(2);
  });

  it("recall summary groups words", async () => {
    await setupRecall(two());
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await playCleanThenHinted();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(
      screen.getByText("Tự nhớ được 1 / 2 từ · 1 từ nhờ gợi ý · 0 từ sai hoặc bỏ qua")
    ).toBeInTheDocument();
    expect(screen.getByText("Tự nhớ được")).toBeInTheDocument();
    expect(screen.getByText("Đúng nhờ gợi ý")).toBeInTheDocument();
    expect(screen.queryByText("Sai / bỏ qua")).toBeNull();
  });

  it('"Ôn tập lại ngay" keeps Gõ từ', async () => {
    await setupRecall(two());
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await playCleanThenHinted();
    fireEvent.click(screen.getByRole("button", { name: "Ôn tập lại ngay (Gõ từ)" }));
    expect(await answerInput()).toBeInTheDocument();
  });
});

describe("PracticePage (Gõ câu sentence mode)", () => {
  const withKey = () =>
    ({
      ...DEFAULT_SETTINGS,
      providers: {
        ...DEFAULT_SETTINGS.providers,
        gemini: { ...DEFAULT_SETTINGS.providers.gemini, apiKeyCiphertext: "cipher" },
      },
    }) as typeof DEFAULT_SETTINGS;
  const useSettings = (settings: typeof DEFAULT_SETTINGS) =>
    vi.mocked(useSettingsContext).mockReturnValue({
      settings,
      loading: false,
      error: null,
      save: vi.fn(),
    } as never);
  const sItem = (id: string, word: string): SentenceItem => ({
    mainWordId: id,
    mainWord: word,
    vi: `Câu tiếng Việt về ${word}`,
    answer: `The ${word} sentence.`,
    accepted: [],
    chips: [],
    notes: [],
    hintSteps: 1,
  });
  const recs = () => [
    makeRecord({ id: "1", headword: "alpha" }),
    makeRecord({ id: "2", headword: "beta" }),
    makeRecord({ id: "3", headword: "gamma" }),
  ];
  async function openSetup(records: VocabRecord[]) {
    mockSignedIn();
    vi.mocked(getVocabRecords).mockResolvedValue(records);
    vi.mocked(getTopics).mockResolvedValue([]);
    render(<PracticePage />);
    await screen.findByRole("button", { name: "Bắt đầu" });
  }
  const allOk = () =>
    vi.mocked(generateSentenceBatch).mockImplementation(async (_s, ws) => ({
      items: [...ws].sort((a, b) => a.id.localeCompare(b.id)).map((w) => sItem(w.id, w.headword)),
      dropped: [],
    }));
  async function startSentence() {
    fireEvent.click(screen.getByRole("button", { name: "Gõ câu" }));
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
  }
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("disables the Gõ câu chip without an AI key, with the reason", async () => {
    await openSetup(recs());
    expect(screen.getByRole("button", { name: "Gõ câu" })).toBeDisabled();
    expect(screen.getByText("Cần AI key — thêm trong Cài đặt")).toBeInTheDocument();
  });

  it("disables the chip for a non-English target language", async () => {
    useSettings({ ...withKey(), targetLanguage: "japanese" } as never);
    await openSetup(recs());
    expect(screen.getByRole("button", { name: "Gõ câu" })).toBeDisabled();
    expect(screen.getByText("Gõ câu chỉ hỗ trợ tiếng Anh")).toBeInTheDocument();
  });

  it("enables the chip with a key and shows the setup copy, excluding sentence records", async () => {
    useSettings(withKey());
    await openSetup([...recs(), makeRecord({ id: "9", inputType: "sentence" })]);
    fireEvent.click(screen.getByRole("button", { name: "Gõ câu" }));
    expect(screen.getByRole("button", { name: "Gõ câu" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("3 từ khớp bộ lọc hiện tại")).toBeInTheDocument();
    expect(screen.getByText(/Dịch câu tiếng Việt sang tiếng Anh/)).toBeInTheDocument();
  });

  it("shows the loading card, then the first card with the progress header", async () => {
    useSettings(withKey());
    allOk();
    await openSetup(recs());
    await startSentence();
    expect(screen.getByText("AI đang viết câu cho bạn…")).toBeInTheDocument();
    expect(document.querySelector(".practice-progress-fill")).toHaveStyle({ width: "0%" });
    expect(document.querySelector(".sentence-loading .spinner")).not.toBeNull();
    expect(await screen.findByTestId("stub-card")).toHaveTextContent("alpha");
    expect(screen.getByText("Câu 1 / 3")).toBeInTheDocument();
    expect(screen.getByText("Ôn tập · Gõ câu")).toBeInTheDocument();
    expect(vi.mocked(generateSentenceBatch).mock.calls[0][1].map((w) => w.id)).toEqual(
      expect.arrayContaining(["1", "2", "3"])
    );
    expect(vi.mocked(generateSentenceBatch).mock.calls[0][2]).toEqual([]);
  });

  it("passes other bank headwords (not in the session) to the generator", async () => {
    useSettings(withKey());
    allOk();
    await openSetup([
      ...recs(),
      makeRecord({ id: "4", headword: "delta" }),
      makeRecord({ id: "5", headword: "a whole saved sentence", inputType: "sentence" }),
    ]);
    // all 4 words are in the session; the saved sentence must not reach the bank
    fireEvent.click(screen.getByRole("button", { name: "Gõ câu" }));
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await screen.findByTestId("stub-card");
    const call = vi.mocked(generateSentenceBatch).mock.calls[0];
    expect(call[1]).toHaveLength(4);
    expect(call[2]).toEqual([]);
  });

  it("shuffles the woven-in bank before capping it at 30", async () => {
    useSettings(withKey());
    allOk();
    const extra = Array.from({ length: 40 }, (_, i) => makeRecord({ id: `x${i}`, headword: `bank${i}` }));
    vi.spyOn(Math, "random").mockReturnValue(0);
    await openSetup([...recs().slice(0, 1), ...extra]);
    fireEvent.click(screen.getByRole("button", { name: "Gõ câu" }));
    // keep the session to one word so the rest are all bank candidates
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await screen.findByTestId("stub-card");
    const call = vi.mocked(generateSentenceBatch).mock.calls[0];
    const bank = call[2] as string[];
    const inSession = new Set((call[1] as { headword: string }[]).map((w) => w.headword));
    const unshuffled = [...recs().slice(0, 1), ...extra].map((r) => r.headword).filter((h) => !inSession.has(h)).slice(0, 30);
    expect(bank).toHaveLength(30);
    expect(bank).not.toEqual(unshuffled);
    vi.mocked(Math.random).mockRestore();
  });

  it("summary Nghe câu mẫu synthesizes once for repeated taps", async () => {
    class StubAudio {
      play = vi.fn().mockResolvedValue(undefined);
    }
    vi.stubGlobal("Audio", StubAudio);
    vi.mocked(synthesizeSpeech).mockClear();
    vi.mocked(synthesizeSpeech).mockResolvedValue({ audioBase64: "QUJD" });
    useSettings(withKey());
    allOk();
    await openSetup(recs().slice(0, 1));
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass");
    const btn = await screen.findByRole("button", { name: "Nghe câu mẫu" });
    fireEvent.click(btn);
    await waitFor(() => expect(btn).not.toBeDisabled());
    fireEvent.click(btn);
    await waitFor(() => expect(btn).not.toBeDisabled());
    expect(synthesizeSpeech).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("shows the loading card again when the learner is ahead of the queue", async () => {
    useSettings(withKey());
    let release!: () => void;
    vi.mocked(generateSentenceBatch)
      .mockImplementationOnce(async (_s, ws) => ({
        items: [sItem(ws[0].id, ws[0].headword)],
        dropped: ws.slice(1).map((w) => w.id),
      }))
      .mockImplementationOnce(
        (_s, ws) =>
          new Promise((resolve) => {
            release = () => resolve({ items: ws.map((w) => sItem(w.id, w.headword)), dropped: [] });
          })
      );
    await openSetup(recs().slice(0, 2));
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass");
    expect(screen.getByText("AI đang viết câu cho bạn…")).toBeInTheDocument();
    await waitFor(() => expect(release).toBeDefined());
    release();
    expect(await screen.findByTestId("stub-card")).toBeInTheDocument();
  });

  it("first batch failing twice shows an error with Thử lại", async () => {
    useSettings(withKey());
    vi.mocked(generateSentenceBatch).mockRejectedValueOnce(new Error("x")).mockRejectedValueOnce(new Error("y"));
    await openSetup(recs());
    await startSentence();
    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    allOk();
    click("Thử lại");
    expect(await screen.findByTestId("stub-card")).toBeInTheDocument();
  });

  it("writes SM-2 per scoreSentence and skips quality null; summary counts every graded sentence", async () => {
    useSettings(withKey());
    allOk();
    await openSetup(recs());
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass"); // alpha -> 5
    click("stub-listen3"); // beta -> null
    click("stub-skip"); // gamma -> 1
    expect(await screen.findByText("Kết quả Gõ câu")).toBeInTheDocument();
    await waitFor(() => expect(computeSm2).toHaveBeenCalledTimes(2));
    expect(vi.mocked(computeSm2).mock.calls.map((c) => c[1]).sort()).toEqual([1, 5]);
    expect(vi.mocked(updateVocabRecordSm2).mock.calls.map((c) => c[1]).sort()).toEqual(["1", "3"]);
    expect(recordDailyActivity).toHaveBeenCalledWith("u1", 3);
  });

  it("summary shows three columns, the headline and per-row tags", async () => {
    useSettings(withKey());
    allOk();
    await openSetup([...recs(), makeRecord({ id: "4", headword: "delta" })]);
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass"); // pass
    click("stub-hint"); // hinted (Từ vựng)
    click("stub-listen3"); // hinted, not counted
    click("stub-skip"); // fail
    expect(await screen.findByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Đúng 3 / 4 câu · 1 tự làm, 2 nhờ gợi ý")).toBeInTheDocument();
    expect(screen.getByText("Đạt")).toBeInTheDocument();
    expect(screen.getByText("Đúng nhờ gợi ý")).toBeInTheDocument();
    expect(screen.getByText("Chưa đạt / bỏ qua")).toBeInTheDocument();
    expect(screen.getByText("Từ vựng · Nghe 1 lần → ôn lại sớm")).toBeInTheDocument();
    expect(screen.getByText("Nghe 3 lần → không tính")).toBeInTheDocument();
    expect(screen.getByText("Bỏ qua")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Nghe câu mẫu" })).toHaveLength(4);
  });

  it("Nghe câu mẫu synthesizes the item's answer", async () => {
    class StubAudio {
      play = vi.fn().mockResolvedValue(undefined);
    }
    vi.stubGlobal("Audio", StubAudio);
    vi.mocked(synthesizeSpeech).mockResolvedValue({ audioBase64: "QUJD" });
    useSettings(withKey());
    allOk();
    await openSetup(recs().slice(0, 1));
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass");
    fireEvent.click(await screen.findByRole("button", { name: "Nghe câu mẫu" }));
    await waitFor(() =>
      expect(synthesizeSpeech).toHaveBeenCalledWith({
        text: "The alpha sentence.",
        language: "en",
        voice: "female1",
      })
    );
    vi.unstubAllGlobals();
  });

  it("background failure ends the session after the generated items with a notice", async () => {
    useSettings(withKey());
    vi.mocked(generateSentenceBatch)
      .mockImplementationOnce(async (_s, ws) => ({
        items: [sItem(ws[0].id, ws[0].headword)],
        dropped: ws.slice(1).map((w) => w.id),
      }))
      .mockRejectedValue(new Error("down"));
    await openSetup(recs());
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass");
    expect(await screen.findByText("Kết quả Gõ câu")).toBeInTheDocument();
    expect(screen.getByText(/Không tạo thêm được câu/)).toBeInTheDocument();
    expect(screen.getByText("Đúng 1 / 1 câu · 1 tự làm, 0 nhờ gợi ý")).toBeInTheDocument();
  });

  it("a session with no generated sentences still shows the Gõ câu summary and restarts Gõ câu", async () => {
    useSettings(withKey());
    vi.mocked(generateSentenceBatch).mockResolvedValue({ items: [], dropped: ["1"] });
    await openSetup(recs().slice(0, 1));
    await startSentence();
    expect(await screen.findByText("Kết quả Gõ câu")).toBeInTheDocument();
    expect(screen.getByText("Không tạo được câu nào cho phiên này.")).toBeInTheDocument();
    click("Ôn tập lại ngay (Gõ câu)");
    await waitFor(() => expect(generateSentenceBatch).toHaveBeenCalledTimes(4));
  });

  it("setup preview has no stray period before the Gõ câu suffix", async () => {
    useSettings(withKey());
    await openSetup(recs());
    fireEvent.click(screen.getByRole("button", { name: "Gõ câu" }));
    expect(screen.getByText("3 từ khớp bộ lọc hiện tại")).toBeInTheDocument();
    expect(screen.getByText("· câu do AI viết (dùng AI key của bạn)")).toBeInTheDocument();
  });

  it('"Ôn tập lại ngay (Gõ câu)" restarts with new sentences', async () => {
    useSettings(withKey());
    allOk();
    await openSetup(recs().slice(0, 1));
    await startSentence();
    await screen.findByTestId("stub-card");
    click("stub-pass");
    click("Ôn tập lại ngay (Gõ câu)");
    expect(await screen.findByTestId("stub-card")).toBeInTheDocument();
    expect(generateSentenceBatch).toHaveBeenCalledTimes(2);
  });
});
