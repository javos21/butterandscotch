import { invoiceFilename } from "@/lib/invoice/invoice-data";
import { loadInvoiceData } from "@/lib/invoice/load-invoice";
import { renderInvoicePdf } from "@/lib/invoice/render-invoice";

export const dynamic = "force-dynamic";

/** The customer's invoice PDF. Manual orders only, found by the private access token; otherwise 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await loadInvoiceData({ token });
  if (!data) return new Response("Not found", { status: 404 });

  const pdf = await renderInvoicePdf(data);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoiceFilename(data.orderNumber)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
