---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/pages"]
---

# Surface brief: DropSecure app (all four portals and the chooser)

Scope: replacement visual world for the whole frontend (`/`, `/courier`, `/kiosk`, `/student`, `/admin`). Mode: Operate. Build path: code-led.
Audience and job: see PRODUCT.md. Constraints: dark theme only (owner), official and real, no rainbow colours, glows or filler badges (owner); backend, API calls and AWS code unchanged; previews run on sample data.
Proof: real seed names, campuses, 12-compartment stations, 48h window, 5-attempt lock, 30s rotating QR token. No invented customers or metrics.

Grounded list (resonance order): 1 courier waybill / thermal label; 2 Godrej steel locker bank; 3 India Post registered mail; 4 security printing (cheques, stamp paper, passport pages: guilloche, microprint, counterfoils); 5 Mumbai suburban indicator boards; 6 college ID card; 7 hostel room plates. Roll ran degraded (no challengers): build 4.

## Direction contract

THESIS: A parcel is released only to whoever holds the code, so the code is treated like value: every parcel is a security-printed counterfoil. Refuses the grey-dashboard-with-blue-accent default the app shipped before.

OWN-WORLD: Ground is cheque-ink green-black, surfaces step up in the same green, text is security-paper white, one foil-gold accent for primary actions and selection. State colours only for state: blue awaiting, green collected/open, amber stale, red expired/locked-out. Public Sans for all UI; Spline Sans Mono only for tracking codes, OTPs, locker IDs, IPs. Square-ish 6px radii, hairline rules, no shadows except dialogs.

STORY: Courier picks student and compartment, photographs, confirms and gets a slip. Student sees each parcel as a slip with time left and opens a code. Kiosk takes the code and opens the door. Admin reads waiting/stale counts, occupancy per campus, the audit trail, and runs the sweep.

FIRST VIEWPORT: Chooser: left, one specific sentence and the four portals as large rows; right, a live-looking sample counterfoil slip (labelled sample). Kiosk: code pad dominant left, locker bank right. Student: first pending slip with the countdown at the largest numeral on screen.

FORM: Security-print counterfoil (grounded #4 of 7). seed:eaf5a482ef93d350. Signature move: guilloche line band behind codes and a perforated stub on parcel slips. One authored motion: the release slip reveals top-down on success.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
