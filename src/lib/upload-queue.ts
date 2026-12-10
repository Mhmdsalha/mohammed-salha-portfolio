/**
 * One queue for every upload of the image manager (D5-3): at most `limit` jobs run at once, and
 * any job added later — another drop, or a retry — waits in the same line, so nothing is left
 * waiting when the running ones finish (A7 review of D5). Pure, so it is unit-tested directly.
 */
export function createUploadQueue<T>(limit: number, run: (job: T) => Promise<void>) {
  const waiting: T[] = [];
  let active = 0;

  const pump = () => {
    while (active < limit && waiting.length > 0) {
      const job = waiting.shift()!;
      active += 1;
      void run(job)
        .catch(() => {})
        .finally(() => {
          active -= 1;
          pump();
        });
    }
  };

  return {
    add(...jobs: T[]) {
      waiting.push(...jobs);
      pump();
    },
    get active() {
      return active;
    },
    get waiting() {
      return waiting.length;
    }
  };
}
