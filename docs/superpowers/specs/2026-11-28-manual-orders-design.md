# Manual orders: design

Date: 2026-11-28. Status: draft, for the owner's approval.

## 1. Intent

The owner takes custom and catering jobs outside the online menu. Today those live outside the app. She wants to create them in the admin herself, produce an invoice to send the client, and track them alongside website orders.

These jobs almost never use menu products, so each line is free text: a description, a quantity and an amount.

The app's job is **record keeping**. The owner manages payment herself: the client pays by bank transfer, she checks her bank, and she marks the order paid. The app does not chase, enforce or calculate anything she has not told it.

## 2. Goals

- Staff can create an order from the admin with customer details, a date, pickup or delivery, and any number of free-text lines.
- A created manual order is a normal order: it has an order number, appears in Orders, Home tiles and counts, the calendar, and goes through the customer flow (order email with private link and bank details, customer order page, confirmation email and receipt once paid).
- Staff can download an **invoice PDF** for a manual order at any time, to send the client.
- Staff can **mark a manual order paid** (paid in full) without a payment proof. This confirms the order exactly as confirming a proof does today.
- Staff can optionally **record a part payment** (amount, date, optional note). The order page and invoice show "Paid X of Y, balance Z". Part payments never change the order status.

## 3. Non-goals

- No deposit rules, due dates, payment schedules or automatic status changes from part payments.
- No reminders or chasing for manual orders.
- No new statuses. Manual orders use the existing status flow.
- No discounts, tax or delivery-fee lines as special types. A discount or a delivery charge is just another line with the amount she types (a negative amount is not supported; see 7.3).
- No change to website checkout.

## 4. Anti-goals (would be a failure even if it works)

- Website orders behave differently in any way after this change.
- A manual order is refused because the day is full or blocked. She has chosen to take the job.
- The client sees an invoice or order page that says "confirmed" or "paid" before she marks it paid.
- Part payments silently confirm an order.

## 5. Constraints (from the current code)

- `order_items` already stores free text per line: `item_id` is nullable, with `item_name`, `unit_label`, `unit_price_cents` and `quantity`. Quantity is limited to 1 to 100 by a check constraint.
- Orders are created by the `create_order_with_items` database function (latest version in `supabase/migrations/0009_v2_consent_text.sql`). It refuses blocked dates and dates at the daily cap, upserts the `customers` row by email, and requires `policy_version`, `policy_accepted_at`, `allergies`, `email` and `phone` (all `not null` on `orders`).
- Payments live in `payments` (`amount_cents`, `receipt_path`, `status` in submitted / confirmed / rejected, `reviewed_by`, `reviewed_at`).
- Staff status changes go through `STAFF_TRANSITIONS` in `lib/order-status.ts`. Confirming today only goes `proof_submitted → confirmed` via `lib/admin/verify-payment.ts`, which also sends the confirmation email.
- The receipt PDF (`lib/receipt/*`, `app/admin/(protected)/orders/[id]/receipt/route.ts`, customer route under `app/(shop)/order/[token]/receipt`) exists only once an order is confirmed, ready or completed.
- Emails: `lib/email/templates` (`OrderReceived` carries the private link and bank details; `OrderConfirmed` on payment).
- Admin UI follows `ADMIN-DESIGN.md` (shadcn, blue primary, green confirm, red destructive, Inter, phone first).

## 6. Approaches considered

- **A. A normal order with a "manual" marker (chosen).** Manual orders live in `orders` and `order_items`, created by a new staff-only database function that skips the cap and blocked-date checks. A small table logs part payments. Everything that lists or shows orders already works. Cost: order code must tolerate orders with no policy acceptance or allergies entered by the customer.
- **B. A separate Jobs / Invoices section.** Isolated from website orders, but would not go through the customer flow, and would need its own list, calendar, emails and statuses. Roughly double the work, and the two would drift apart. Rejected.
- **C. Staff fill in the storefront checkout.** Checkout only accepts menu items, not free text. Rejected.

The owner chose A.

## 7. Design

### 7.1 Data (one migration, `0010_manual_orders.sql`)

- `orders.source text not null default 'website' check (source in ('website', 'manual'))`. Existing rows become `website`.
- `orders.policy_accepted_at` becomes nullable, with a check that it is not null when `source = 'website'`. Manual orders store the current `policy_version` and a null `policy_accepted_at` (the client did not tick anything).
- `order_items.quantity` check widened from `1..100` to `1..10000`. Website checkout keeps its own per-item limits in app validation, so this does not change website behaviour.
- New table `part_payments`: `id`, `order_id` (cascade), `amount_cents int > 0`, `received_on date not null`, `note text null (max 200)`, `created_by uuid` (staff user), `created_at`. RLS: staff only, same pattern as `order_events`.
- New function `staff_create_manual_order(order_data jsonb, items jsonb)`: same shape as `create_order_with_items`, but no blocked-date or cap check, sets `source = 'manual'`, `status = 'awaiting_payment'`, `payment_window_started_at = now()`, and upserts the customer by email without changing their broadcast opt-in. Callable by the service role only, like the existing one.
- Database types (`lib/database.types.ts`) regenerated.

### 7.2 Status rules

- New staff action `mark_paid`: `awaiting_payment → confirmed` and `proof_submitted → confirmed`. Allowed **only when `source = 'manual'`**.
- Marking paid inserts a `payments` row: `amount_cents = total_cents`, `status = 'confirmed'`, `receipt_path = null`, `reference = null`, `reviewed_by` = staff, `reviewed_at = now()`. If a submitted proof exists it is also confirmed, so nothing is left dangling in the Payments queue.
- It then does what confirming a proof does today: order event `payment_confirmed` and `order_confirmed`, and the `OrderConfirmed` email (with an "Email the customer" checkbox, default on, like Mark ready).
- If the client uploads a proof through their link, the normal proof review works unchanged.

### 7.3 Lines

- Each line: **description** (required, 1 to 200 chars, stored in `item_name`), **quantity** (whole number 1 to 10,000), **amount**. `unit_label` stores a fixed `"each"`.
- Amount is the **price per unit**; the form shows the line total live (quantity × amount) and the order total. See open question Q1.
- Amounts in TTD, two decimals, stored as cents. Zero allowed (for "included" lines); negative not allowed.
- At least one line. No upper limit beyond what fits the form (50 lines, a sanity cap).
- Subtotal = sum of lines; adjustments 0; total = subtotal.

### 7.4 Create order (admin)

- Entry: a **"New order"** button (blue, `Plus` icon) at the top right of the Orders list. Route `/admin/orders/new`.
- Form (shadcn `Card` sections, phone first):
  1. **Customer:** name (required), email (required, used for the order link and the customer record), phone (optional; stored as empty string when blank).
  2. **When and where:** date (any date from today on; no lead time, no cap, blocked days allowed), pickup or delivery; pickup location from the settings list, delivery address free text.
  3. **Items:** repeating rows of description, quantity, amount, with line total; "Add line" (outline) and a remove icon button per row (labelled). Running total at the bottom.
  4. **Notes:** optional, internal and shown to the customer as today. **Allergies:** optional, defaults to "None".
  5. **Email the customer** checkbox, default on.
  6. Actions: **Create order** (blue primary), Cancel (ghost, back to Orders).
- Validation with zod on the server action, errors next to each field (`role="alert"`), matching existing admin forms.
- On success: redirect to the new order's page with a toast "Order BS-0xxx created".
- If "Email the customer" is on: send `OrderReceived` (link + bank details) to the client. `StaffNewOrder` is not sent (staff made it).

### 7.5 Order page (manual orders)

- Header shows a **"Manual"** pill next to the status, so staff can tell them apart.
- Header card action area keeps **Cancel order**; adds **Mark paid** (green, `BadgeCheck`) in the Next step card while the order is awaiting payment or proof submitted. Confirm dialog: "Mark BS-0xxx paid in full? The order is confirmed and the customer is emailed their receipt."
- New **Payments** card (blue tint icon) for manual orders: list of part payments (date, amount, note), "Paid X of Y" and "Balance Z", and a **Record part payment** button (outline) at the right of the title, opening a dialog (amount, date default today, note). Deleting a mistaken part payment: a small remove button per row with a confirm dialog.
- **Download invoice** (outline, `FileText`) in the Items card, available in every status except cancelled.
- History: new events `manual_order_created`, `part_payment_recorded`, `part_payment_removed`, `marked_paid`, coloured per the existing timeline tones.

### 7.6 Invoice PDF

- Reuses the receipt renderer (`lib/receipt/render-receipt`) layout and branding, titled **Invoice**, number = order number, dated the order's creation date.
- Shows: client name, email, phone; fulfil date and pickup / delivery; the lines (description, qty, unit amount, line total); total; part payments received (if any) and **balance due**; bank details and "Please put BS-0xxx in the transfer notes".
- Never says "paid" or "confirmed" unless the order is confirmed or later; once paid it shows "Paid in full".
- Staff route `/admin/orders/[id]/invoice`. Customer route `/order/[token]/invoice`, linked from the customer order page for manual orders.

### 7.7 Lists and Home

- Orders list: a small "Manual" pill after the order number. No other change.
- Home tiles, calendar counts and the Payments queue include manual orders like any other order. The daily cap is not enforced on them when they are created, but they **do count toward the cap** for website customers on that day (my call: this is what the existing website function already does, and changing it would mean editing website checkout).

### 7.8 Customer-facing details (my calls)

- **Part payments are visible to the client** as "Paid X of Y · Balance Z" on the customer order page and on the invoice. Part-payment **notes are staff-only** and never shown to the client.
- **Delivery wording:** for manual orders, the customer page and `OrderReceived` email drop the "delivery amount is confirmed later and paid on delivery" message, because any delivery charge is already a line on the order. Website orders keep the current wording unchanged.
- **Receipt after part payments:** the receipt stays as today, "Paid in full", for the order total, dated the day she marks it paid. Part payments are listed on the invoice only, not the receipt.

## 8. Left to the builder

- Exact file layout, component names and server action structure, following existing patterns (`lib/admin/*-repo.ts`, `runStaffAction`, zod schemas in `lib/validation.ts`).
- Integration tests in the existing style (`lib/__tests__/*.int.test.ts`) for the new function, `mark_paid` and part payments; unit tests for line maths and validation.
- Whether the invoice renderer is a new function or a mode flag on the receipt renderer.
- Event and email copy wording, in the owner's voice.

## 8.5 Decisions taken for the build (owner said "ok lets build it")

- **Q1:** amount is price per unit; line total is shown live in the form and stored as unit price × quantity.
- **Q2:** manual orders do not accept proof uploads. The client sees bank details and the invoice; staff record payment with Mark paid or part payments.
- **Q3:** no editing. Cancel and recreate.

## 9. Open questions for the owner (answered above by defaults)

- **Q1. Line amount.** Is the amount she types the **price per unit** (150 cupcakes × 10.00 = 1,500.00) or the **line total** (150 cupcakes, 1,500.00)? Lines are stored as unit price × quantity, so "line total" needs a stored line-total column read everywhere items are shown (customer page, emails, receipt, invoice); otherwise 1,000.00 for 3 items cannot be stored exactly.
- **Q2. Proof uploads on manual orders.** If the client uploads a proof for a deposit, today's review can only confirm (wrongly marks the order paid) or reject (tells them their payment was rejected). Options: hide proof upload on manual orders; or add a "Record as part payment" choice to the review.
- **Q3. Editing.** Does she need to **edit** a manual order after creating it (change lines or amounts before the client pays), or is cancel-and-recreate acceptable for now?

## 10. Build status (2026-11-28)

Built and tested:
- Migration `0010_manual_orders.sql`: `orders.source`, nullable customer policy for manual orders, quantity up to 10,000, `part_payments` (staff-only RLS), `staff_create_manual_order` (service role only). Applied to the local database; **not yet applied to the hosted Supabase project.**
- Pure money rules and tests (`lib/manual-orders/math.ts`).
- Create, mark paid and part payments as use cases with injected repos (`lib/manual-orders/create.ts`, `payments.ts`), real Supabase repos (`repo.ts`), and tests, including an integration test against the local database.
- Admin: **New order** page and form (`/admin/orders/new`), **Mark paid in full** card, **Payments** card with part payments, balance and removal, Manual pill on the list and order page, **Download invoice**.
- Invoice PDF for staff and for the customer (`lib/invoice/*`, `/admin/orders/[id]/invoice`, `/order/[token]/invoice`).
- Customer page: no proof upload for manual orders (enforced on the server too), bank details shown, Payments section with balance and part payments (never notes), delivery paragraph hidden for manual orders, invoice download.
- Order-received email: no delivery paragraph for manual orders.

Not yet verified in the browser: submitting the New order form, the Mark paid and Record part payment dialogs, the invoice download button, and the customer page for a manual order. The logic and database paths are covered by tests.
