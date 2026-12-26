# Tawassol — interface prototype

A responsive student-complaints website based on `PROJECT_BRIEF.md` and the supplied technical specification. The public layout uses a horizontal masthead, a landing page, mobile navigation and a site footer. Tawassol is a proposed visual identity for review; it is not an official organization logo.

## Run

```sh
npm install
npm run dev -- --host 127.0.0.1
```

```sh
npm run build
npm run preview
```

The frontend uses **React 19, TypeScript and Vite**, matching the technical specification PDF. The specification's Django REST Framework, PostgreSQL, S3 and FCM services are future integration points. This deliverable is a frontend demonstration using fictional data. It is not connected to those services and must not collect real complaints or be deployed as a secure case-management system.

## Review

- Arabic uses right-to-left layout. French and Amazigh use left-to-right layout.
- Amazigh Tifinagh copy is provisional and needs a native speaker's review before publication.
- The language and palette controls are available in the interface.
- The supplied `4 - النموذج التفاعلي.html` informs the complaint form's questions and three-step sequence. The website keeps its own layout and visual style. The original concept-paper Markdown is not present; the supplied brief provides the broader requirements.
- The rights guide is illustrative procedural content, not verified legal advice.
- The staff desk is a visual demonstration, not authenticated access or server-enforced authorization.

Direct preview routes use `?view=home|file|track|guide|desk&lang=ar|fr|zgh`. Add `&demo=1` to display the fictional case timeline. Sample case: `T7K4-M9XQ`, code `274913`.

## Change the colors

Edit the variables at the top of `src/styles.css`: `--primary`, `--deep`, `--accent`, `--bg`, `--paper`, `--soft`, `--ink`, `--muted`, `--line`, and `--hero`. The default palette now follows the supplied reference: jade `#01A46A`, teal `#0E474E`, dark `#203430`, mint `#D3F2E7`, and off-white `#F7F7F7`. It retains the internal `forest` selector key. Semantic tokens such as `--on-accent`, `--hero-accent`, `--badge-bg`, `--badge-ink`, and `--focus` control contrast and status details. The `data-palette="indigo"` and `data-palette="clay"` blocks preserve the alternative palettes. Shared components use these values automatically.

## PDF and previews

The interface booklet is in `output/pdf/tawassol-interface-prototype.pdf`. Desktop and mobile screenshots are in `output/previews/`.

To regenerate while Vite is running:

```sh
node scripts/export-prototype.cjs
node scripts/check-prototype.cjs
python3 scripts/create-cover.py
python3 scripts/assemble-pdf.py
```

The export needs Playwright, Chromium and Python `pypdf` and `reportlab`. The script detects this workspace's bundled Playwright; set `CHROMIUM_PATH` and `PROTOTYPE_URL` for other environments. PDF pages retain browser-rendered text and shapes.

## Font

The bundled Noto Sans Tifinagh font uses the SIL Open Font License; see `public/fonts/OFL.txt`.

## Next review

Approve the interface direction and have native speakers review the copy before beginning the brief's backend delivery phases. Hosting, retention, recovery, legal review and staff permissions remain open project decisions.
