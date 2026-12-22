# Product

<!-- impeccable:product-schema 1 -->

> Written without a live interview. Facts marked _(inferred)_ come from the repository and the owner's earlier notes, not from a confirmed answer. Correct them here.

## Platform

web

## Users

- **Students living on campus** (primary). They get a delivery alert with a 6-digit code, check what arrived and when it expires, then walk to the gate kiosk to collect. Mostly on a phone, often in a hurry between classes _(inferred)_.
- **Couriers** (Amazon, BlueDart, Delhivery, Swiggy, Flipkart, DTDC). They stand at the gate with a parcel in hand, pick the student, photograph the parcel and drop it in a free compartment. No login. Phone in one hand, parcel in the other.
- **Campus operations staff** (admin). They watch how many parcels are waiting, which are stale, read the audit log and the notification outbox, and run the overdue sweep. Desktop, office lighting.
- **The kiosk itself**: a touch terminal at the main gate where the student types the tracking code and OTP to open a locker door.

## Product Purpose

DropSecure replaces the security gate's paper register for parcels. Every parcel gets a photo, a locker, a tracking code and a one-time code sent to the student; the locker only opens with that code; every step is logged. Success means no parcel is handed to the wrong person and nothing sits unclaimed past 48 hours.

## Positioning

A gate ledger that can't be forged: photo proof at drop-off, a code only the recipient has, and an audit trail, run across several campuses of one college group.

## Operating Context

- Campuses in the demo data: Fr. CRCE Bandra (main gate station), Fr. CRIT Vashi (reception terminal), Agnel Nerul (library drop station).
- Each station has 12 compartments: L-01 to L-04 small, L-05 to L-08 medium, L-09 to L-12 large. The locker hardware is simulated and must be labelled as simulated.
- Timings from code: stale after 24 hours, expired after 48 hours, 5 wrong OTP attempts lock the parcel, the dynamic QR token rotates every 30 seconds.
- The cloud stack (AWS) is shut down; the frontend must be previewable with sample data and the backend and API contracts must stay as they are.

## Capabilities and Constraints

- Four portals under one app: `/courier`, `/kiosk`, `/student`, `/admin`, plus a chooser at `/`.
- Courier: pick campus, carrier, student, compartment; take or attach a photo (direct upload via presigned URL); add a note; confirm deposit.
- Kiosk: switch station, find a parcel by tracking code or by tapping a locked compartment, enter the 6-digit OTP, release the door.
- Student: sign in, see parcels with status, locker, time remaining, photo proof; show a rotating QR code; jump to the kiosk.
- Admin: sign in; overview metrics and campuses; audit log; student directory; notification outbox; system health; run sweep.
- Demo mode (`CONFIG.IS_DEMO_MODE`) pre-fills sign-in forms with demo accounts.

## Brand Commitments

- Dark theme only (owner's words).
- Must look official and real, like a large company's product, not AI-generated. No rainbow of colours, glows or decorative badges (owner's words).
- Name: DropSecure. No logo asset exists yet.

## Evidence on Hand

- Demo parcel photo: `public/demo-package.jpeg`.
- Seed data in `backend/src/db/seed.ts` (students, campuses, parcels).
- No customer quotes, usage numbers or uptime figures. Do not invent any.

## Product Principles

1. The code is the key: every screen should make the next step toward handing over the right parcel obvious.
2. Honest about what is simulated (locker hardware, demo data).
3. Calm under pressure: a courier at a busy gate and a student at a kiosk must finish in seconds.
4. Every action leaves a record.

## Accessibility & Inclusion

- WCAG AA contrast on all text _(inferred)_.
- Kiosk and courier screens are touch-first: large targets, numeric keypad for codes _(inferred)_.
