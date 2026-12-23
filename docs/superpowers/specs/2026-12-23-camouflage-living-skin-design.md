# Camouflage: living skin

`camouflage/index.html` draws colour-changing animals as lit bodies on lit ground. `V`
switches to a plain view from above. Both views use the same measurement and decision rules.

## Decisions

- **Animals.** Cuttlefish, octopus, flounder, chameleon, leaf-tailed gecko and blue-ringed
  octopus. Each is a signed distance function meshed in the page. The bodies are built in a
  worker, or when picked if there is no worker. The test checks that each skin is closed.
- **Skin.** The far view averages the pigment cells. Close up, the cells are drawn one by one:
  three layers of chromatophores with muscles, mirror plates and white cells; star-shaped
  pigment cells for the fish and gecko; a crystal lattice for the chameleon.
- **Ground.** Nineteen: sea floor, land, laboratory checkerboards and absurd ones, plus camera and upload. The animal
  measures a flat, evenly lit copy, so light, water and camera never change its decision.
  Pattern size and contrast do. The measured picture is halved step by step, because browsers
  shrink pictures differently and gravel then gave different patterns.
- **Second thoughts.** `Searcher` aims at a wrong guess, rests and corrects itself, after Woo
  et al. 2023. With misjudgement 0 the goal is the rule's own answer.
- **Displays.** Startle, passing cloud and blue rings are separate from the camouflage rule.
- **Perfect copy** leaves the animal out of the lit view: a perfect copy cannot be seen.

## Sourced and guessed

Sourced: what the cell layers do, the pattern rule's three classes, overshoot and correction,
which predators get the startle, about sixty rings uncovered in about a third of a second.
Set by eye: body shapes, motion, cell sizes, rule thresholds, how long the startle lasts, how
often the rings flash, and the patches of light under trees.

## Checking

- `node camouflage/test.mjs` covers the rules, the search, the displays and the meshes.
- `window.__camo` drives the page: `hold()`, `at(t)`, `step(n, dt)`, `settle()`. Compare two
  settings only after `at(t)`: the water moves, so two moments differ by themselves by about
  half the pixels. Two shots of the same setting must differ by 0.
- The lit view lowers its own resolution when frames are late. Without float render targets the
  plain view is shown. Without WebGL 2 there is a message, since both views need it.
