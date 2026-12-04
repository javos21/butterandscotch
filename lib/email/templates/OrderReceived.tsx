import { EmailButton, EmailLayout, formatEmailMoney, siteUrl } from "@/lib/email/layout";
import type { OrderReceivedData } from "@/lib/email/types";

export default function OrderReceived({
  orderNumber,
  token,
  customerName,
  items,
  subtotalCents,
  totalCents,
  fulfilment,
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
            {item.flavour ? ` (${item.flavour})` : ""}: {formatEmailMoney(item.lineTotalCents)}
          </li>
        ))}
      </ul>

      <p>Subtotal: {formatEmailMoney(subtotalCents)}</p>
      <p style={{ margin: "0 0 4px" }}>
        <strong>{`Total: ${formatEmailMoney(totalCents)}`}</strong>
      </p>
      <p>
        <em>Please use your order number {orderNumber} as the payment reference.</em>
      </p>
      {fulfilment === "delivery" && !manual && (
        <p>
          Once your order is confirmed we will contact you with your total delivery amount. Delivery
          can be paid via cash or card upon delivery.
        </p>
      )}

      <EmailButton href={`${siteUrl()}/order/${token}`}>Click to pay and upload receipt</EmailButton>
    </EmailLayout>
  );
}
