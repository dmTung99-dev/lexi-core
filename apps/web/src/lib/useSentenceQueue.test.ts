import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useSentenceQueue } from "./useSentenceQueue";
import { generateSentenceBatch } from "@/lib/sentenceGen";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import type { SentenceItem } from "@/lib/sentenceGrade";
import type { VocabRecord } from "@/lib/vocabRecords";

vi.mock("@/lib/sentenceGen", () => ({ generateSentenceBatch: vi.fn(), SENTENCE_BATCH: 10 }));

const gen = vi.mocked(generateSentenceBatch);

function word(id: string): VocabRecord {
  return { id, headword: `w${id}` } as VocabRecord;
}
function item(id: string): SentenceItem {
  return {
    mainWordId: id,
    mainWord: `w${id}`,
    vi: "vi",
    answer: "en",
    accepted: [],
    chips: [],
    notes: [],
    hintSteps: 1,
  };
}
const words = (n: number) => Array.from({ length: n }, (_, i) => word(String(i + 1)));
const okBatch = (ws: VocabRecord[], dropped: string[] = []) => ({
  items: ws.filter((w) => !dropped.includes(w.id)).map((w) => item(w.id)),
  dropped,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useSentenceQueue", () => {
  it("issues batches of 10, 10, 3 for 23 words", async () => {
    gen.mockImplementation(async (_s, ws) => okBatch(ws));
    const { result } = renderHook(() => useSentenceQueue());
    act(() => result.current.start(words(23), ["bank"], DEFAULT_SETTINGS));
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.done).toBe(true));
    expect(gen.mock.calls.map((c) => c[1].length)).toEqual([10, 10, 3]);
    expect(result.current.items).toHaveLength(23);
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toBeNull();
  });

  it("retries dropped ids once in a later batch, then skips them", async () => {
    gen.mockImplementation(async (_s, ws) => okBatch(ws, ws.some((w) => w.id === "2") ? ["2"] : []));
    const { result } = renderHook(() => useSentenceQueue());
    act(() => result.current.start(words(12), [], DEFAULT_SETTINGS));
    await waitFor(() => expect(result.current.done).toBe(true));
    // batch 1: 10 words (2 dropped); batch 2: retried 2 first (dropped again, skipped), then 11, 12
    expect(gen.mock.calls.map((c) => c[1].map((w) => w.id))).toEqual([
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
      ["2", "11", "12"],
    ]);
    expect(result.current.items.map((i) => i.mainWordId)).not.toContain("2");
    expect(result.current.items).toHaveLength(11);
  });

  it("puts a dropped word in the very next batch (23 words)", async () => {
    gen.mockImplementation(async (_s, ws) => okBatch(ws, ws[0].id === "1" ? ["3"] : []));
    const { result } = renderHook(() => useSentenceQueue());
    act(() => result.current.start(words(23), [], DEFAULT_SETTINGS));
    await waitFor(() => expect(result.current.done).toBe(true));
    const batches = gen.mock.calls.map((c) => c[1].map((w) => w.id));
    expect(batches[1]).toContain("3");
    expect(batches[1][0]).toBe("3");
    expect(batches[1]).toHaveLength(10);
    expect(result.current.items).toHaveLength(23);
  });

  it("retries a failing background batch once, then stops with done", async () => {
    gen.mockImplementationOnce(async (_s, ws) => okBatch(ws));
    gen.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useSentenceQueue());
    act(() => result.current.start(words(15), [], DEFAULT_SETTINGS));
    await waitFor(() => expect(result.current.done).toBe(true));
    expect(gen).toHaveBeenCalledTimes(3);
    expect(result.current.items).toHaveLength(10);
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toBeTruthy();
  });

  it("recovers when the background retry succeeds", async () => {
    gen.mockImplementationOnce(async (_s, ws) => okBatch(ws));
    gen.mockRejectedValueOnce(new Error("boom"));
    gen.mockImplementation(async (_s, ws) => okBatch(ws));
    const { result } = renderHook(() => useSentenceQueue());
    act(() => result.current.start(words(15), [], DEFAULT_SETTINGS));
    await waitFor(() => expect(result.current.done).toBe(true));
    expect(result.current.items).toHaveLength(15);
    expect(result.current.error).toBeNull();
  });

  it("first batch failing twice gives status error; retry() refetches", async () => {
    gen.mockRejectedValueOnce(new Error("a")).mockRejectedValueOnce(new Error("b"));
    const { result } = renderHook(() => useSentenceQueue());
    act(() => result.current.start(words(3), [], DEFAULT_SETTINGS));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(gen).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeTruthy();
    expect(result.current.done).toBe(false);
    gen.mockImplementation(async (_s, ws) => okBatch(ws));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.done).toBe(true));
    expect(gen).toHaveBeenCalledTimes(3);
    expect(result.current.items).toHaveLength(3);
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toBeNull();
  });
});
