# SHIPFLOW Design Direction

## Design Read

Reading this as: parcel administration and internal label workspace for online sellers and small warehouse operators, in a utilitarian logistics-ledger visual language, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

Dial: ENERGY 1 / RHYTHM 2 / MOTION 1

## Product Boundary in the Interface

SHIPFLOW creates internal shipment records, internal tracking numbers (`SF-YYYYMMDD-XXXXX`), and independent printable labels. Every operational surface reinforces that SHIPFLOW does not issue official Shopee, Tokopedia, JNE, or J&T waybills.

## Written Design Decisions

### Color Palette (2 core colors + 1 accent + neutrals)

- **Light workspace canvas (`#F8F7F4`) and elevated cards (`#FFFFFF`)**: Warm manifest-paper neutrality reduces glare during long packing shifts while keeping data tables and label previews crisp.
- **Core 1, Deep Slate-Charcoal (`#171B21`)**: Anchors primary typography (`17.1:1` on `#FFFFFF`, `15.9:1` on `#F8F7F4`) and the persistent left navigation rail (`#F3F4F6` text at `15.6:1`, `#A5AEBC` secondary text at `6.7:1`, `#8D97A7` group labels at `5.1:1`).
- **Core 2, Operational Slate-Teal (`#1E4D5C`)**: Marks structural logistics metadata, secondary status indicators, and reference blocks (`8.9:1` on `#FFFFFF`).
- **Deliberate Accent, Parcel Stamp Rust (`#9A3E0E` in light mode, `#E06D2E` in dark mode)**: Echoes physical parcel stamps and thermal ink markers, reserved strictly for the primary action CTA (`#FFFFFF` on `#9A3E0E` = `6.84:1`; `#111317` on `#E06D2E` = `7.1:1`) and the active navigation indicator bar.
- **Interactive control borders (`#73706A` light, `#5E6877` dark)**: Meets WCAG 1.4.11 non-text contrast (`>= 3:1`) on form inputs, selects, and outline buttons.
- **Dark mode (`#0F1216` canvas, `#171C22` surface)**: Full working light/dark toggle for operators working in dim warehouse environments, verified to WCAG AA in both modes.

### Typography

- **Primary UI Sans (`Plus Jakarta Sans`)**: Chosen for open counters and clear differentiation of Indonesian regional names (provinces, cities, districts, subdistricts) and dense table rows.
- **Functional Monospace (`IBM Plex Mono`)**: Used strictly for internal tracking numbers (`SF-YYYYMMDD-XXXXX`), postal codes, dimensions, and package weights so `0`/`O` and `1`/`I` are unmistakable. Never used for decorative headings.

### Layout, Spacing, Radius, and Elevation

- **Rhythm (RHYTHM 2)**: Asymmetric 2-column workspace readiness composition paired with a full-width shipment lifecycle ledger strip, avoiding uniform stat-card grids.
- **Border Radius**: `8px` panels/cards, `6px` inputs and buttons, `4px` status tags to separate structural containers from interactive controls and inline status markers.
- **Elevation**: Flat `1px` borders on resting cards; drop shadows reserved exclusively for floating overlays (mobile navigation sheet and dialogs).
- **Identity Motif**: `SF-INTERNAL` monospace stamp badge, top dashed waybill divider rule, and explicit internal-label boundary callout.

### Icons and Motion

- **Icons**: Purpose-built 20x20 inline SVG logistics glyphs (1.75px geometric stroke, `aria-hidden="true"`) tailored to parcel operations, avoiding generic sparkle/star icons and uniform third-party icon-set defaults.
- **Motion (MOTION 1)**: 150ms hover, active, and focus transitions only; disabled under `prefers-reduced-motion: reduce`; zero perpetual pulses or floating loops.
