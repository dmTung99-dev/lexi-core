"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { generateSentenceBatch, SENTENCE_BATCH } from "@/lib/sentenceGen";
import type { SentenceItem } from "@/lib/sentenceGrade";
import type { UserSettings } from "@/lib/settings";
import type { VocabRecord } from "@/lib/vocabRecords";

export type SentenceQueueStatus = "idle" | "loading" | "ready" | "error";

interface RunCtx {
  token: number;
  queue: VocabRecord[];
  bank: string[];
  settings: UserSettings;
  retriedDropped: Set<string>;
  first: boolean;
}

function errMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Generates Gõ câu sentences in batches of SENTENCE_BATCH. The first batch
 * blocks (status "loading"); later ones run one at a time in the background.
 */
export function useSentenceQueue(): {
  start(words: VocabRecord[], bankHeadwords: string[], settings: UserSettings): void;
  items: SentenceItem[];
  status: SentenceQueueStatus;
  done: boolean;
  error: string | null;
  retry(): void;
} {
  const [items, setItems] = useState<SentenceItem[]>([]);
  const [status, setStatus] = useState<SentenceQueueStatus>("idle");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef(0);
  const ctxRef = useRef<RunCtx | null>(null);

  useEffect(
    () => () => {
      tokenRef.current++; // abandon any in-flight batch on unmount
    },
    [],
  );

  const pump = useCallback(async (ctx: RunCtx) => {
    const live = () => ctx.token === tokenRef.current;
    while (ctx.queue.length > 0 && live()) {
      const chunk = ctx.queue.splice(0, SENTENCE_BATCH);
      let result: Awaited<ReturnType<typeof generateSentenceBatch>> | null = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2 && !result; attempt++) {
        try {
          result = await generateSentenceBatch(ctx.settings, chunk, ctx.bank);
        } catch (e) {
          lastError = e;
        }
        if (!live()) return;
      }
      if (!result) {
        if (ctx.first) {
          ctx.queue.unshift(...chunk); // keep it for retry()
          setError(errMessage(lastError));
          setStatus("error");
        } else {
          setError(errMessage(lastError));
          setDone(true);
        }
        return;
      }
      ctx.first = false;
      // Dropped words get one more try, at the front so they land in the NEXT batch.
      const retry: VocabRecord[] = [];
      for (const id of result.dropped) {
        if (ctx.retriedDropped.has(id)) continue;
        ctx.retriedDropped.add(id);
        const w = chunk.find((c) => c.id === id);
        if (w) retry.push(w);
      }
      ctx.queue.unshift(...retry);
      setItems((prev) => [...prev, ...result!.items]);
      setStatus("ready");
    }
    if (live()) setDone(true);
  }, []);

  const start = useCallback(
    (words: VocabRecord[], bankHeadwords: string[], settings: UserSettings) => {
      const ctx: RunCtx = {
        token: ++tokenRef.current,
        queue: [...words],
        bank: bankHeadwords,
        settings,
        retriedDropped: new Set(),
        first: true,
      };
      ctxRef.current = ctx;
      setItems([]);
      setDone(false);
      setError(null);
      setStatus("loading");
      void pump(ctx);
    },
    [pump],
  );

  const retry = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || !ctx.first) return;
    setError(null);
    setStatus("loading");
    void pump(ctx);
  }, [pump]);

  return { start, items, status, done, error, retry };
}
