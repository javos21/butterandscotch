import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatFulfilDate } from "@/lib/format-date";
import { formatMoney } from "@/lib/money";
import type { InvoiceData } from "@/lib/invoice/invoice-data";

const RED = "#8B1E1E";
const INK = "#18181B";
const MUTED = "#71717A";
const RULE = "#E4E4E7";

const styles = StyleSheet.create({
  page: { padding: 36, fontFamily: "Helvetica", fontSize: 10, color: INK },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 },
  logo: { width: 120 },
  title: { fontSize: 18, color: RED, fontFamily: "Helvetica-Bold" },
  meta: { marginTop: 4, fontSize: 10, color: MUTED },
  section: { marginBottom: 14 },
  label: { color: MUTED, marginBottom: 2 },
  row: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: RULE },
  head: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: RULE, color: MUTED },
  colItem: { flex: 4 },
  colQty: { flex: 1, textAlign: "right" },
  colUnit: { flex: 2, textAlign: "right" },
  colTotal: { flex: 2, textAlign: "right" },
  totals: { alignItems: "flex-end", marginTop: 6 },
  line: { flexDirection: "row", marginBottom: 3, width: 220 },
  lineLabel: { flex: 1, color: MUTED },
  lineValue: { width: 90, textAlign: "right" },
  grand: { flexDirection: "row", marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: INK, width: 220 },
  grandLabel: { flex: 1, fontFamily: "Helvetica-Bold" },
  grandValue: { width: 90, textAlign: "right", fontFamily: "Helvetica-Bold" },
  balance: { marginTop: 8, textAlign: "right", color: RED, fontFamily: "Helvetica-Bold" },
  paid: { marginTop: 8, textAlign: "right", color: RED, fontFamily: "Helvetica-Bold" },
  bank: { marginTop: 16, padding: 10, borderWidth: 1, borderColor: RULE },
  footer: { position: "absolute", bottom: 28, left: 36, right: 36, color: MUTED, fontSize: 9, textAlign: "center" },
});

/** The invoice a client receives before paying. It states what is owed and how to pay. */
export function InvoiceDocument({ data, logo }: { data: InvoiceData; logo: Buffer | null }) {
  const isDelivery = data.fulfilment === "delivery";
  return (
    <Document title={`Invoice ${data.orderNumber}`} author="Butter & Scotch">
      <Page size="A5" style={styles.page}>
        <View style={styles.header}>
          {logo ? (
            /* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf images take no alt text */
            <Image src={logo} style={styles.logo} />
          ) : (
            <View />
          )}
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.title}>Invoice</Text>
            <Text style={styles.meta}>Number {data.orderNumber}</Text>
            <Text style={styles.meta}>Issued {formatFulfilDate(data.issuedOn)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Bill to</Text>
          <Text>{data.customerName}</Text>
          <Text style={{ color: MUTED }}>{data.email}</Text>
          {data.phone ? <Text style={{ color: MUTED }}>{data.phone}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>{isDelivery ? "Delivery" : "Pickup"}</Text>
          <Text>{formatFulfilDate(data.fulfilDate)}</Text>
          {data.location ? <Text style={{ color: MUTED }}>{data.location}</Text> : null}
        </View>

        <View style={styles.section}>
          <View style={styles.head}>
            <Text style={styles.colItem}>Description</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colUnit}>Each</Text>
            <Text style={styles.colTotal}>Amount</Text>
          </View>
          {data.lines.map((line, index) => (
            <View key={`${line.description}-${index}`} style={styles.row} wrap={false}>
              <Text style={styles.colItem}>{line.description}</Text>
              <Text style={styles.colQty}>{line.quantity}</Text>
              <Text style={styles.colUnit}>{line.unitCents === null ? "—" : formatMoney(line.unitCents)}</Text>
              <Text style={styles.colTotal}>{formatMoney(line.lineTotalCents)}</Text>
            </View>
          ))}

          <View style={styles.totals}>
            <View style={styles.grand}>
              <Text style={styles.grandLabel}>Total</Text>
              <Text style={styles.grandValue}>{formatMoney(data.totalCents)}</Text>
            </View>
            {data.parts.map((part, index) => (
              <View key={`${part.receivedOn}-${index}`} style={styles.line}>
                <Text style={styles.lineLabel}>Received {formatFulfilDate(part.receivedOn)}</Text>
                <Text style={styles.lineValue}>{formatMoney(part.amountCents)}</Text>
              </View>
            ))}
            {data.paidInFull ? (
              <Text style={styles.paid}>Paid in full</Text>
            ) : (
              <Text style={styles.balance}>Balance due {formatMoney(data.balanceCents)}</Text>
            )}
          </View>
        </View>

        {!data.paidInFull ? (
          <View style={styles.bank} wrap={false}>
            <Text style={styles.label}>Pay by bank transfer</Text>
            <Text>{data.bank.bank}</Text>
            <Text>{data.bank.account_name}</Text>
            <Text>Transit {data.bank.transit} · Account {data.bank.account_no_same_bank}</Text>
            <Text style={{ marginTop: 4, color: MUTED }}>Please put {data.orderNumber} in the transfer notes.</Text>
          </View>
        ) : null}

        {data.whatsappNumber ? <Text style={styles.footer}>Questions? WhatsApp {data.whatsappNumber}</Text> : null}
      </Page>
    </Document>
  );
}
