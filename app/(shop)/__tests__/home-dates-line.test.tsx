import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/data/menu", () => ({
  getMenu: async () => ({ sections: [] }),
}));

vi.mock("@/lib/data/settings", () => ({
  getPublicSettings: async () => ({
    store_open: true,
    lead_time_days: 5,
    order_close_date: "2026-12-16",
    last_fulfilment_date: "2026-12-23",
    whatsapp_number: "+1-868-123-4567",
    hero_photo_urls: [],
  }),
}));

import MenuPage from "../page";

const decode = (html: string) =>
  html
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x2F;/g, "/");

async function renderHome() {
  return decode(renderToStaticMarkup(await MenuPage()));
}

describe("home page dates line", () => {
  it("shows the key dates with full sentences for screen readers", async () => {
    const html = await renderHome();

    expect(html).toContain(">5 days<");
    expect(html).toContain(">Dec 16<");
    expect(html).toContain(">Dec 23<");
    expect(html).toContain("Orders close on December 16th");
    expect(html).toContain("Last day for delivery/pickup December 23rd");
  });

  it("drops the old panels and keeps Find my order out of the line", async () => {
    const html = await renderHome();

    expect(html).not.toContain("Ordering made easy");
    expect(html).not.toContain("Find my order");
  });

  it("links gifting or catering to WhatsApp", async () => {
    const html = await renderHome();

    expect(html.replace(/<[^>]+>/g, "")).toContain("Gifting or catering?");
    expect(html).toMatch(/<a [^>]*href="https:\/\/wa\.me\/18681234567[^"]*"[^>]*>.*WhatsApp us<\/a>/);
  });

  it("no hero photos: no hero and no menu button", async () => {
    const html = await renderHome();

    expect(html).not.toContain("Bakery photos");
    expect(html).not.toContain("View our menu");
  });

  it("puts the dates line directly after the title when there is no hero", async () => {
    const html = await renderHome();

    const title = html.indexOf("<h1");
    const dates = html.indexOf('aria-label="Key dates"');
    expect(title).toBeGreaterThan(-1);
    expect(dates).toBeGreaterThan(title);
    expect(html.slice(title, dates)).not.toContain("<img");
  });
});
