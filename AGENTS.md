# Vibe Coding Lab: instructions for coding agents

A public collection of browser experiments, one folder each, published at
https://neoneye.github.io/vibe-coding-lab/ from the `main` branch. "The owner" is the
person who runs it. [README.md](README.md) lists the experiments and says how the site
is built.

Some experiments have a README of their own. Read it before changing one.

## An experiment

- Each experiment (simulator, game, tool, visualization, demo) is a single
  self-contained HTML page, `<folder>/index.html`. WebGL, WebGPU and three.js are
  allowed. It should open straight from disk, without a build step. A few embed
  WebAssembly made by their own `build.sh`.
- When an experiment simulates a real phenomenon, default to a faithful, educational
  simulation. Do not add game-like mechanics (scores, play-as modes) unless asked.
- Say on the page what is measured or sourced and what is simplified or guessed.
- Write for a first-time visitor. When porting an old prototype, don't mention where it
  came from, its file names or how it differed: not on the page, nor in the README, the
  comments or the design note.
- When asked to port a prototype or build an idea, make reasonable decisions, state them
  in a line or two, and build.
- 3D subjects don't turn by themselves. A turntable is something to switch on.
- Design notes go in `docs/superpowers/specs/` and plans in `docs/superpowers/plans/`,
  with the date first in the file name.

### Adding or renaming one

1. Name the folder in plain words, without a `2d-` or `3d-` prefix.
2. Give the page a `<meta name="description">` of at most ~160 characters, and the folder
   a `screenshot1.jpg`.
3. Give the folder one or more tags in `gallery-tags.yaml`, which also lists the projects
   pinned on the start page. If the title made from the folder name is wrong, set it in
   `gallery.yaml`.
4. Run `python3 build_gallery.py`, and act on its warnings. It writes the gallery in
   `index.html`, `sitemap.xml`, and in every page the canonical link, the link-preview
   tags and a script that turns a `foo/index.html` address into `foo/`.
5. Add it to the README.

When renaming a folder, leave no page at the old address. Add the old name to the
`RENAMED` map in `404.html`, which suggests the new one.

## Testing

- Logic that doesn't need the browser goes in a `<script id="shared-code">` block with its
  own tests. `node <folder>/test.mjs` takes that block out of the page and runs them.
- Run the tests of the experiment you changed. A few suites are long: `dag-audio` renders
  whole songs and takes about half an hour, so run it in the background and only when
  its sound engine or songs changed.

### In the browser

- Before committing, verify in the browser. Check for overlapping text, labels or
  legends, and missing margins. Check both Chromium and Firefox layout where possible.
- The owner uses Firefox. For a page that does something, try the behavior there too, not
  only the layout.
- Exported images (Save image/PNG) must render from a clean canvas without UI-panel
  offsets. Check that the subject is centred.
- For phones, compare `document.documentElement.scrollWidth` with `clientWidth`, not with
  `innerWidth`, which grows with the overflow.
- An animation stands still in a background tab and mostly in headless screenshots. Bring
  the tab to the front, or drive the page's own functions step by step.
- Take WebGL screenshots with the real graphics card (plain `--headless=new`). Software
  WebGL draws false shadows.
- **Don't play sound through the owner's speakers.** Turn a page's audio off right after
  opening it, and measure sound in a test instead.
- Keep temporary pages, browser profiles and scripts outside the repository.

## Traps seen before

- **Sharp canvas:** size the canvas in device pixels (CSS size × `devicePixelRatio`), or it
  is blurry on a high-density screen. `fitCanvasMetrics` in `game-boulder-dash` does it.
- **Games with a fixed tick:** queue key presses. Asking once per tick what is held down
  loses short taps. `game-boulder-dash` has the pattern.
- **Black areas in a shader:** usually NaN and not the lighting. Write `x * x`, not
  `pow(x, 2.)`, when x can be negative, and clamp the argument of `exp`.
- **Sound on an iPhone:** set `navigator.audioSession.type = 'playback'` before creating an
  `AudioContext`, where it exists. Set it to `'auto'` before asking for the microphone.
- **AudioWorklet:** it doesn't load in a page opened from disk. Fall back to a
  `ScriptProcessorNode` that calls the same render function, and test both.
- **Samples in Firefox:** playing an `AudioBuffer` empties the arrays taken from it with
  `getChannelData`. Keep the page's own copy.
- **Evolution and optimizers:** a strange winner is often using a fault in the model. Look
  into it before believing it.
- **Site build:** a page that starts with `---` goes through Jekyll, and must then not
  contain `{{` or `{%`. If the site looks old, check the state of the Pages build first.

## Commits

Verified work is committed to `main` and pushed without asking. A push publishes the site.

- Stage the files you changed by name. Other work may be going on in the same checkout.
- This repository is public. Before pushing, read what is about to be published, both
  diffs and messages (`git log -p origin/main..HEAD`), and look for private data and keys.
