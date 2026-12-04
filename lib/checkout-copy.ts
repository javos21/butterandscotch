/** oDeliver's pricing page, whose calculator gives the exact fee from pickup and delivery locations. */
export const ODELIVER_FEE_URL: string | null = "https://odeliver.org/pricing";

/** Shown under the delivery address. */
export const THIRD_PARTY_DELIVERY_NOTE =
  "We work with a third-party delivery company, please note delivery fees will be collected separately via cash or card upon delivery.";

/**
 * The "Get delivery estimate" list at checkout. The fees are oDeliver's published Hub & Spoke
 * small-package rates (Urban $30, Rural $40, Extended $50, Remote $60, Tobago $60 + $30
 * inter-island). oDeliver does not publish which towns fall in which tier, so the grouping is the
 * original draft's best guess. Display only: the fee is never added to the order.
 */
export const DELIVERY_ESTIMATES: { feeCents: number; areas: string[] }[] = [
  {
    feeCents: 3000,
    areas: [
      "Port of Spain",
      "Diego Martin",
      "Westmoorings",
      "St. James",
      "Maraval",
      "San Juan",
      "Barataria",
      "St. Augustine",
      "Tunapuna",
      "Curepe",
      "Chaguanas",
      "San Fernando",
    ],
  },
  { feeCents: 4000, areas: ["Arima", "Couva", "Princes Town", "Marabella", "Gasparillo"] },
  { feeCents: 5000, areas: ["Sangre Grande", "Point Fortin", "Penal", "Siparia"] },
  { feeCents: 6000, areas: ["Mayaro", "Rio Claro", "Toco"] },
  { feeCents: 9000, areas: ["Tobago"] },
];

/** Copy around the fee link. Only the word "here" is the link, when the URL is set. */
const FEE_LEAD = "If you would like to check your exact delivery fee, click ";
const FEE_LINK_TEXT = "here";
const FEE_TRAIL = ".";

export type DeliveryFeeSentence = {
  lead: string;
  link: { text: string; href: string } | null;
  trail: string;
};

/** The fee sentence, split so that only the word "here" can be the link. */
export function deliveryFeeSentence(url: string | null): DeliveryFeeSentence {
  return {
    lead: FEE_LEAD,
    link: url ? { text: FEE_LINK_TEXT, href: url } : null,
    trail: FEE_TRAIL,
  };
}
