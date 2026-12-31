# Datum engineering toolbox

An offline-capable web app (PWA) of engineering calculators and standards
references for mechanical, electrical, civil and building work. Plain HTML,
CSS and JavaScript: no framework, no build step, no server code.

## What is in it

- Search across every tool, category browsing and recents
- Favourites that keep the values in the fields, each with its own name
- Live diagrams drawn from the inputs, in light and dark themes
- Values in a diagram are editable in place: tap a boxed value, drag a load,
  or tap a bar in a chart to choose it
- Inputs accept SI suffixes such as `4k7`, `100n` and `2u2`
- Works with no connection once installed

Tools so far cover circuit simulation, Kirchhoff network solving, filter,
amplifier and DC-DC converter design, power stage losses, solar sizing, beam
deflection, a 2D truss simulator, section properties, bolt torque, ISO 286
fits, ISO metric threads,
open channel flow, concrete volume, stairs, rafters, stud walls, pipe fall,
cable voltage drop and unit conversion. The home page lists what is planned.

## Run it

    python3 -m http.server 8080

Then open http://localhost:8080. Offline caching works on localhost and on
any HTTPS address.

## Put it online

The app is the repository root, so GitHub Pages can serve it as it is:
Settings, Pages, Deploy from a branch, pick the branch and `/ (root)`.
Any other static host works the same way.

To install: on iPhone or iPad use Safari, Share, Add to Home Screen. On
Android or desktop Chrome or Edge use the install button in the address bar,
or Preferences inside Datum.

## Layout

    index.html              page shell and design tokens
    app.css                 styles
    js/core.js              storage, number formatting, units, calculator page builder
    js/draw.js              plots, dimension lines and schematic symbols (SVG)
    js/app.js               routing, home page, search, favourites, offline
    js/elec-*.js, sim.js    electrical tools and the circuit simulator
    js/mech.js              mechanical tools and the metric thread table
    js/truss.js             2D truss simulator
    js/civil.js             civil tools
    js/building.js          carpentry, plumbing and electrical installation
    js/convert.js           unit converter
    js/reference.js         ISO 286 fits and ISO metric threads
    js/threads.js           ISO metric threads: profile, classes and limits of size (ISO 965-1 tables)
    sw.js                   service worker (generated)
    tools/make-sw.mjs       regenerates sw.js

## Adding or changing a tool

Most tools are a call to `tool({...})` with a list of inputs and a `compute`
function that returns results and an SVG drawing. Copy a small one, such as
the pipe fall tool in `js/building.js`, as a starting point.

Drawings are laid out for the width of the pane they sit in (`DW()` in
`js/core.js`) and shown at true size, so text and line weights match on
every page and screen. Put each numeric input on the drawing with
`SK.ed`, a dimension line or `SK.lead`; inputs with no natural place go
in a row of boxed values with `SK.chips`.

After changing any app file, regenerate the service worker. With a
connection the app always loads the newest files, so a release shows on the
next load; without one it uses its saved copy:

    node tools/make-sw.mjs .

Undo and redo work on every tool: Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z, or the
two buttons in the page header. Anything a tool saves under its `in.<id>`
key is tracked automatically (`HIST` in `js/core.js`).

## Planned

The home page lists every tool still to come. Two larger pieces are planned
behind the scenes: a shared circuit simulation framework that the filter,
amplifier and converter pages will sit on, and a shared 2D structure simulator
for the beam, truss and frame pages.

## Notes

Datum is an aid, not a substitute for the standards it quotes or for checking
by a qualified person. Table values are commonly published figures. Confirm
anything critical against the current edition of the standard, and follow the
codes that apply where the work is done.

Fonts are IBM Plex Sans, IBM Plex Mono and Barlow Condensed, under the SIL
Open Font License. The licence texts are in `fonts/`.
