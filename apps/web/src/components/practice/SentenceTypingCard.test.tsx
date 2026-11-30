import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { SentenceTypingCard } from "./SentenceTypingCard";
import type { SentenceItem } from "@/lib/sentenceGrade";
import { synthesizeSpeech } from "@/lib/synthesizeSpeechClient";

vi.mock("@/lib/synthesizeSpeechClient", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/synthesizeSpeechClient")
  >("@/lib/synthesizeSpeechClient");
  return { ...actual, synthesizeSpeech: vi.fn() };
});

class StubAudio {
  static instances: StubAudio[] = [];
  src: string;
  preload = "";
  currentTime = 0;
  play = vi.fn().mockResolvedValue(undefined);
  constructor(src: string) {
    this.src = src;
    StubAudio.instances.push(this);
  }
}

const ANSWER =
  "The project is two weeks behind schedule because of a staff shortage.";
function makeItem(hintSteps: 1 | 2 | 3 = 3): SentenceItem {
  return {
    mainWordId: "w1",
    mainWord: "behind schedule",
    vi: "Dự án đang chậm tiến độ hai tuần vì thiếu nhân sự.",
    answer: ANSWER,
    accepted: [],
    chips: [
      { text: "because of" },
      { text: "project", form: "thêm the" },
      { text: "behind schedule", bank: true },
      { text: "week", form: "số nhiều" },
    ],
    notes: ['"The project" là số ít → dùng is.'],
    hintSteps,
  };
}

const mockTts = vi.mocked(synthesizeSpeech);
const flush = () => act(async () => {});
async function setup(item = makeItem()) {
  const onDone = vi.fn();
  const utils = render(<SentenceTypingCard item={item} onDone={onDone} />);
  await flush();
  return { onDone, ...utils };
}
const box = () =>
  (screen.queryByLabelText("Gõ câu tiếng Anh") ??
    screen.queryByLabelText(
      "Enter: Tiếp tục · Tab: Nghe câu mẫu",
    )) as HTMLTextAreaElement;
const type = (v: string) => fireEvent.change(box(), { target: { value: v } });
const enter = () => fireEvent.keyDown(box(), { key: "Enter" });
const tab = async () => {
  fireEvent.keyDown(box(), { key: "Tab" });
  await flush();
};
const click = async (name: RegExp | string) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
};

beforeEach(() => {
  StubAudio.instances = [];
  vi.stubGlobal("Audio", StubAudio);
  mockTts.mockReset();
  mockTts.mockResolvedValue({ audioBase64: "AAAA" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SentenceTypingCard", () => {
  it("synthesizes the canonical answer on mount", async () => {
    await setup();
    expect(mockTts).toHaveBeenCalledWith({
      text: ANSWER,
      language: "en",
      voice: "female1",
    });
    expect(StubAudio.instances[0].src).toBe("data:audio/wav;base64,AAAA");
  });

  it("hint steps open in order and stop at hintSteps", async () => {
    await setup(makeItem(2));
    expect(
      screen.getByRole("button", { name: "Gợi ý · Từ vựng" }),
    ).toBeTruthy();
    await click("Gợi ý · Từ vựng");
    expect(screen.getByText(/Gợi ý 1\/2 · Từ vựng/)).toBeTruthy();
    expect(screen.getByText("because of")).toBeTruthy();
    expect(screen.queryByText("thêm the")).toBeNull();
    await click("Gợi ý · Cách chia");
    expect(screen.getByText(/Gợi ý 2\/2 · Cách chia/)).toBeTruthy();
    expect(screen.getByText("thêm the")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Gợi ý|Kiểm tra lại/ }),
    ).toBeNull();
  });

  it("Alt+S opens the next hint step and never types a character", async () => {
    await setup(makeItem(2));
    type("The project");
    const ev = new KeyboardEvent("keydown", { key: "ß", code: "KeyS", altKey: true, bubbles: true, cancelable: true });
    act(() => {
      box().dispatchEvent(ev);
    });
    await flush();
    expect(ev.defaultPrevented).toBe(true);
    expect(box().value).toBe("The project");
    expect(screen.getByText(/Gợi ý 1\/2 · Từ vựng/)).toBeTruthy();
    fireEvent.keyDown(box(), { key: "ß", code: "KeyS", altKey: true });
    await flush();
    expect(screen.getByText(/Gợi ý 2\/2 · Cách chia/)).toBeTruthy();
    // All steps open: Alt+S does nothing more.
    fireEvent.keyDown(box(), { key: "ß", code: "KeyS", altKey: true });
    await flush();
    expect(screen.getByText(/Gợi ý 2\/2 · Cách chia/)).toBeTruthy();
    expect(screen.getByText(/Alt\+S: Gợi ý/)).toBeTruthy();
  });

  it("Alt+S does nothing after grading", async () => {
    await setup();
    type("The project is two weeks behind schedule because of a staff shortage.");
    enter();
    await flush();
    fireEvent.keyDown(box(), { key: "ß", code: "KeyS", altKey: true });
    await flush();
    expect(screen.queryByText(/Gợi ý 1\/3/)).toBeNull();
  });

  it("check step marks matching words and can be re-run", async () => {
    await setup();
    type("The project is two weeks behind schedule because of staff shortage.");
    await click("Gợi ý · Từ vựng");
    await click("Gợi ý · Cách chia");
    await click("Gợi ý · Kiểm tra giữa chừng");
    expect(screen.getByText(/Gợi ý 3\/3 · Kiểm tra giữa chừng/)).toBeTruthy();
    expect(screen.getByText("project").className).toContain(
      "sentence-check-ok",
    );
    type(
      "The project is two weeks behind schedule because of a staff shortage.",
    );
    await click("Kiểm tra lại giữa chừng");
    expect(screen.getByText("staff").className).toContain("sentence-check-ok");
    expect(screen.getByText("shortage.").className).toContain(
      "sentence-check-ok",
    );
  });

  it("listen label counts down and turns amber after two plays", async () => {
    await setup();
    expect(screen.getByRole("button", { name: "Nghe (còn 2)" })).toBeTruthy();
    await click("Nghe (còn 2)");
    expect(screen.getByRole("button", { name: "Nghe (còn 1)" })).toBeTruthy();
    await tab();
    const amber = screen.getByRole("button", {
      name: "Nghe (không tính điểm)",
    });
    expect(amber.className).toContain("sentence-btn-amber");
    expect(screen.getByText(/Đã nghe 2\/2 lần/)).toBeTruthy();
    expect(StubAudio.instances[0].play).toHaveBeenCalledTimes(2);
  });

  it("shows a spinner and disables Nghe while audio is pending, and stays disabled on failure", async () => {
    mockTts.mockReturnValue(new Promise(() => {}));
    const { container } = await setup();
    expect(
      (
        screen.getByRole("button", {
          name: "Nghe (còn 2)",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(container.querySelector(".spinner")).not.toBeNull();
    cleanup();
    mockTts.mockRejectedValue(new Error("x"));
    await setup();
    expect(
      (
        screen.getByRole("button", {
          name: "Nghe (còn 2)",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("correct with no help → pass, Enter then Enter reports once", async () => {
    const { onDone } = await setup();
    type(
      "The project is two weeks behind schedule because of a staff shortage",
    );
    enter();
    expect(screen.getByText("✓ Đạt")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    enter();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({
      verdict: "correct",
      usage: { hints: [], listens: 0 },
    });
    enter();
    await click("Tiếp tục");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("hinted result lists what was used and the schedule effect", async () => {
    const { onDone } = await setup();
    await click("Gợi ý · Từ vựng");
    await click("Nghe (còn 2)");
    type(ANSWER);
    enter();
    expect(screen.getByText("✓ Đúng nhờ gợi ý")).toBeTruthy();
    expect(screen.getByText("Từ vựng")).toBeTruthy();
    expect(screen.getByText("Nghe 1 lần")).toBeTruthy();
    expect(screen.getByText(/quay lại ôn sớm/)).toBeTruthy();
    enter();
    expect(onDone).toHaveBeenCalledWith({
      verdict: "correct",
      usage: { hints: ["vocab"], listens: 1 },
    });
  });

  it("three listens before a correct answer is not counted", async () => {
    await setup();
    await click("Nghe (còn 2)");
    await click("Nghe (còn 1)");
    await click("Nghe (không tính điểm)");
    type(ANSWER);
    enter();
    expect(screen.getByText(/không tính lần này/)).toBeTruthy();
  });

  it("wrong answer shows the diff, notes and the missing main word line", async () => {
    await setup();
    type("The project are two weeks late because of a staff shortage");
    enter();
    expect(screen.getByText("✗ Chưa đạt")).toBeTruthy();
    expect(screen.getByText("are").className).toContain("sentence-tok-bad");
    expect(screen.getByText("Chưa dùng từ đang ôn")).toBeTruthy();
    expect(screen.getByText('"The project" là số ít → dùng is.')).toBeTruthy();
    expect(screen.getByText("Câu mẫu")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Nghe câu mẫu/ })).toBeTruthy();
  });

  it("skip reports skipped", async () => {
    const { onDone } = await setup();
    await click("Bỏ qua");
    expect(screen.getByText("Câu mẫu")).toBeTruthy();
    expect(screen.queryByText("✗ Chưa đạt")).toBeNull();
    enter();
    expect(onDone).toHaveBeenCalledWith({
      verdict: "skipped",
      usage: { hints: [], listens: 0 },
    });
  });

  it("plays after grading do not change usage.listens", async () => {
    const { onDone } = await setup();
    type(ANSWER);
    enter();
    await tab();
    await click(/Nghe câu mẫu/);
    enter();
    expect(onDone).toHaveBeenCalledWith({
      verdict: "correct",
      usage: { hints: [], listens: 0 },
    });
  });

  it("Nghe câu mẫu replays without limit", async () => {
    await setup();
    type(ANSWER);
    enter();
    for (let i = 0; i < 5; i++) await click(/Nghe câu mẫu/);
    expect(StubAudio.instances[0].play).toHaveBeenCalledTimes(5);
  });

  it("textarea never inserts a newline on Enter", async () => {
    await setup();
    type("The project");
    const prevented = !fireEvent.keyDown(box(), { key: "Enter" });
    expect(prevented).toBe(true);
    cleanup();
    await setup();
    type("a\nb");
    expect(box().value).toBe("a b");
  });

  it("a rejected play is not counted as a listen", async () => {
    await setup();
    StubAudio.instances[0].play.mockRejectedValueOnce(new Error("blocked"));
    await click("Nghe (còn 2)");
    expect(screen.getByRole("button", { name: "Nghe (còn 2)" })).toBeTruthy();
    await click("Nghe (còn 2)");
    expect(screen.getByRole("button", { name: "Nghe (còn 1)" })).toBeTruthy();
  });

  it("wrong/skip footnote carries the schedule line only", async () => {
    await setup();
    await click("Bỏ qua");
    expect(
      screen.getByText('"behind schedule" sẽ quay lại ôn sớm'),
    ).toBeTruthy();
    expect(screen.queryByText(/Bỏ qua cũng hiện/)).toBeNull();
  });

  it("announces the verdict politely and relabels the focused hidden field", async () => {
    await setup();
    type("totally wrong");
    enter();
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("✗ Chưa đạt");
    expect(screen.queryByLabelText("Gõ câu tiếng Anh")).toBeNull();
    expect(document.activeElement).toBe(box());
  });

  it("highlights the main word as one contiguous phrase in Câu mẫu", async () => {
    const item = {
      ...makeItem(),
      mainWord: "a lot of",
      answer: "We have a lot of work and a plan of action.",
    };
    await setup(item);
    type("nothing");
    enter();
    const main = Array.from(
      document.querySelectorAll(".sentence-model .sentence-tok-main"),
    ).map((n) => n.textContent);
    expect(main).toEqual(["a", "lot", "of"]);
  });

  it("IME composing Enter does nothing", async () => {
    await setup();
    type(ANSWER);
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    expect(screen.queryByText("✓ Đạt")).toBeNull();
    expect(box().readOnly).toBe(false);
  });

  it("skip shows a Bỏ qua badge and no missing-main-word line", async () => {
    await setup();
    await click("Bỏ qua");
    expect(screen.getByText("Bỏ qua").className).toContain("sentence-verdict-badge");
    expect(screen.queryByText(/Chưa dùng từ đang ôn/)).toBeNull();
  });

  it("highlights the main word as a whole word only", async () => {
    await setup({ ...makeItem(), mainWord: "art", answer: "I start the art class." });
    type("I start the art class.");
    enter();
    const marks = document.querySelectorAll(".sentence-tok-main");
    // learner verdict line + model line, each highlighting only the whole word
    expect(marks).toHaveLength(2);
    marks.forEach((m) => expect(m.textContent).toBe("art"));
  });

  it("shows an audio-failed line before and after grading", async () => {
    mockTts.mockReset();
    mockTts.mockRejectedValue(new Error("x"));
    await setup();
    expect(screen.getByText("Không tải được âm thanh")).toBeTruthy();
    await click("Bỏ qua");
    expect(screen.getByText("Không tải được âm thanh")).toBeTruthy();
  });
});
