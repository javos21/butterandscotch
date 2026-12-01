import "server-only";
import type { ManualOrderRecord, ManualPaymentRepo, PartPayment } from "@/lib/manual-orders/payments";
import type { ManualOrderRepo, NewManualOrder } from "@/lib/manual-orders/create";
import type { OrderStatus } from "@/lib/order-status";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getBankDetails, getPublicSettings } from "@/lib/data/settings";
import type { Json } from "@/lib/database.types";

function snakeOrder(order: NewManualOrder): Record<string, string | number | boolean | null> {
  return {
    access_token: order.accessToken,
    idempotency_key: order.idempotencyKey,
    customer_name: order.customerName,
    email: order.email,
    phone: order.phone,
    fulfilment: order.fulfilment,
    delivery_address: order.deliveryAddress,
    pickup_location: order.pickupLocation,
    fulfil_date: order.fulfilDate,
    allergies: order.allergies,
    notes: order.notes,
    subtotal_cents: order.subtotalCents,
    total_cents: order.totalCents,
    policy_version: order.policyVersion,
  };
}

/** Creates manual orders through the service-role-only RPC. Callers must run requireStaff() first. */
export function manualOrderRepo(): ManualOrderRepo {
  const db = createAdminSupabase();

  return {
    async getPolicyVersion() {
      return (await getPublicSettings()).policy_version;
    },

    async insertManualOrder(order, lines) {
      const { data, error } = await db.rpc("staff_create_manual_order", {
        order_data: snakeOrder(order),
        items: lines.map((line) => ({
          item_name: line.description,
          quantity: line.quantity,
          line_total_cents: line.amountCents,
        })),
      });
      if (error) throw new Error(error.message);
      const row = data?.[0];
      if (!row) throw new Error("staff_create_manual_order returned no row");
      return { id: row.id, orderNumber: row.order_number, token: row.access_token };
    },

    async addEvent(orderId, kind, detail, staffId) {
      const { error } = await db.from("order_events").insert({
        order_id: orderId,
        kind,
        detail: detail as NonNullable<Json>,
        staff_id: staffId,
      });
      if (error) throw new Error(error.message);
    },

    getBank: getBankDetails,
  };
}

/** Manual-order payment and part-payment persistence. Callers must run requireStaff() first. */
export function manualPaymentRepo(): ManualPaymentRepo & {
  getWhatsappNumber(): Promise<string>;
} {
  const db = createAdminSupabase();

  return {
    async findOrder(orderId): Promise<ManualOrderRecord | null> {
      const { data, error } = await db
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", orderId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: data.id,
        orderNumber: data.order_number,
        accessToken: data.access_token,
        customerName: data.customer_name,
        email: data.email,
        status: data.status as OrderStatus,
        source: data.source as "website" | "manual",
        fulfilment: data.fulfilment as "pickup" | "delivery",
        fulfilDate: data.fulfil_date,
        adjustmentsCents: data.adjustments_cents,
        totalCents: data.total_cents,
        items: [...data.order_items]
          .sort((a, b) => a.item_name.localeCompare(b.item_name) || a.id.localeCompare(b.id))
          .map((item) => ({
            name: item.item_name,
            flavour: item.flavour,
            quantity: item.quantity,
            unitPriceCents: item.unit_price_cents,
            lineTotalCents: item.line_total_cents,
          })),
      };
    },

    async moveOrder(orderId, from, to) {
      const { data, error } = await db
        .from("orders")
        .update({ status: to })
        .eq("id", orderId)
        .eq("status", from)
        .select("id");
      if (error) throw new Error(error.message);
      return (data ?? []).length === 1;
    },

    async insertConfirmedPayment(orderId, amountCents, staffId, at) {
      const { error } = await db.from("payments").insert({
        order_id: orderId,
        amount_cents: amountCents,
        status: "confirmed",
        reference: null,
        receipt_path: null,
        reviewed_by: staffId,
        reviewed_at: at,
      });
      if (error) throw new Error(error.message);
    },

    async listPartPayments(orderId): Promise<PartPayment[]> {
      const { data, error } = await db
        .from("part_payments")
        .select("id, amount_cents, received_on, note")
        .eq("order_id", orderId)
        .order("received_on", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        amountCents: row.amount_cents,
        receivedOn: row.received_on,
        note: row.note,
      }));
    },

    async insertPartPayment(orderId, part, staffId) {
      const { data, error } = await db
        .from("part_payments")
        .insert({
          order_id: orderId,
          amount_cents: part.amountCents,
          received_on: part.receivedOn,
          note: part.note,
          created_by: staffId,
        })
        .select("id, amount_cents, received_on, note")
        .single();
      if (error) throw new Error(error.message);
      return { id: data.id, amountCents: data.amount_cents, receivedOn: data.received_on, note: data.note };
    },

    async deletePartPayment(orderId, partPaymentId) {
      const { data, error } = await db
        .from("part_payments")
        .delete()
        .eq("id", partPaymentId)
        .eq("order_id", orderId)
        .select("id");
      if (error) throw new Error(error.message);
      return (data ?? []).length === 1;
    },

    addEvent: manualOrderRepo().addEvent,

    async getWhatsappNumber() {
      return (await getPublicSettings()).whatsapp_number;
    },
  };
}
