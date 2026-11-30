# Admin design system: Butter & Scotch

Status: **adopted.** This document governs the staff admin only (`app/admin/**`). It does not apply to the customer storefront, which is covered by `DESIGN.md` and `PRODUCT.md`. The admin does not try to match the storefront's look.

## 1. Purpose and mode

Staff use the admin on their phones to check payment proofs, confirm orders, mark them ready or completed, and handle date changes and cancellations. Both staff members are the owner and the developer. Speed and certainty matter more than brand expression.

**Mode: Operate.** Every screen should answer two questions at a glance: what needs doing, and what is the state of this order.

**Look:** a clean, high-contrast operations dashboard. Light grey page, white cards, near-black text, one strong blue for primary actions, and saturated colour only where it carries meaning. Reference: modern fintech admin dashboards (white cards on a grey canvas, coloured icon circles, solid colour summary tiles, pill status labels). What we take from that reference and what we leave is in section 9.

## 2. Colour

Every colour has one meaning, and that meaning is the same on every screen. Every coloured element also carries a text label or icon, so colour is never the only cue.

Tokens live in the `.admin-theme` block in `app/globals.css`. Use the tokens, never raw hex in components.

### 2.1 Surfaces and text

| Token | Value | Use |
|---|---|---|
| `background` | `#F3F5F9` | Page canvas (light grey) |
| `card` / `popover` | `#FFFFFF` | Cards, panels, dialogs, list rows |
| `foreground` | `#0B1220` | Primary text (near black) |
| `muted-foreground` | `#475569` | Secondary text, labels, metadata. Never lighter than this. |
| `muted` / `secondary` / `accent` | `#F1F5F9` | Quiet fills, table headers, hover rows |
| `border` | `#E2E8F0` | Card edges and dividers (decorative only) |
| `input` | `#64748B` | Outlines on inputs and outline buttons (4.7:1, visible edge) |
| `sidebar` | `#FFFFFF` | Navigation rail |
| `sidebar-accent` | `#EFF4FF` | Selected navigation item fill, with blue text |

### 2.2 Action colours

| Role | Colour | Token / variant | Used for |
|---|---|---|---|
| **Primary** | Blue `#1D4ED8` | `primary`, `variant="default"` | Review, Save, Filter, Search, Open, the selected nav item |
| **Confirm** | Green `#15803D` | `status-success`, `variant="success"` | Confirm payment, Mark ready, Mark completed, Save date change |
| **Destructive** | Red `#B91C1C` | `destructive`, `variant="destructive"` | Reject proof, Cancel order, Delete |
| **Secondary** | Neutral outline | `variant="outline"` | WhatsApp, Email customer, Change date, Download receipt, Back |
| **Tertiary** | Ghost | `variant="ghost"` | Inline links, back links |

Rules:
- **One primary or confirm action per screen.** Everything else is outline or ghost.
- **Blue means go or look, green means commit, red means stop or remove.** Never use red to mean "important", and never use green for anything destructive.
- **Brand red appears only in the logo.** It is not used for buttons, focus rings or the sidebar, so it can never be confused with a destructive action.
- Dialog confirm buttons match the action they confirm: green for "Yes, confirm", red for "Cancel order" or "Reject proof".

### 2.3 Status colours

Each order status has one hue. Pills use the dark text on its light tint; Home tiles use the solid colour with white text.

| Status | Label | Hue | Solid (text on tint) | Tint |
|---|---|---|---|---|
| `awaiting_payment` | Awaiting payment | Blue | `#1D4ED8` | `#DBEAFE` |
| `proof_submitted` | Payment being checked | Violet | `#6D28D9` | `#EDE9FE` |
| `confirmed` | Confirmed | Green | `#15803D` | `#DCFCE7` |
| `ready` | Ready | Green | `#15803D` | `#DCFCE7` |
| `completed` | Completed | Slate | `#334155` | `#F1F5F9` |
| `cancelled` | Cancelled | Red | `#B91C1C` | `#FEE2E2` |

Tokens: `status-info`, `status-progress`, `status-success`, `status-neutral`, `status-danger`, `status-warning`, each with a `-bg` tint.

### 2.4 Attention colours

| Meaning | Hue | Solid | Tint | Used for |
|---|---|---|---|---|
| Needs attention | Amber | `#B45309` | `#FEF3C7` | Stuck proof with no file, allergy notice, orders due today |
| Failed | Red | `#B91C1C` | `#FEE2E2` | Email failed to send |

### 2.5 Home tiles (solid colour)

Solid colour tiles are used **only on Home**, as the four "what needs doing" counts. Each tile is a link to the filtered list.

| Tile | Colour | Icon | Links to |
|---|---|---|---|
| Proofs to check | Violet `#6D28D9` | `ReceiptText` | `/admin/payments` |
| Awaiting payment | Blue `#1D4ED8` | `Hourglass` | `/admin/orders?status=awaiting_payment` |
| Due today | Amber `#B45309` | `CalendarClock` | `/admin/orders?date=<today>&status=open` |
| Ready to complete | Green `#15803D` | `PackageCheck` | `/admin/orders?status=ready` |

- White text on the solid colour. Every solid colour above meets at least 4.5:1 with white.
- A tile with a count of zero turns into a white card with the coloured icon circle, so empty tiles do not shout.
- No gradients, patterns or decorative overlays on tiles.

### 2.6 Contrast floor

- Body and label text: at least 4.5:1 against its surface. Large numbers (24px and up): at least 3:1.
- Interactive outlines and meaningful icons: at least 3:1.
- No text lighter than `muted-foreground` (`#475569`). No text under 12px.

## 3. Typography

- **Font: Inter** (variable), loaded with `next/font/google` in `app/admin/layout.tsx`, so it is only downloaded on admin pages. Fallback: `ui-sans-serif, system-ui, sans-serif`. The storefront's Young Serif and Nunito are not used in admin.
- **Base size:** 16px body on phones (stops iOS zoom in inputs). Dense tables and metadata may use 14px.
- **Weights:** 700 for page titles and big numbers, 600 for section titles and key values (order number, total), 500 for labels and buttons, 400 for body.
- **Scale:** 12 (pills, captions), 14 (metadata, table cells), 16 (body, section titles), 20 (page titles), 32 to 36 (tile counts).
- **Money and counts:** always `tabular-nums`.
- Sentence case everywhere. No all-caps labels.

## 4. Spacing, shape and elevation

- **Spacing scale:** 4px steps. Common values: 8 (within a group), 12 (rows in a card), 16 (card padding and between cards), 24 (between major sections).
- **Radius:** `--radius: 0.75rem`. Cards `rounded-xl`, tiles `rounded-2xl`, buttons pill (`rounded-full`, the shadcn default here), status pills `rounded-full`.
- **Elevation:** white cards on the grey canvas, separated by a soft shadow (`shadow-xs`) and the 1px `border`. Dialogs and sheets use a stronger shadow. No coloured shadows.

## 5. Components (shadcn first)

Build with the shadcn components in `components/ui/`. Do not hand-roll a control that shadcn provides.

| Need | Use |
|---|---|
| Panels | `Card`, `CardHeader`, `CardTitle`, `CardContent` |
| Buttons | `Button` (default = blue, success = green, destructive = red, outline, ghost) |
| Status | `StatusBadge` (tint plus dark text, always labelled) |
| Lists of orders or payments | Cards on phones; `Table` from 768px |
| Confirm and cancel dialogs | `Dialog` |
| Filters | `OrderFilters` (`Tabs` / `Select`) |
| Separators | `Separator` |
| Loading | `Skeleton` |
| Feedback | `Sonner` toast |
| Icons | Lucide, `size-4` in buttons and rows, `size-5` in icon circles |

**Icon circle:** a 40px circle (`size-10 rounded-full`) in a status tint with the icon in the matching solid colour. Used on Home tiles and section headers that need a fast visual anchor.

## 6. Layout

### 6.1 Phones (default)

- One column, 16px side gutter, no horizontal scroll.
- Touch targets at least 44px high (`min-h-11`).
- Home tiles: 2 × 2 grid.
- Order page order: header, next step, payment proof, fulfilment, order, other actions, history.

### 6.2 Tablets and desktop (768px and up)

- Home tiles: one row of four.
- Payment queue and order lists may switch to `Table`.

### 6.3 Navigation

- Desktop: `AdminSidebar`, white, logo at the top, selected item in a blue-tinted pill. Phone: `AdminTabBar` at the bottom.
- Back links go at the top of detail pages.

## 7. Patterns

### 7.1 Order page

1. **Header:** order number, status pill, customer name, phone and email, then WhatsApp and Email buttons.
2. **Next step:** the single forward action for the status (green).
3. **Payment proof:** proof image, expected total, reference, Reject (red) and Confirm (green).
4. **Fulfilment:** date, delivery address or pickup location.
5. **Order:** items, allergies (amber), notes, totals.
6. **Other actions:** Change date (outline), Cancel order (red), apart from the forward step.
7. **History.**

### 7.2 Payment queue

Each row: thumbnail, order number and expected amount, customer name, date, and one Review action.

### 7.3 Destructive actions

Always open a `Dialog` with a clear title, the consequence, a red confirm button named for the action, and a neutral "Back" or "Keep" button.

## 8. Accessibility

- Contrast as in section 2.6.
- Focus: the blue ring stays visible on every control.
- Colour is never the only cue: every status, tile and highlight has a label.
- Respect `prefers-reduced-motion` (set globally).
- Errors appear next to the field and are announced (`role="alert"`).

## 9. What we take from the reference, and what we leave

**Take:** grey canvas with white cards; coloured icon circles; solid colour summary tiles (Home only); pill status labels; one strong blue primary; a geometric sans (Inter); generous radius.

**Leave:** charts and trend lines (no decision depends on them yet); avatar greeting, top search bar and notification bell (clutter on a phone); small pale grey text (fails contrast); gradients and decorative overlays on tiles; bright green and orange with white text (fail contrast, so we use one shade darker); desktop-first density.
