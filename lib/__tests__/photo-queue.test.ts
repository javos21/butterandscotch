import { describe, expect, test, vi } from "vitest";

import { PhotoQueueFullError, createPhotoQueue } from "@/lib/storage/photo-queue";

describe("createPhotoQueue", () => {
  test("runs one job at a time, in order", async () => {
    const queue = createPhotoQueue(3);
    const log: string[] = [];
    let release!: () => void;
    const first = queue.run(
      () =>
        new Promise<void>((resolve) => {
          log.push("start 1");
          release = () => {
            log.push("end 1");
            resolve();
          };
        }),
    );
    const second = queue.run(async () => {
      log.push("start 2");
    });
    await Promise.resolve();
    expect(log).toEqual(["start 1"]);
    release();
    await Promise.all([first, second]);
    expect(log).toEqual(["start 1", "end 1", "start 2"]);
  });

  test("refuses a 4th waiting job", async () => {
    const queue = createPhotoQueue(3);
    const hold = new Promise<void>(() => {});
    void queue.run(() => hold);
    for (let i = 0; i < 3; i++) void queue.run(async () => {});
    await expect(queue.run(async () => {})).rejects.toBeInstanceOf(PhotoQueueFullError);
  });

  test("a failed job frees the queue and its error reaches its own caller", async () => {
    const queue = createPhotoQueue(3);
    await expect(
      queue.run(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    await expect(queue.run(async () => "ok")).resolves.toBe("ok");
  });
});

describe("photoQueue", () => {
  test("is one shared queue even when the module is loaded again", async () => {
    const first = await import("@/lib/storage/photo-queue");
    vi.resetModules();
    const second = await import("@/lib/storage/photo-queue");
    expect(second.photoQueue).toBe(first.photoQueue);
  });
});
