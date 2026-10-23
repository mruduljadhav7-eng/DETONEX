import { beforeAll, describe, expect, it, vi } from "vitest";

// Variable URLs follow the parser-test pattern: library source stays outside
// the API TypeScript project's rootDir. p-retry is real, never mocked.
const batchPath = new URL("../../../../lib/integrations-openai-ai-server/src/batch/utils.ts", import.meta.url).href;
const retryPath = new URL("../../../../lib/integrations-openai-ai-server/node_modules/p-retry/index.js", import.meta.url).href;
type RetryOptions = { retries?: number; minTimeout?: number; maxTimeout?: number };
let batchProcess: <T, R>(
  items: T[], processor: (item: T, index: number) => Promise<R>,
  options?: RetryOptions & { concurrency?: number; onProgress?: (completed: number, total: number, item: unknown) => void },
) => Promise<R[]>;
let batchProcessWithSSE: <T, R>(
  items: T[], processor: (item: T, index: number) => Promise<R>,
  sendEvent: (event: { type: string; [key: string]: unknown }) => void, options?: RetryOptions,
) => Promise<R[]>;
let AbortError: new (error: string | Error) => Error;
const retryOptions = { retries: 2, minTimeout: 1, maxTimeout: 1 };

beforeAll(async () => {
  ({ batchProcess, batchProcessWithSSE } = await import(batchPath));
  ({ AbortError } = await import(retryPath));
});

describe("integration batch processing with installed p-retry", () => {
  it.each(["429 busy", "RATELIMIT_EXCEEDED", "Quota exceeded", "Rate Limit reached"])("retries %s and reports success once", async message => {
    const processor = vi.fn().mockRejectedValueOnce(new Error(message)).mockResolvedValue("ok");
    const progress = vi.fn();
    await expect(batchProcess(["item"], processor, { ...retryOptions, onProgress: progress })).resolves.toEqual(["ok"]);
    expect(processor).toHaveBeenCalledTimes(2);
    expect(processor).toHaveBeenNthCalledWith(1, "item", 0);
    expect(processor).toHaveBeenNthCalledWith(2, "item", 0);
    expect(progress).toHaveBeenCalledExactlyOnceWith(1, 1, "item");
  });

  it("exhausts retries and preserves the original error object", async () => {
    const error = Object.assign(new Error("429 exhausted"), { code: "synthetic" });
    const processor = vi.fn().mockRejectedValue(error);
    const progress = vi.fn();
    await expect(batchProcess([1], processor, { ...retryOptions, onProgress: progress })).rejects.toBe(error);
    expect(processor).toHaveBeenCalledTimes(3);
    expect(progress).not.toHaveBeenCalled();
  });

  it("does not retry non-retryable failures or lose their information", async () => {
    const error = Object.assign(new Error("invalid request"), { code: 400, cause: new Error("detail") });
    const processor = vi.fn().mockRejectedValue(error);
    await expect(batchProcess([1], processor, retryOptions)).rejects.toBe(error);
    expect(processor).toHaveBeenCalledOnce();
  });

  it.each(["cancelled", "429 quota cancellation"])("honors an explicit AbortError: %s", async message => {
    const original = Object.assign(new Error(message), { code: "cancelled" });
    const processor = vi.fn().mockRejectedValue(new AbortError(original));
    await expect(batchProcess([1], processor, retryOptions)).rejects.toBe(original);
    expect(processor).toHaveBeenCalledOnce();
  });

  it("preserves input result order, default concurrency two, and completion progress", async () => {
    const releases: Array<() => void> = [];
    const started: number[] = [];
    const progress = vi.fn();
    const processor = vi.fn(async (item: number, index: number) => {
      started.push(index);
      await new Promise<void>(resolve => { releases[index] = resolve; });
      return item * 10;
    });
    const pending = batchProcess([1, 2, 3], processor, { ...retryOptions, onProgress: progress });
    await vi.waitFor(() => expect(started).toEqual([0, 1]));
    releases[1]();
    await vi.waitFor(() => expect(started).toEqual([0, 1, 2]));
    releases[2]();
    await vi.waitFor(() => expect(progress).toHaveBeenCalledTimes(2));
    releases[0]();
    await expect(pending).resolves.toEqual([10, 20, 30]);
    expect(progress.mock.calls).toEqual([[1, 3, 2], [2, 3, 3], [3, 3, 1]]);
  });
});

describe("integration SSE batches with installed p-retry", () => {
  it.each(["429 busy", "RATELIMIT_EXCEEDED", "Quota exceeded", "Rate Limit reached"])("retries context.error for %s", async message => {
    const processor = vi.fn().mockRejectedValueOnce(new Error(message)).mockResolvedValue("ok");
    const sendEvent = vi.fn();
    await expect(batchProcessWithSSE(["item"], processor, sendEvent, retryOptions)).resolves.toEqual(["ok"]);
    expect(processor).toHaveBeenCalledTimes(2);
    expect(sendEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: "started", total: 1 },
      { type: "processing", index: 0, item: "item" },
      { type: "progress", index: 0, result: "ok" },
      { type: "complete", processed: 1, errors: 0 },
    ]);
  });

  it("reports retry exhaustion once and retains its result slot", async () => {
    const processor = vi.fn().mockRejectedValue(new Error("429 exhausted"));
    const sendEvent = vi.fn();
    await expect(batchProcessWithSSE([1], processor, sendEvent, retryOptions)).resolves.toEqual([undefined]);
    expect(processor).toHaveBeenCalledTimes(3);
    expect(sendEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: "started", total: 1 }, { type: "processing", index: 0, item: 1 },
      { type: "progress", index: 0, error: "429 exhausted" },
      { type: "complete", processed: 1, errors: 1 },
    ]);
  });

  it("continues after a non-retryable item with ordered results, slots and events", async () => {
    const processor = vi.fn(async (item: string) => {
      if (item === "bad") throw new Error("invalid request");
      return item.toUpperCase();
    });
    const sendEvent = vi.fn();
    await expect(batchProcessWithSSE(["a", "bad", "c"], processor, sendEvent, retryOptions)).resolves.toEqual(["A", undefined, "C"]);
    expect(processor.mock.calls).toEqual([["a", 0], ["bad", 1], ["c", 2]]);
    expect(sendEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: "started", total: 3 },
      { type: "processing", index: 0, item: "a" }, { type: "progress", index: 0, result: "A" },
      { type: "processing", index: 1, item: "bad" }, { type: "progress", index: 1, error: "invalid request" },
      { type: "processing", index: 2, item: "c" }, { type: "progress", index: 2, result: "C" },
      { type: "complete", processed: 3, errors: 1 },
    ]);
  });

  it.each(["cancelled", "429 quota cancellation"])("honors explicit AbortError and reports its original message: %s", async message => {
    const processor = vi.fn().mockRejectedValue(new AbortError(new Error(message)));
    const sendEvent = vi.fn();
    await expect(batchProcessWithSSE([1], processor, sendEvent, retryOptions)).resolves.toEqual([undefined]);
    expect(processor).toHaveBeenCalledOnce();
    expect(sendEvent).toHaveBeenNthCalledWith(3, { type: "progress", index: 0, error: message });
    expect(sendEvent).toHaveBeenLastCalledWith({ type: "complete", processed: 1, errors: 1 });
  });
});
