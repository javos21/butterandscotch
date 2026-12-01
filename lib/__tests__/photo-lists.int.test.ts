import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const service = (): SupabaseClient =>
  createClient(url as string, serviceKey as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

const anon = (): SupabaseClient =>
  createClient(url as string, anonKey as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

describe.skipIf(!url || !serviceKey || !anonKey)("photo lists (0011)", () => {
  test("items without a real photo have an empty list", async () => {
    const { data } = await service().from("items").select("image_url, photo_urls");
    for (const row of data!) {
      if (!row.image_url || row.image_url.includes("placehold.co")) expect(row.photo_urls).toEqual([]);
      else expect(row.photo_urls).toEqual([row.image_url]);
    }
  });

  test("an item cannot hold more than 6 photos", async () => {
    const { data: item } = await service().from("items").select("id, photo_urls").limit(1).single();
    const seven = Array.from({ length: 7 }, (_, i) => `https://x.test/products/p-${i}.webp`);
    const { error } = await service().from("items").update({ photo_urls: seven }).eq("id", item!.id);
    expect(error?.message).toMatch(/check constraint/);
  });

  test("settings cannot hold more than 6 hero photos", async () => {
    const seven = Array.from({ length: 7 }, (_, i) => `https://x.test/hero/h-${i}.webp`);
    const { error } = await service().from("settings").update({ hero_photo_urls: seven }).eq("id", 1);
    expect(error?.message).toMatch(/check constraint/);
  });

  test("anon reads hero_photo_urls through public_settings", async () => {
    const { data, error } = await anon().from("public_settings").select("hero_photo_urls").single();
    expect(error).toBeNull();
    expect(Array.isArray(data!.hero_photo_urls)).toBe(true);
  });
});
