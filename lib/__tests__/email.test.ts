import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { brevoProvider, consoleProvider, sendTemplate } from "@/lib/email/send";
import type { EmailProvider } from "@/lib/email/types";
import { chooseProvider } from "@/lib/email/choose-provider";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("brevoProvider", () => {
  const from = { email: "orders@example.test", name: "Butter & Scotch" };

  test("posts to the Brevo API and returns messageId as id", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ messageId: "<brevo-42@smtp>" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = brevoProvider("test-key", from);
    const result = await provider.send({
      to: "asha@example.test",
      subject: "Hello",
      html: "<p>Hi</p>",
    });

    expect(result).toEqual({ id: "<brevo-42@smtp>" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["api-key"]).toBe("test-key");
    expect(headers["content-type"]).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({
      sender: from,
      to: [{ email: "asha@example.test" }],
      subject: "Hello",
      htmlContent: "<p>Hi</p>",
    });
  });

  test("the request is aborted after a timeout so a hung send cannot stall the action", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ messageId: "<x@smtp>" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await brevoProvider("test-key", from).send({ to: "a@example.test", subject: "s", html: "h" });

    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  test("a 401 response throws an error containing Brevo's message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ code: "unauthorized", message: "Key not found" }),
          { status: 401, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    const provider = brevoProvider("bad-key", from);
    await expect(
      provider.send({ to: "a@example.test", subject: "s", html: "h" }),
    ).rejects.toThrow("Key not found");
  });
});

describe("consoleProvider", () => {
  test("logs the email and returns a console id", async () => {
    const info = vi.spyOn(console, "log").mockImplementation(() => {});
    const provider = consoleProvider();

    const result = await provider.send({
      to: "asha@example.test",
      subject: "Hello",
      html: "<p>Hi</p>",
    });

    expect(result.id).toMatch(/^console-\d+$/);
    expect(info).toHaveBeenCalled();
  });
});

describe("order emails", () => {
  const SITE = "https://shop.test";
  const TOKEN = "tok-abc123";

  function recordingProvider() {
    const sent: { to: string; subject: string; html: string }[] = [];
    const provider: EmailProvider = {
      async send(msg) {
        sent.push(msg);
        return { id: `rec-${sent.length}` };
      },
    };
    return { sent, provider };
  }

  const deps = (provider: EmailProvider) => ({
    provider,
    log: async () => {},
  });

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  });

  test("order_received asks for payment and links to the order to pay", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(deps(provider), {
      orderId: null,
      template: "order_received",
      to: "asha@example.test",
      data: {
        orderNumber: "BS-0007",
        token: TOKEN,
        customerName: "Asha",
        items: [{ name: "Red Velvet", flavour: null, quantity: 2, lineTotalCents: 60000 }],
        subtotalCents: 60000,
        totalCents: 60000,
        fulfilment: "pickup",
      },
    });

    expect(result).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe("Order BS-0007 received — awaiting payment");
    expect(sent[0].html).toContain("ORDER IS NOT CONFIRMED UNTIL PAYMENT IS MADE");
    // The notice sits near the top, before the items.
    expect(sent[0].html.indexOf("ORDER IS NOT CONFIRMED")).toBeLessThan(sent[0].html.indexOf("Red Velvet"));
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
    expect(sent[0].html).toContain("Click to pay and upload receipt");
    expect(sent[0].html).not.toContain("View your order");
  });

  test("order_received for a delivery order shows the delivery note", async () => {
    const { sent, provider } = recordingProvider();

    await sendTemplate(deps(provider), {
      orderId: null,
      template: "order_received",
      to: "asha@example.test",
      data: {
        orderNumber: "BS-0011",
        token: TOKEN,
        customerName: "Asha",
        items: [{ name: "Red Velvet", flavour: null, quantity: 2, lineTotalCents: 60000 }],
        subtotalCents: 60000,
        totalCents: 60000,
        fulfilment: "delivery",
      },
    });

    expect(sent[0].subject).toBe("Order BS-0011 received — awaiting payment");
    expect(sent[0].html).toContain("Total: $600.00");
    expect(sent[0].html).toContain("Once your order is confirmed we will contact you with your total delivery amount.");
    expect(sent[0].html).toContain("Delivery can be paid via cash or card upon delivery.");
    expect(sent[0].html).not.toContain("quote");
  });

  test("order_received for a pickup shows a plain total", async () => {
    const { sent, provider } = recordingProvider();

    await sendTemplate(deps(provider), {
      orderId: null,
      template: "order_received",
      to: "asha@example.test",
      data: {
        orderNumber: "BS-0012",
        token: TOKEN,
        customerName: "Asha",
        items: [{ name: "Red Velvet", flavour: null, quantity: 2, lineTotalCents: 60000 }],
        subtotalCents: 60000,
        totalCents: 60000,
        fulfilment: "pickup",
      },
    });

    expect(sent[0].html).toContain("Total: $600.00</strong>");
    expect(sent[0].html).not.toContain("+ delivery");
    expect(sent[0].html).not.toContain("Once your order is confirmed we will contact you");
  });

  test("order_received shows dollar prices, an italic payment reference under the total, and no bank details", async () => {
    const { sent, provider } = recordingProvider();

    await sendTemplate(deps(provider), {
      orderId: null,
      template: "order_received",
      to: "asha@example.test",
      data: {
        orderNumber: "BS-0013",
        token: TOKEN,
        customerName: "Asha",
        items: [{ name: "Red Velvet", flavour: null, quantity: 1, lineTotalCents: 30000 }],
        subtotalCents: 30000,
        totalCents: 30000,
        fulfilment: "pickup",
      },
    });

    // React marks text boundaries with <!-- -->; drop them to read the text as a client shows it.
    const html = sent[0].html.replaceAll("<!-- -->", "");
    expect(html).toContain("Red Velvet: $300.00");
    expect(html).toContain("Subtotal: $300.00");
    expect(html).toContain("<em>Please use your order number BS-0013 as the payment reference.</em>");
    expect(html.indexOf("Total: $300.00")).toBeLessThan(html.indexOf("payment reference"));
    expect(html.indexOf("payment reference")).toBeLessThan(html.indexOf("Click to pay and upload receipt"));
    expect(html).not.toContain("Pay by bank transfer");
    expect(html).not.toContain("Account #");
  });

  test("order_links shows each fulfilment date in words, not as ISO", async () => {
    const { sent, provider } = recordingProvider();

    await sendTemplate(deps(provider), {
      orderId: null,
      template: "order_links",
      to: "asha@example.test",
      data: {
        customerName: "Asha",
        orders: [{ orderNumber: "BS-0014", token: TOKEN, fulfilDate: "2026-11-28" }],
      },
    });

    expect(sent[0].html).toContain("Saturday, 28 November 2026");
    expect(sent[0].html).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  test("staff_new_order names the customer and links to the admin order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(deps(provider), {
      orderId: null,
      template: "staff_new_order",
      to: "staff@example.test",
      data: {
        orderNumber: "BS-0009",
        customerName: "Asha Mohan",
        email: "asha@example.test",
        phone: "+1-868-555-0100",
        fulfilDate: "2026-11-28",
        totalCents: 60000,
        adminUrl: `${SITE}/admin/orders/abc`,
      },
    });

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("New order BS-0009 from Asha Mohan");
    expect(sent[0].html).toContain(`${SITE}/admin/orders/abc`);
  });

  test("staff_new_order shows the pickup location for pickup orders", async () => {
    const { sent, provider } = recordingProvider();

    await sendTemplate(deps(provider), {
      orderId: null,
      template: "staff_new_order",
      to: "staff@example.test",
      data: {
        orderNumber: "BS-0010",
        customerName: "Asha Mohan",
        email: "asha@example.test",
        phone: "+1-868-555-0100",
        fulfilDate: "2026-11-28",
        pickupLocation: "Chaguanas",
        totalCents: 60000,
        adminUrl: `${SITE}/admin/orders/abc`,
      },
    });

    expect(sent[0].html).toMatch(/Pickup location:\s*(<!-- -->)?Chaguanas/);
  });
});

describe("payment proof emails", () => {
  const SITE = "https://shop.test";
  const TOKEN = "tok-proof456";

  function recordingProvider() {
    const sent: { to: string; subject: string; html: string }[] = [];
    const provider: EmailProvider = {
      async send(msg) {
        sent.push(msg);
        return { id: `rec-${sent.length}` };
      },
    };
    return { sent, provider };
  }

  const deps = (provider: EmailProvider) => ({
    provider,
    log: async () => {},
  });

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  });

  test("proof_received thanks the customer, says the order is confirmed once staff check it, and links to the order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(deps(provider), {
      orderId: null,
      template: "proof_received",
      to: "asha@example.test",
      data: { orderNumber: "BS-0010", token: TOKEN, customerName: "Asha", totalCents: 64000 },
    });

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("We received your payment proof for BS-0010");
    expect(sent[0].html).toContain("Our team will check it");
    expect(sent[0].html).toContain("Once they do, your order is confirmed");
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });

  test("staff_proof_received names the order and links to the admin order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(deps(provider), {
      orderId: null,
      template: "staff_proof_received",
      to: "staff@example.test",
      data: {
        orderNumber: "BS-0010",
        customerName: "Asha Mohan",
        totalCents: 64000,
        adminUrl: `${SITE}/admin/orders/abc`,
      },
    });

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("Payment proof to check for BS-0010");
    expect(sent[0].html).toContain("Asha Mohan");
    expect(sent[0].html).toContain(`${SITE}/admin/orders/abc`);
  });
});

describe("chooseProvider", () => {
  test("production without EMAIL_PROVIDER=brevo fails loudly on send", async () => {
    const provider = chooseProvider({ NODE_ENV: "production" });
    await expect(
      provider.send({ to: "a@example.test", subject: "s", html: "h" }),
    ).rejects.toThrow("Email provider not configured (set EMAIL_PROVIDER=brevo)");
  });

  test("brevo without a key fails loudly on send", async () => {
    const provider = chooseProvider({
      NODE_ENV: "production",
      EMAIL_PROVIDER: "brevo",
      EMAIL_FROM: "orders@example.test",
    });
    await expect(
      provider.send({ to: "a@example.test", subject: "s", html: "h" }),
    ).rejects.toThrow("Brevo not configured (BREVO_API_KEY / EMAIL_FROM)");
  });

  test("brevo without a sender address fails loudly on send", async () => {
    const provider = chooseProvider({
      NODE_ENV: "production",
      EMAIL_PROVIDER: "brevo",
      BREVO_API_KEY: "k",
    });
    await expect(
      provider.send({ to: "a@example.test", subject: "s", html: "h" }),
    ).rejects.toThrow("Brevo not configured (BREVO_API_KEY / EMAIL_FROM)");
  });

  test("development without a provider uses the console provider", async () => {
    const info = vi.spyOn(console, "log").mockImplementation(() => {});
    const provider = chooseProvider({ NODE_ENV: "development" });
    const result = await provider.send({ to: "a@example.test", subject: "s", html: "h" });
    expect(result.id).toMatch(/^console-\d+$/);
    expect(info).toHaveBeenCalled();
  });
});


describe("order links emails", () => {
  const SITE = "https://shop.test";

  function recordingProvider() {
    const sent: { to: string; subject: string; html: string }[] = [];
    const provider: EmailProvider = {
      async send(msg) {
        sent.push(msg);
        return { id: `rec-${sent.length}` };
      },
    };
    return { sent, provider };
  }

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  });

  test("order_links lists each order with its fulfilment date and private link", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "order_links",
        to: "asha@example.test",
        data: {
          customerName: "Asha",
          orders: [
            { orderNumber: "BS-0002", token: "tok-new", fulfilDate: "2026-12-05" },
            { orderNumber: "BS-0001", token: "tok-old", fulfilDate: "2026-11-28" },
          ],
        },
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("Your Butter & Scotch orders");
    expect(sent[0].html).toContain("Hi Asha,");
    expect(sent[0].html).toContain("BS-0002");
    expect(sent[0].html).toContain("Saturday, 5 December 2026");
    expect(sent[0].html).toContain(`${SITE}/order/tok-new`);
    expect(sent[0].html).toContain("BS-0001");
    expect(sent[0].html).toContain("Saturday, 28 November 2026");
    expect(sent[0].html).toContain(`${SITE}/order/tok-old`);
  });
});

describe("brevoProvider attachments", () => {
  const from = { email: "orders@example.test", name: "Butter & Scotch" };

  test("maps attachments to Brevo's attachment array with base64 content", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ messageId: "<att@smtp>" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await brevoProvider("test-key", from).send({
      to: "a@example.test",
      subject: "s",
      html: "h",
      attachments: [{ filename: "x.pdf", content: Buffer.from("pdf-bytes") }],
    });

    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    const body = JSON.parse(init.body as string);
    expect(body.attachment[0].name).toBe("x.pdf");
    expect(body.attachment[0].content).toBe(Buffer.from("pdf-bytes").toString("base64"));
  });

  test("omits the attachment key when there are no attachments", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ messageId: "<n@smtp>" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await brevoProvider("test-key", from).send({ to: "a@example.test", subject: "s", html: "h" });

    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(init.body as string)).not.toHaveProperty("attachment");
  });
});

describe("consoleProvider attachments", () => {
  test("logs attachment names and byte sizes", async () => {
    const info = vi.spyOn(console, "log").mockImplementation(() => {});

    await consoleProvider().send({
      to: "a@example.test",
      subject: "s",
      html: "h",
      attachments: [{ filename: "x.pdf", content: Buffer.from("pdf-bytes") }],
    });

    const line = info.mock.calls.map((call) => String(call[0])).join("\n");
    expect(line).toContain("x.pdf");
    expect(line).toContain("9 bytes");
  });
});

describe("sendTemplate attachments", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
  });

  test("passes attachments through to the provider", async () => {
    const sent: { attachments?: { filename: string; content: Buffer }[] }[] = [];
    const provider: EmailProvider = {
      async send(msg) {
        sent.push(msg);
        return { id: "rec-1" };
      },
    };
    const attachments = [{ filename: "Butter-and-Scotch-receipt-BS-0030.pdf", content: Buffer.from("p") }];

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "order_confirmed",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0030",
          token: "tok-att",
          customerName: "Asha",
          fulfilDate: "2026-11-28",
          fulfilment: "pickup",
          totalCents: 60000,
        },
        attachments,
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].attachments).toEqual(attachments);
  });
});

describe("staff action emails", () => {
  const SITE = "https://shop.test";
  const TOKEN = "tok-staff999";

  function recordingProvider() {
    const sent: { to: string; subject: string; html: string }[] = [];
    const provider: EmailProvider = {
      async send(msg) {
        sent.push(msg);
        return { id: `rec-${sent.length}` };
      },
    };
    return { sent, provider };
  }

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  });

  test("order_confirmed says receipt attached, shows the fulfilment date and links to the order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "order_confirmed",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0020",
          token: TOKEN,
          customerName: "Asha",
          fulfilDate: "2026-11-28",
          fulfilment: "delivery",
          totalCents: 64000,
        },
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("Order BS-0020 confirmed — receipt attached");
    expect(sent[0].html).toContain("Saturday, 28 November 2026");
    expect(sent[0].html).toContain("640.00");
    expect(sent[0].html).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });

  test("proof_rejected shows the reason and the total, and links to the order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "proof_rejected",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0021",
          token: TOKEN,
          customerName: "Asha",
          reason: "The transfer was for the wrong amount",
          totalCents: 64000,
        },
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("Action needed: payment proof for BS-0021");
    expect(sent[0].html).toContain("The transfer was for the wrong amount");
    expect(sent[0].html).toContain("640.00");
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });

  test("date_changed shows the old and new dates in words and links to the order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "date_changed",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0023",
          token: TOKEN,
          customerName: "Asha",
          oldDate: "2026-11-28",
          newDate: "2026-12-05",
        },
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("New date for order BS-0023");
    expect(sent[0].html).toContain("Saturday, 28 November 2026");
    expect(sent[0].html).toContain("Saturday, 5 December 2026");
    expect(sent[0].html).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });

  test("order_cancelled shows the reason and links to the order", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "order_cancelled",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0024",
          token: TOKEN,
          customerName: "Asha",
          reason: "We are closed that day",
        },
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("Order BS-0024 cancelled");
    expect(sent[0].html).toContain("We are closed that day");
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });

  test("order_ready for pickup uses the pickup subject and shows the pickup info", async () => {
    const { sent, provider } = recordingProvider();

    const result = await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "order_ready",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0025",
          token: TOKEN,
          customerName: "Asha",
          fulfilment: "pickup",
          pickupInfo: "Collect from the shop door after 2pm",
        },
      },
    );

    expect(result).toEqual({ ok: true });
    expect(sent[0].subject).toBe("Order BS-0025 is ready for pickup");
    expect(sent[0].html).toContain("Collect from the shop door after 2pm");
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });

  test("order_ready for delivery uses the on-its-way subject", async () => {
    const { sent, provider } = recordingProvider();

    await sendTemplate(
      { provider, log: async () => {} },
      {
        orderId: null,
        template: "order_ready",
        to: "asha@example.test",
        data: {
          orderNumber: "BS-0026",
          token: TOKEN,
          customerName: "Asha",
          fulfilment: "delivery",
          pickupInfo: null,
        },
      },
    );

    expect(sent[0].subject).toBe("Order BS-0026 is on its way");
    expect(sent[0].html).toContain(`${SITE}/order/${TOKEN}`);
  });
});
