import { requireStaff } from "@/lib/auth/require-staff";
import { invoiceFilename } from "@/lib/invoice/invoice-data";
import { loadInvoiceData } from "@/lib/invoice/load-invoice";
import { renderInvoicePdf } from "@/lib/invoice/render-invoice";
import { isUuid } from "@/lib/uuid";

export const dynamic = "force-dynamic";

/** The invoice PDF for a manual order. Staff only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const data = await loadInvoiceData({ orderId: id });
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
