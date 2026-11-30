import { describe, expect, it, vi } from "vitest";
import type { VocabRecord } from "@/lib/vocabRecords";
import type { UserSettings } from "@/lib/settings";
import { SENTENCE_BATCH, buildSentencePrompt, generateSentenceBatch, parseSentenceBatch } from "./sentenceGen";

const rec = (id: string, headword: string, meaning = "nghĩa", cefrLevel: VocabRecord["cefrLevel"] = "b1") =>
  ({ id, headword, meaning, cefrLevel, examples: ["Ex " + headword] }) as VocabRecord;

const words = [rec("w1", "run"), rec("w2", "borrow", "mượn", "a2")];

const item = (over: Record<string, unknown> = {}) => ({
  id: "w1",
  vi: "Tôi chạy mỗi sáng.",
  answer: "I run every morning.",
  accepted: ["Every morning I run."],
  chips: [{ text: " run ", form: "hiện tại" }, { text: "morning", bank: true }],
  notes: ["n1"],
  hintSteps: 2,
  ...over,
});
const raw = (items: unknown[]) => JSON.stringify({ items });

describe("buildSentencePrompt", () => {
  it("includes words, bank headwords and rules", () => {
    const bank = ["alpha", "run", ...Array.from({ length: 40 }, (_, i) => `b${i}`)];
    const p = buildSentencePrompt(words, bank);
    for (const s of ["w1", "run", "w2", "borrow", "mượn", "B1", "A2", "alpha", "hintSteps", '"items"', "25 words"]) {
      expect(p).toContain(s);
    }
    expect(p).toContain("b28");
    expect(p).not.toContain("b29");
    expect(p).not.toMatch(/Bank words:.*\brun\b/);
  });
  it("batch size is 10", () => expect(SENTENCE_BATCH).toBe(10));
});

describe("parseSentenceBatch", () => {
  it("maps a valid item", () => {
    const { items, dropped } = parseSentenceBatch(raw([item({ hintSteps: 9, accepted: ["a run", "b run", "c run"] })]), [words[0]]);
    expect(dropped).toEqual([]);
    expect(items[0]).toMatchObject({ mainWordId: "w1", mainWord: "run", hintSteps: 3, notes: ["n1"] });
    expect(items[0].accepted).toHaveLength(2);
    expect(items[0].chips[0]).toMatchObject({ text: "run", bank: true, form: "hiện tại" });
  });
  it("drops answers without the main word and bad fields", () => {
    const r = parseSentenceBatch(raw([item({ answer: "I walk." }), item({ id: "w2", vi: "" }), item({ id: "zzz" })]), words);
    expect(r.items).toEqual([]);
    expect(r.dropped).toEqual(["w1", "w2"]);
  });
  it("removes accepted entries lacking the word and keeps order of words", () => {
    const r = parseSentenceBatch(
      raw([item({ id: "w2", answer: "May I borrow it?", accepted: ["Can I have it?"] }), item({ accepted: ["Nope"] })]),
      words,
    );
    expect(r.items.map((i) => i.mainWordId)).toEqual(["w1", "w2"]);
    expect(r.items[0].accepted).toEqual([]);
  });
  it("marks missing words dropped", () => {
    expect(parseSentenceBatch(raw([item()]), words).dropped).toEqual(["w2"]);
  });
});

describe("generateSentenceBatch", () => {
  it("passes the prompt to call and parses", async () => {
    const call = vi.fn().mockResolvedValue(raw([item()]));
    const r = await generateSentenceBatch({} as UserSettings, [words[0]], [], call);
    expect(call.mock.calls[0][1]).toBe(buildSentencePrompt([words[0]], []));
    expect(r.items).toHaveLength(1);
  });
});
