import Image from "next/image";
import { Mail } from "lucide-react";
import { CommunitySignup } from "@/components/shop/CommunitySignup";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/shop/SocialIcons";

const SOCIAL_LINKS = [
  { label: "Instagram", href: "http://instagram.com/butterandscotchtt", Icon: InstagramIcon },
  { label: "TikTok", href: "https://www.tiktok.com/@butterandscotchtt", Icon: TikTokIcon },
  { label: "Facebook", href: "https://www.facebook.com/butterscotchtt/", Icon: FacebookIcon },
] as const;

const STORE_EMAIL = "butterandscotchtt@gmail.com";

const FOCUS =
  "rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-holly focus-visible:ring-offset-2 focus-visible:ring-offset-cream";

const SOCIAL_LINK = `inline-flex size-11 items-center justify-center text-olive transition-colors hover:text-crimson-deep ${FOCUS}`;

/**
 * Storefront footer, a centred sign-off with no panel and no dividers: the "Join the community"
 * email box, the logo, the social and WhatsApp icons, one quiet email line (so checkout and order
 * pages keep a way to get in touch), and the Chaconia Labs credit. The WhatsApp icon is left out
 * when no number is set, rather than shown broken.
 */
export function SiteFooter({ whatsappHref }: { whatsappHref: string | null }) {
  const links = whatsappHref
    ? [...SOCIAL_LINKS, { label: "WhatsApp", href: whatsappHref, Icon: WhatsAppIcon }]
    : SOCIAL_LINKS;

  return (
    <footer className="mx-auto mt-20 max-w-3xl px-4 pb-10 text-center">
      <CommunitySignup />

      <Image src="/brand/logo-red-wide.png" alt="Butter and Scotch" width={471} height={238} className="mx-auto mt-14 h-12 w-auto" />

      <ul className="mt-5 flex items-center justify-center gap-2">
        {links.map(({ label, href, Icon }) => (
          <li key={label}>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={SOCIAL_LINK}>
              <Icon className="size-5" />
            </a>
          </li>
        ))}
      </ul>

      <a
        href={`mailto:${STORE_EMAIL}`}
        className={`mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-olive transition-colors hover:text-crimson-deep ${FOCUS}`}
      >
        <Mail className="size-4" aria-hidden="true" />
        {STORE_EMAIL}
      </a>

      <p className="mt-8 flex items-center justify-center gap-2 text-sm text-olive">
        Powered by
        <Image src="/brand/chaconia-labs.png" alt="Chaconia Labs" width={360} height={98} className="h-5 w-auto" />
      </p>
    </footer>
  );
}
