import "server-only";
import { getBankDetails, getPublicSettings } from "@/lib/data/settings";
import { trinidadToday } from "@/lib/dates";
import { buildInvoiceData, type InvoiceData } from "@/lib/invoice/invoice-data";
import { manualPaymentRepo } from "@/lib/manual-orders/repo";
import { createAdminSupabase } from "@/lib/supabase/admin";

/**
 * Invoice data for a manual order, or null when the order is missing, is a website order, or is
 * cancelled. Callers must authorise first: the staff route calls requireStaff(); a customer route
 * checks the access token.
 */
export async function loadInvoiceData(lookup: { orderId: string } | { token: string }): Promise<InvoiceData | null> {
  const base = createAdminSupabase()
    .from("orders")
    .select(
      "id, order_number, customer_name, email, phone, created_at, fulfil_date, fulfilment, pickup_location, delivery_address, total_cents, status, order_items(item_name, quantity, unit_price_cents, line_total_cents)",
    )
    .eq("source", "manual");
  const { data, error } = await ("orderId" in lookup
    ? base.eq("id", lookup.orderId)
    : base.eq("access_token", lookup.token)
  ).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || data.status === "cancelled") return null;

  const parts = await manualPaymentRepo().listPartPayments(data.id);
  const settings = await getPublicSettings();
  const bank = await getBankDetails();
  return buildInvoiceData(
    {
      orderNumber: data.order_number,
      customerName: data.customer_name,
      email: data.email,
      phone: data.phone,
      createdAt: data.created_at,
      fulfilDate: data.fulfil_date,
      fulfilment: data.fulfilment as "pickup" | "delivery",
      pickupLocation: data.pickup_location,
      deliveryAddress: data.delivery_address,
      totalCents: data.total_cents,
      paidInFull: data.status === "confirmed" || data.status === "ready" || data.status === "completed",
      lines: data.order_items.map((item) => ({
        description: item.item_name,
        quantity: item.quantity,
        unitCents: item.unit_price_cents,
        lineTotalCents: item.line_total_cents,
      })),
    },
    parts.map((part) => ({ receivedOn: part.receivedOn, amountCents: part.amountCents })),
    { bank, whatsappNumber: settings.whatsapp_number, issuedOn: trinidadToday(new Date(data.created_at)) },
  );
}
