import "server-only";
import { readFile } from "node:fs/promises";
import { renderToBuffer } from "@react-pdf/renderer";
import type { InvoiceData } from "@/lib/invoice/invoice-data";
import { InvoiceDocument } from "@/lib/invoice/InvoiceDocument";
import { LOGO_PATH } from "@/lib/receipt/render-receipt";

/** Renders the invoice PDF. A missing logo never blocks an invoice. */
export async function renderInvoicePdf(data: InvoiceData): Promise<Buffer> {
  let logo: Buffer | null = null;
  try {
    logo = await readFile(/* turbopackIgnore: true */ LOGO_PATH);
  } catch (err) {
    console.warn("[invoice] logo unreadable, rendering without it", err);
  }
  return renderToBuffer(InvoiceDocument({ data, logo }));
}
