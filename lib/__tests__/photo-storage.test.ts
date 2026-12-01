import { describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { uploadStorage } from "@/lib/storage/photo-storage";

const R2_ENV = {
  R2_ACCOUNT_ID: "a",
  R2_ACCESS_KEY_ID: "b",
  R2_SECRET_ACCESS_KEY: "c",
  R2_BUCKET: "butterandscotchtt",
  R2_PUBLIC_URL: "https://p.example",
};

describe("uploadStorage", () => {
  test("production without R2 has no upload storage", () => {
    expect(uploadStorage({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBeNull();
  });

  test("production with R2 uses R2", () => {
    const env = { NODE_ENV: "production", ...R2_ENV };
    expect(uploadStorage(env as NodeJS.ProcessEnv)?.name).toBe("r2");
  });
});
