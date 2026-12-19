# Design direction

## Identity
Brand: LiwaFlow. Tagline: Protect every drop. Empower every farm.
A premium environmental technology brand rooted in Al Dhafra, visually related to Liwa Roots but distinguished by water-oriented colours and technical visualizations. The public site is editorial and cinematic; the future working interfaces are calm and practical.

| Token | Value | Role |
|---|---|---|
| Deep teal | #102F30 | Brand dark, text and immersive backgrounds |
| Forest teal | #103B3D | Primary dark surfaces |
| Water blue | #167D8D | Interactive accents, technical visuals |
| Aqua | #65D9C4 | Highlights on dark backgrounds |
| Agricultural green | #60734C | Landscape and ecological accents |
| Desert sand | #E8D5B5 | Warm regional accents |
| Warm off-white | #F6F8F5 | Main light background |

Accent set added 19 December 2026 (CSS tokens in `app/globals.css`), used by meaning on the site and in the portal, always with an icon or text as well:

| Token | Strong / soft | Meaning |
|---|---|---|
| `--water` | #2F9FD8 / #D9EFFA | Water, flow, devices, selected states |
| `--leaf` | #4CAF6A / #E3F4E6 | Healthy, verified repairs, savings |
| `--sun` | #F5C242 / #FDF3D4 | Check suggested, open issues and repairs |
| `--coral` | #EE6B4D / #FDE6E0 | Alerts and possible problems |

Pictures of farms and equipment are 3D: live three.js scenes where interaction matters (hero, equipment viewer, portal twin), otherwise still frames rendered from the same models (`public/images/3d/`, see `docs/SOURCES.md`).

Choose accessible text/background pairings; palette values are not automatic contrast guarantees.

Typeface (19 December 2026): **Archivo** variable (weight and width axes), self-hosted through `@fontsource-variable/archivo`, on the public site, portal and field app; monospace stays for codes. h1 and h2 everywhere, and the short h3 titles of the public page and the portal, are set in capitals with CSS `text-transform: uppercase` (screen readers read normal case), weight 800, width about 112% (`font-stretch`), letter-spacing about 0.012em and line-height about 1.05. Sizes are reduced on phones so no headline overflows at 320 px or runs past four lines. Body text, buttons, labels and numbers keep normal case, weight 400–500 and at least 16 px for running text. Use original SVG brand mark, favicon, coherent Lucide icons. Keep logo scalable and usable in monochrome.

## Art direction
- Cinematic aerial plantation photographs with strong green/sand contrast; close-up water and infrastructure; documentary-style field workers.
- Use different images for distinct stories. No repeated generic palm photo or empty placeholders. Do not imply a location is verified if it is not.
- Signature technical illustration: a detailed isometric or orthographic farm with water source, tank, pump, main pipes, branches, zones, sensors, gateway and worker. Use consistent line weights and meaningful labels. Show separate water and data paths. Hotspots must be keyboard-operable; include equivalent accessible text.
- Original desktop and mobile product previews, based on the product's own visual system, not screenshots from competitors presented as LiwaFlow.
- Actual product photos or accurate illustrations for candidate equipment, where usage rights permit. Document sources and licences in SOURCES.md.
- If photos cannot be sourced legally, create original SVG illustrations and clearly mark any remaining asset gaps. Never fabricate rights or use hotlinked random image URLs.

## Layout and interaction
Use an editorial rhythm: immersive hero, light story sections, dark explanatory bands, wide technical visualizations, split photo/text layouts, then a clear CTA. Do not turn every section into the same card grid. Keep generous spacing, restrained borders and moderate radii. Use cards only where grouping helps comprehension. Avoid neon glow, excessive gradients, stock AI graphics and decorative animation.

Desktop content should have a consistent max width and grid. Ensure tablet and mobile reflow, legible text, non-clipped maps and no horizontal overflow. Use a compact accessible mobile menu. Use real links/buttons, visible focus, clear active states and alt text for meaningful imagery. Use icons/text in addition to colour for issue status. Respect reduced-motion settings. Do not make hover the only way to access information.

The main navigation is Home, Solutions, Technology, Impact, Ecosystem, plus Explore Platform. Anchors should resolve to meaningful sections. Phase 1 CTAs must point to functioning previews or walkthroughs, never dead routes.

## Future working interfaces
Farmer Portal: map-first; clear zone selection, issue badges, readings, source and timestamps, accessible map layers, simple navigation. Field Assistant: mobile-first; large touch targets, minimal typing, readable in bright light, quick report and verification. These remain conceptual previews in Phase 1.

## Review
Inspect the rendered desktop and mobile site if browser tooling is available. Assess visual rhythm, asset quality, brand coherence, contrast, interaction clarity and factual labels. Report unresolved design or asset limitations rather than claiming they have been fixed.

## Phase 1.1 content and previews

Use dated editorial figures for regional targets, comparison rows for the competitive landscape, and a dark technical workspace for simulated time series. Highlight expected baselines with a dashed line and make missing observations visible as gaps. Label Farm Twin quality and repair states with text, give each zone an accessible timeline and keep asset records and charts usable at phone widths. The soil and regional diagrams are conceptual illustrations.

## Phase 1.3 public homepage
Lead with the problem, evidence and solution, then show the capability comparison and one leak from detection to measured impact. Group the Farm Twin, Intelligence Lab, Field Assistant and farm history together. The reading navigation follows chapters. Keep equipment, methods, passports and regional governance accessible through disclosure controls. Center the Intelligence Lab within a 960px column and keep units, baseline values and simulated status visible.

## Guided tour (19 December 2026)
One reusable tour (`components/tour.tsx`, steps and storage logic in `lib/tour.ts`, tests in `tests/tour.test.mjs`).
- Home page: on the first visit, about a second after the hero has drawn, a small welcome ("New to LiwaFlow?", "Take the tour" / "Skip tour") opens at the bottom right, or as a bottom sheet on phones so the headline stays visible. Seven steps scroll to the film band, equipment, farm map, field app, savings calculator and Liwa Roots band, dim the rest of the page around a moving outline and explain each part in a card with a small animated frame (3D stills, the film poster or Lucide icons), progress, Back, Next and Skip. The last step offers the farm manager and field worker demos.
- "Take a tour" restarts it from the site navigation (desktop and phone menu) and from `/app/` (link to `/?tour=1`).
- Portal: the first time a demo session opens `/app/portal/`, the same welcome offers a quick tour of the dashboard: farm switcher, Overview cards, Digital Farm Twin, Alerts, Workers, Control and Simulation ("Try a pipe leak in Zone A"; skipped automatically when a farm has no simulation). On phones it highlights the top tabs. "Tour" in the top bar restarts it.
- The choice is remembered per browser in localStorage: `liwaflow.tour.home.v1` and `liwaflow.tour.portal.v1` (`done` or `skipped`). Delete the key to see the welcome again; bump the version in `tourStorageKey` to show it to everyone.
- Keyboard: focus moves into the card, Tab stays inside, Esc skips, Left and Right go back and next. A step whose part of the page is missing is skipped. With reduced motion, scrolling is instant and nothing animates.
