# Design

The DropSecure interface, as built. Tokens live in `tailwind.config.js`; base styles and motion in `src/index.css`. Product truth is in `PRODUCT.md`.

## World

Security printing: the paperwork that proves something is genuine (cheques, stamp paper, passport pages). A parcel is released only to whoever holds its code, so each parcel is shown as a **counterfoil slip** and codes sit on **guilloche** line work. Dark theme only.

Mode: Operate. Standard web controls everywhere; the world contributes type, palette, density and one signature move.

## Colour

| Token | Value | Use |
|---|---|---|
| `canvas.base` | `#0B110F` | Page ground (cheque-ink green-black) |
| `canvas.surface` | `#111916` | Panels, header, sidebar |
| `canvas.raised` | `#18221E` | Locker-bank frame, chips, hover |
| `canvas.overlay` | `#1F2B26` | Selected nav, occupied doors |
| `canvas.shell` / `shell-raised` | `#0F261E` / `#16322A` | Committed shell colour: app header, admin rail, kiosk banner, courier top bar |
| `border.shell` | `#1E3D32` | Edges of the shell |
| `border.subtle / DEFAULT / muted / strong` | `#1A2420 / #26332D / #35453D / #4A5C53` | Hairlines, inputs, perforations |
| `fg` | `#ECE8DE` | Primary text (security-paper white), 14.6:1 on surface |
| `fg.muted` | `#A7B0A9` | Secondary text, 8.0:1 on surface |
| `fg.subtle` | `#86918A` | Captions, 5.5:1 on surface. Not on `overlay`. |
| `accent` | `#D9B65E` | Foil gold. Primary buttons, current selection, focus ring, guilloche ink. Text on it is `accent.fg` `#16120A` (9.6:1). |
| `status.info` | `#8DB4EA` | Awaiting pickup, dropped off |
| `status.success` | `#64C08F` | Collected, door open |
| `status.warning` | `#E59446` | Waiting over 24h, under 24h left |
| `status.danger` | `#EF7565` | Expired, wrong code, locked door indicator |

Rules: one accent; state colours only where they carry a state, always with a text label; no gradients, glows or glass.

## Type

- **Public Sans** (400/500/600/700) for all UI. Self-hosted via `@fontsource`.
- **Spline Sans Mono** (400/500/600) only for tracking codes, pickup codes, locker IDs, IP addresses and countdowns.
- Fixed rem scale, ratio about 1.2: `2xs 11 / xs 12 / sm 14 / base 16 / lg 18 / xl 22 / 2xl 28 / 3xl 36 / 4xl 48`.
- Headings `text-wrap: balance`, paragraphs `pretty`, numbers `tabular-nums`.

## Shape and space

- Radii: `sm 3px` (locker doors), `DEFAULT 6px` (controls), `lg 9px` (panels, slips), `xl 12px` (dialogs). Nested radius = outer minus padding (locker frame 9px with 6px padding → 3px doors).
- 4px base spacing. Panels pad 20 to 24px. More space above a heading than below.
- Shadows only on dialogs (`shadow-popover`).

## Signature move

1. **Slip** (`components/ui/Slip.tsx`): stub and body split by a dashed perforation with notches at both ends. Used for student parcels, the gateway sample, and the courier and kiosk confirmations.
2. **Guilloche** (`components/ui/Guilloche.tsx`): hairline interlaced strands in accent at 10 to 30% opacity, only behind codes and the countdown amount box. Never as page decoration.

## One app, four devices

- **Courier (phone):** full-screen flow, no portal tabs. Top bar with back, station and a 6-segment progress bar; one question per screen (campus, student, carrier, compartment, photo, review); a fixed bottom bar with one primary action in thumb reach. Success prints a slip and goes straight back to "who is it for" at the same gate.
- **Kiosk (tablet):** full-screen terminal with a station banner, clock and a staff-only station picker. Start screen, then a code screen with an on-screen keypad (the device keyboard stays closed), then a release screen that returns to the start on its own after 20 seconds. A half-finished pickup clears after 60 seconds without input. Taller locker doors for touch.
- **Student (phone or computer):** parcel cards with the countdown; on phones each card has "Pickup code" and "At the kiosk"; on desktop a side panel shows the photo, the rotating QR and code inline, and the parcel's history.
- **Operations (desktop first):** shell rail, counts strip, 7-day drop-off chart, "waiting over 24h" list, lockers by campus, recent activity, a filterable parcels table and a parcel detail dialog with its audit trail.

## Components

- `Button`: primary (gold), secondary, outline, ghost, danger; sizes sm 32 / md 40 / lg 48 / xl 56px. Press feedback `scale(0.97)`.
- `Input`, `Select`, `Label`, `Notice` (danger/warning/success/info/neutral).
- `CodeInput`: six cells over one real input (paste and one-time-code autofill work).
- `StatusBadge`: dot + label on `canvas.raised`.
- `Dialog`: Radix dialog, focus-trapped, Esc closes.
- `SmartLockerGrid`: 4×3 bank, door height by size (small, medium, large). Red dot = locked with a parcel, green = open, gold outline = selected.
- `SignInPanel`, `AppShell` (header with portal tabs, optional sidebar + mobile tab strip, page title row, footer).

## Motion

Strong ease-out `cubic-bezier(0.23, 1, 0.32, 1)`.
- Buttons and rows: 140ms press.
- Dialogs: 220ms fade and scale from 0.97.
- Locker doors: 200ms colour change.
- One authored moment: the confirmation slip prints top to bottom (`clip-path`, 520ms) after a drop-off or a successful pickup.
- `prefers-reduced-motion`: opacity only, no scale, no skeleton pulse.

## Copy

Sentence case. Controls name their action ("Lock in L-03", "Open L-02", "Send overdue reminders"). Errors say what happened and what to do. Simulated hardware and sample data are always labelled.
