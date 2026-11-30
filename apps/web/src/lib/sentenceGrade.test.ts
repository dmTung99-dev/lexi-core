import { describe, expect, it } from "vitest";
import {
  gradeSentence,
  normalizeSentence,
  partialCheck,
  scoreSentence,
  SENTENCE_FREE_LISTENS,
  type SentenceItem,
  type SentenceOutcome,
} from "./sentenceGrade";

const item: SentenceItem = {
  mainWordId: "w1",
  mainWord: "behind schedule",
  vi: "Dự án trễ hai tuần so với kế hoạch.",
  answer: "The project is two weeks behind schedule because of a staff shortage.",
  accepted: ["The project is two weeks behind schedule because we are short of staff."],
  chips: [],
  notes: [],
  hintSteps: 3,
};

describe("normalizeSentence", () => {
  it("expands contractions and drops punctuation", () => {
    expect(normalizeSentence("We're  late, aren’t we?")).toBe("we are late are not we");
    expect(normalizeSentence("It's OK.")).toBe("it is ok");
    expect(normalizeSentence("I can't, won't")).toBe("i cannot will not");
  });
});

describe("gradeSentence", () => {
  it("accepts case/punctuation differences and accepted variants", () => {
    expect(gradeSentence("the project is two weeks behind schedule because of a staff shortage", item).correct).toBe(true);
    expect(gradeSentence("The project is two weeks behind schedule because we're short of staff", item).correct).toBe(true);
  });
  it("marks diffs", () => {
    const g = gradeSentence("The project are two week behind schedule because of staff shortage.", item);
    expect(g.correct).toBe(false);
    const changed = g.learner.filter((t) => t.kind === "changed").map((t) => t.text);
    expect(changed).toEqual(["are", "week"]);
    const idx = g.learner.findIndex((t) => t.kind === "missing");
    expect(idx).toBeGreaterThan(-1);
    expect(g.learner[idx + 1].text).toBe("staff");
    const marked = g.model.filter((t) => t.kind !== "same").map((t) => t.text);
    expect(marked).toEqual(["is", "weeks", "a"]);
  });
  it("detects missing main word", () => {
    expect(gradeSentence("The project is two weeks late because of a staff shortage.", item).missingMainWord).toBe(true);
    expect(gradeSentence("The project is two weeks behind schedule.", item).missingMainWord).toBe(false);
  });
});

describe("partialCheck", () => {
  it("flags words in the LCS", () => {
    const r = partialCheck("The project is two weeks behind schedule because of staff shortage.", item);
    expect(r.slice(0, 9).every((t) => t.ok)).toBe(true);
    expect(r[0].text).toBe("The");
    expect(r[8].text).toBe("of");
  });
});

describe("scoreSentence", () => {
  const o = (verdict: SentenceOutcome["verdict"], hints: SentenceOutcome["usage"]["hints"], listens: number): SentenceOutcome => ({
    verdict,
    usage: { hints, listens },
  });
  it("follows the precedence table", () => {
    expect(SENTENCE_FREE_LISTENS).toBe(2);
    expect(scoreSentence(o("correct", [], 0))).toEqual({ quality: 5, label: "pass" });
    expect(scoreSentence(o("correct", ["forms", "check"], 0))).toEqual({ quality: 5, label: "hinted" });
    expect(scoreSentence(o("correct", ["vocab"], 0))).toEqual({ quality: 1, label: "hinted" });
    expect(scoreSentence(o("correct", [], 2))).toEqual({ quality: 5, label: "hinted" });
    expect(scoreSentence(o("correct", [], 3))).toEqual({ quality: null, label: "hinted" });
    expect(scoreSentence(o("correct", ["vocab"], 3))).toEqual({ quality: null, label: "hinted" });
    expect(scoreSentence(o("wrong", [], 0))).toEqual({ quality: 1, label: "fail" });
    expect(scoreSentence(o("wrong", [], 3))).toEqual({ quality: null, label: "fail" });
    expect(scoreSentence(o("skipped", [], 0))).toEqual({ quality: 1, label: "fail" });
  });
});

describe("normalizeSentence contractions and quotes", () => {
  const eq = (a: string, b: string) => expect(normalizeSentence(a)).toBe(normalizeSentence(b));
  it("expands 's after pronouns and wh-words", () => {
    eq("She's happy", "She is happy");
    eq("What's this", "What is this");
    eq("Where's he", "Where is he");
  });
  it("expands general n't", () => {
    eq("He couldn't come", "He could not come");
    eq("They haven't left", "They have not left");
    eq("I can't go", "I cannot go");
    eq("I won't go", "I will not go");
    eq("We shan't go", "We shall not go");
  });
  it("expands 'd 'll 've 're 'm symmetrically", () => {
    eq("They'd left", "They would left");
    eq("The dogs'll bark", "The dogs will bark");
    eq("We've gone", "We have gone");
    eq("You're late", "You are late");
    eq("I'm here", "I am here");
  });
  it("expands let's", () => eq("Let's go", "Let us go"));
  it("leaves possessives and o'clock alone", () => {
    expect(normalizeSentence("the project's deadline")).toBe("the project's deadline");
    expect(normalizeSentence("at 5 o'clock")).toBe("at 5 o'clock");
  });
  it("maps curly quotes and strips quotes around tokens", () => {
    eq("She’s happy", "She is happy");
    expect(normalizeSentence("happy.\"")).toBe("happy");
    expect(normalizeSentence("\"Happy\"")).toBe("happy");
    expect(normalizeSentence("“Happy.”")).toBe("happy");
    expect(normalizeSentence("‘happy’")).toBe("happy");
  });
});
