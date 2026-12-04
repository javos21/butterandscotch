import type { CSSProperties, ReactNode } from "react";
import { Body, Button, Container, Head, Html, Img, Section } from "@react-email/components";
import { formatMoney } from "@/lib/money";

/** Cents as "$300.00". Emails always show the dollar sign, unlike the storefront. */
export function formatEmailMoney(cents: number): string {
  return `$${formatMoney(cents)}`;
}

let siteUrlMissingLogged = false;

/**
 * The public site origin for links in email. Throws when NEXT_PUBLIC_SITE_URL is unset, so a
 * template never renders a relative link. The first missing read is logged.
 */
export function siteUrl(): string {
  const url = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
  if (!url) {
    if (!siteUrlMissingLogged) {
      siteUrlMissingLogged = true;
      console.error("[email] NEXT_PUBLIC_SITE_URL is not set; email links cannot be built");
    }
    throw new Error("NEXT_PUBLIC_SITE_URL is not set");
  }
  return url;
}

/* Storefront colours (DESIGN.md), kept light so every mail client shows them the same. */
const CREAM = "#FEF8F1";
const CARD = "#FFFFFF";
const INK = "#3E3A0E";
const LINE = "#E6DFD0";
const CRIMSON = "#820914";
/** Clean sans stack. Set on the card too, because Gmail drops <body> styles. */
const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const body: CSSProperties = {
  margin: 0,
  padding: "24px 12px",
  backgroundColor: CREAM,
  color: INK,
  fontFamily: FONT,
};

const card: CSSProperties = {
  maxWidth: 560,
  margin: "0 auto",
  backgroundColor: CARD,
  border: `1px solid ${LINE}`,
  borderRadius: 16,
  color: INK,
  fontFamily: FONT,
};

/*
 * Element styles for what the templates write as plain HTML (paragraphs, lists, links).
 * Gmail, Apple Mail and Outlook all honour a <style> block in <head> for element selectors.
 */
const BASE_CSS = `
  .bs-content p { margin: 0 0 16px; }
  .bs-content ul { margin: 0 0 16px; padding-left: 20px; }
  .bs-content li { margin: 0 0 6px; }
  .bs-content strong { color: #1F1C07; }
  .bs-content a { color: ${CRIMSON}; font-weight: bold; text-decoration: underline; }
`;

/** The shared frame for every email: the black logo, then the message on a white card. */
export function EmailLayout({ children }: { children: ReactNode }) {
  return (
    <Html lang="en">
      <Head>
        <style>{BASE_CSS}</style>
      </Head>
      <Body style={body}>
        <Container style={card}>
          <Section style={{ padding: "24px 32px 0", textAlign: "center" }}>
            <Img
              src={`${siteUrl()}/brand/logo-black-email.png`}
              alt="Butter and Scotch"
              width={112}
              height={58}
              style={{ display: "inline-block", margin: "0 auto" }}
            />
          </Section>
          <Section style={{ padding: "0 32px" }}>
            <div style={{ borderTop: `1px solid ${LINE}`, margin: "16px 0 24px" }} />
          </Section>
          <Section
            className="bs-content"
            style={{ padding: "0 32px 16px", fontSize: 16, lineHeight: 1.6, color: INK }}
          >
            {children}
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

/** The main action in an email, such as "View your order", drawn as a crimson button. */
export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p style={{ margin: "24px 0 8px" }}>
      <Button
        href={href}
        style={{
          backgroundColor: CRIMSON,
          color: "#FEF8F1",
          borderRadius: 999,
          padding: "12px 24px",
          fontSize: 16,
          fontWeight: "bold",
          textDecoration: "none",
          fontFamily: FONT,
        }}
      >
        {children}
      </Button>
    </p>
  );
}
