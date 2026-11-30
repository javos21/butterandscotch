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

  it("links the hero button to the menu, which follows the dates line", async () => {
    const html = await renderHome();

    expect(html).toMatch(/<a [^>]*href="#menu"[^>]*>View our menu/);
    const dates = html.indexOf('aria-label="Key dates"');
    const menu = html.indexOf('id="menu"');
    expect(dates).toBeGreaterThan(-1);
    expect(dates).toBeLessThan(menu);
  });
});
