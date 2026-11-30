/** Thrown when too many photos are already waiting to be processed. */
export class PhotoQueueFullError extends Error {
  constructor() {
    super("Too many photos are being processed. Try again in a moment.");
    this.name = "PhotoQueueFullError";
  }
}

/**
 * Runs jobs one at a time, in the order they were added. `maxWaiting` caps how many jobs may wait
 * behind the running one; a job added past that cap is refused with `PhotoQueueFullError`.
 * A failing job rejects only its own caller and does not block the jobs after it.
 */
export function createPhotoQueue(maxWaiting: number): { run<T>(job: () => Promise<T>): Promise<T> } {
  let tail: Promise<unknown> = Promise.resolve();
  // Jobs added and not yet finished, including the running one.
  let inSystem = 0;

  return {
    run<T>(job: () => Promise<T>): Promise<T> {
      const waiting = Math.max(0, inSystem - 1);
      if (waiting >= maxWaiting) return Promise.reject(new PhotoQueueFullError());

      inSystem++;
      const result = tail.then(job);
      const settle = () => {
        inSystem--;
      };
      tail = result.then(settle, settle);
      return result;
    },
  };
}

/**
 * Process-wide queue for photo uploads: one encode at a time, at most three waiting. It lives on
 * globalThis so that every copy of this module (for example after a dev hot reload) shares one queue.
 */
const g = globalThis as typeof globalThis & { __photoQueue?: ReturnType<typeof createPhotoQueue> };
export const photoQueue: ReturnType<typeof createPhotoQueue> = (g.__photoQueue ??= createPhotoQueue(3));
