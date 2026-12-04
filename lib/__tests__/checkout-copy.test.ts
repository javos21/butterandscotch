import { describe, expect, test } from "vitest";
import { DELIVERY_ESTIMATES, deliveryFeeSentence, ODELIVER_FEE_URL } from "@/lib/checkout-copy";

const FEE_SENTENCE = "If you would like to check your exact delivery fee, click here.";

describe("deliveryFeeSentence", () => {
  test("with no URL, the full sentence is plain text and has no link", () => {
    const sentence = deliveryFeeSentence(null);
    expect(sentence.link).toBeNull();
    expect(sentence.lead + "here" + sentence.trail).toBe(FEE_SENTENCE);
  });

  test("with a URL set, only the word here is the link", () => {
    const sentence = deliveryFeeSentence("https://example.test/fee");
    expect(sentence.link).toEqual({ text: "here", href: "https://example.test/fee" });
    expect(sentence.lead + "here" + sentence.trail).toBe(FEE_SENTENCE);
  });

  test("the link goes to oDeliver's pricing calculator", () => {
    expect(ODELIVER_FEE_URL).toBe("https://odeliver.org/pricing");
  });
});

describe("DELIVERY_ESTIMATES", () => {
  test("lists oDeliver's tiers from $30 to $90 for Tobago, each area once", () => {
    expect(DELIVERY_ESTIMATES.map((tier) => tier.feeCents)).toEqual([3000, 4000, 5000, 6000, 9000]);
    expect(DELIVERY_ESTIMATES.at(-1)?.areas).toEqual(["Tobago"]);
    const areas = DELIVERY_ESTIMATES.flatMap((tier) => tier.areas);
    expect(new Set(areas).size).toBe(areas.length);
    expect(areas).toHaveLength(25);
  });
});
