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
 * Storefront footer, as wide as the menu. Phones: one centred column, brand first, then the
 * community panel. md: two columns. lg: three columns with the middle one blank, the brand block
 * (logo, social and WhatsApp icons, email) at left and the "Join the community" panel at right.
 * A thin rule closes it with the Chaconia Labs credit. The WhatsApp icon
 * is left out when no number is set, rather than shown broken.
 */
export function SiteFooter({ whatsappHref }: { whatsappHref: string | null }) {
  const links = whatsappHref
    ? [...SOCIAL_LINKS, { label: "WhatsApp", href: whatsappHref, Icon: WhatsAppIcon }]
    : SOCIAL_LINKS;

  return (
    <footer className="mx-auto mt-20 w-full max-w-6xl px-4 pb-8">
      <div className="grid items-center gap-10 border-t border-olive-line pt-12 md:grid-cols-2 lg:grid-cols-3">
        {/* lg: brand in the first column, the middle column left blank, the community panel in the third. */}
        <div className="flex flex-col items-center text-center md:items-start md:text-left">
          <Image
            src="/brand/logo-red-wide.png"
            alt="Butter and Scotch"
            width={471}
            height={238}
            className="h-16 w-auto md:h-20"
          />

          <ul className="mt-5 flex items-center gap-1 md:-ml-3">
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
            className={`mt-1 inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-bold text-olive-ink transition-colors hover:text-crimson-deep ${FOCUS}`}
          >
            <Mail className="size-4 text-olive" aria-hidden="true" />
            {STORE_EMAIL}
          </a>
        </div>

        <div className="lg:col-start-3">
          <CommunitySignup />
        </div>
      </div>

      <p className="mt-12 flex items-center justify-center gap-2 border-t border-olive-line pt-6 text-sm text-olive md:justify-start">
        Powered by
        <Image src="/brand/chaconia-labs.png" alt="Chaconia Labs" width={360} height={98} className="h-5 w-auto" />
      </p>
    </footer>
  );
}
