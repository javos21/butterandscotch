import { EmailButton, EmailLayout, siteUrl } from "@/lib/email/layout";
import type { OrderReceivedData } from "@/lib/email/types";
import { formatMoney } from "@/lib/money";

export default function OrderReceived({
  orderNumber,
  token,
  customerName,
  items,
  subtotalCents,
  totalCents,
  fulfilment,
  bank,
  manual,
}: OrderReceivedData) {
  return (
    <EmailLayout>
      <p>Hi {customerName},</p>
      <p>Thank you for your order {orderNumber}.</p>

      <p
        style={{
          margin: "0 0 20px",
          padding: "14px 16px",
          border: "2px solid #820914",
          borderRadius: 12,
          backgroundColor: "#FFF0DE",
          color: "#820914",
          fontWeight: "bold",
          textAlign: "center",
        }}
      >
        Important: ORDER IS NOT CONFIRMED UNTIL PAYMENT IS MADE
      </p>

      <ul style={{ paddingLeft: 20 }}>
        {items.map((item, index) => (
          <li key={index}>
            {item.quantity} × {item.name}
            {item.flavour ? ` (${item.flavour})` : ""}: {formatMoney(item.lineTotalCents)}
          </li>
        ))}
      </ul>

      <p>Subtotal: {formatMoney(subtotalCents)}</p>
      <p>
        <strong>{`Total: ${formatMoney(totalCents)}`}</strong>
      </p>
      {fulfilment === "delivery" && !manual && (
        <p>
          Once your order is confirmed we will contact you with your total delivery amount. Delivery
          can be paid via cash or card upon delivery.
        </p>
      )}

      <p>
        <strong>Pay by bank transfer</strong>
      </p>
      <ul style={{ paddingLeft: 20 }}>
        <li>Bank: {bank.bank}</li>
        <li>Account name: {bank.account_name}</li>
        <li>Account type: {bank.account_type}</li>
        <li>Transit: {bank.transit}</li>
        <li>Account # (from Scotiabank): {bank.account_no_same_bank}</li>
        <li>Account # (from another bank): {bank.account_no_other_bank}</li>
      </ul>
      <p>Please use your order number {orderNumber} as the payment reference.</p>

      <EmailButton href={`${siteUrl()}/order/${token}`}>View your order</EmailButton>
    </EmailLayout>
  );
}
