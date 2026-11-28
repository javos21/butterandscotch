import Image from "next/image";
import Link from "next/link";
import { Mail, MessageCircle, Search } from "lucide-react";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/shop/SocialIcons";

const SOCIAL_LINKS = [
  { label: "Instagram", href: "http://instagram.com/butterandscotchtt", Icon: InstagramIcon },
  { label: "TikTok", href: "https://www.tiktok.com/@butterandscotchtt", Icon: TikTokIcon },
  { label: "Facebook", href: "https://www.facebook.com/butterscotchtt/", Icon: FacebookIcon },
] as const;

const EMAIL = "butterandscotchtt@gmail.com";

const FOCUS =
  "rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-holly focus-visible:ring-offset-2 focus-visible:ring-offset-cream";

const SOCIAL_LINK = `inline-flex size-11 items-center justify-center text-olive transition-colors hover:text-crimson-deep ${FOCUS}`;

const CONTACT_LINK = `inline-flex min-h-11 items-center gap-2 text-base font-bold text-olive-ink transition-colors hover:text-crimson-deep ${FOCUS}`;

/**
 * Storefront footer, a centred sign-off with no panel and no dividers: the logo, the social icons,
 * the contact links on one line, and the Chaconia Labs credit. The same arrangement holds at every
 * width; only the contact links change from a stack to a row. The WhatsApp link is hidden when no
 * number is set.
 */
export function SiteFooter({ whatsappHref }: { whatsappHref: string | null }) {
  return (
    <footer className="mx-auto mt-20 max-w-3xl px-4 pb-10 text-center">
      <Image src="/brand/logo-red-wide.png" alt="Butter and Scotch" width={471} height={238} className="mx-auto h-12 w-auto" />

      <ul className="mt-6 flex items-center justify-center gap-2">
        {SOCIAL_LINKS.map(({ label, href, Icon }) => (
          <li key={label}>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={SOCIAL_LINK}>
              <Icon className="size-5" />
            </a>
          </li>
        ))}
      </ul>

      <nav aria-label="Contact" className="mt-8 flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-x-8">
        {whatsappHref ? (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={CONTACT_LINK}>
            <MessageCircle className="size-5 text-olive" aria-hidden="true" />
            WhatsApp us
          </a>
        ) : null}
        <a href={`mailto:${EMAIL}`} className={CONTACT_LINK}>
          <Mail className="size-5 text-olive" aria-hidden="true" />
          {EMAIL}
        </a>
        <Link href="/find-order" className={CONTACT_LINK}>
          <Search className="size-5 text-olive" aria-hidden="true" />
          Find my order
        </Link>
      </nav>

      <p className="mt-10 flex items-center justify-center gap-2 text-sm text-olive">
        Powered by
        <Image src="/brand/chaconia-labs.png" alt="Chaconia Labs" width={360} height={98} className="h-5 w-auto" />
      </p>
    </footer>
  );
}
