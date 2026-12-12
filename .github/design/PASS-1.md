# Pass 1 — Biophilic precision material
Reference: KNOWDYN/AdjointThinking book-deploy, site.css blob 0873723f796b2925c54a5d1b0ab98f22a0948d8f; studio.css (canonical workspace). Target baseline 220984a9c78ab0b11ad0df37c5bdc0dfe7e6dd1d.
No content, navigation destination, graph, script or public page changes in this pass.

| Adjoint Thinking primitive | Target specification |
|---|---|
| paper / ivory / ink | atmospheric white and sky glass, canopy and carbon ink; paired light/dark roles |
| marine / deep ocean / ocean-surface | canopy and carbon mineral material, bounded gradients |
| copper / copper-surface | restrained water-derived action surface; vehicle signal reserved for warnings |
| cyan / cyan-wash / cyan-border | canal-water active state with explicit boundary and text |
| satin / control-surface / material-shadow | ceramic or moss-alloy satin, top-edge highlight, two-level shadows, inset inputs |
| radius 12 / panel-radius 17 / pill | 12px controls, 17px panels, full-radius action pills |
| shell-max 1240 / shell-edge / layout-gap | shared fluid widths; retain content order and graph coordinates |
| measure 76ch / editorial serif / functional sans | 72ch reading, retain target STIX/Inter/Plex/Naskh and scientific math |
| 44px control / focus / reduced motion | 44px primary controls, visible focus, no decorative motion |
| Studio forms / output / checked state | same visual family for catalogue, calculators, search and explorer |
| drawer / header / footer / toc | existing navigation destinations and order, shared material chrome, no new content |

Image source: user-supplied 335×597 scene. Previous whole-image RGB clustering supplied dominant families; regional median of saturated aqua in right canal RGB(129,189,177), left canal RGB(78,119,124), sky median RGB(221,230,237), car shadow RGB(26,28,28). These are measured pixel aggregates, not invented neon hues. Role colours are deliberately adjusted for contrast; no new illustrations. Light remains system default; dark remains selectable.
Representative component fixture: .github/design/material-prototype.html. No public route uses it. Contrast check on solid endpoints (not a browser audit):

| Pair | Ratio | Minimum |
|---|---:|---:|
| light text | 13.34:1 | 4.5:1 |
| light muted | 6.17:1 | 4.5:1 |
| light link | 6.54:1 | 4.5:1 |
| light primary worst stop | 6.08:1 | 4.5:1 |
| dark text | 12.66:1 | 4.5:1 |
| dark muted | 5.92:1 | 4.5:1 |
| dark link | 8.77:1 | 4.5:1 |
| dark primary worst stop | 8.43:1 | 4.5:1 |
| light input edge | 3.65:1 | 3:1 |
| dark input edge | 4.8:1 | 3:1 |
| fixed muted | 9.6:1 | 4.5:1 |
| light signal | 5.72:1 | 4.5:1 |
| dark signal | 5.72:1 | 4.5:1 |
Browser qualification remains required, including gradient endpoints, focus, mobile, RTL, print, forced colours and actual scientific widgets.
