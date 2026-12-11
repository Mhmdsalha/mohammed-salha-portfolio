// D5-3, A7 review: one queue for every drop and retry, so a file added while two uploads run
// starts when one finishes, instead of waiting forever and locking the Save button.
import { describe, expect, it } from "vitest";
import { createUploadQueue } from "@/lib/upload-queue";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createUploadQueue", () => {
  it("runs at most two at once, and starts files added later from a separate drop", async () => {
    const running = new Map<string, ReturnType<typeof deferred>>();
    const started: string[] = [];
    const queue = createUploadQueue<string>(2, (name) => {
      started.push(name);
      const job = deferred();
      running.set(name, job);
      return job.promise;
    });

    queue.add("a", "b", "c");
    queue.add("d"); // a second drop while a and b run
    expect(started).toEqual(["a", "b"]);
    expect(queue.waiting).toBe(2);

    running.get("a")!.resolve();
    await tick();
    expect(started).toEqual(["a", "b", "c"]);

    running.get("b")!.reject(new Error("upload failed"));
    await tick();
    expect(started).toEqual(["a", "b", "c", "d"]);

    running.get("c")!.resolve();
    running.get("d")!.resolve();
    await tick();
    expect(queue.active).toBe(0);
    expect(queue.waiting).toBe(0);
  });

  it("starts a retry once a slot frees up", async () => {
    const jobs: Array<ReturnType<typeof deferred>> = [];
    const started: string[] = [];
    const queue = createUploadQueue<string>(2, (name) => {
      started.push(name);
      const job = deferred();
      jobs.push(job);
      return job.promise;
    });
    queue.add("a", "b");
    queue.add("retry");
    expect(started).toEqual(["a", "b"]);
    jobs[0]!.resolve();
    await tick();
    expect(started).toEqual(["a", "b", "retry"]);
  });
});
