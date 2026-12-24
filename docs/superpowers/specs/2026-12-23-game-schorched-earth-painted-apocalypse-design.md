# Scorched Earth: a painted apocalypse

A turn-based artillery game whose battlefield looks like a painting of the end of the
world, with explosions that are fun to watch and rules that can be bent.

## Rules

- `js/env.js` has the rules as data: name, range, default, how a value reads. The setup,
  the link, "Surprise me" and the checks all come from the same tables.
- Gravity, air, wind, edges and blast size sit in `SE.env`, which the ballistics, the AI's
  trials and the hazards read. A trial and the real shot give the same result.
- Liquid is one level for the whole map. It harms the tank that starts its turn in it.
- Loose ground slides after a shot until no slope is steeper than the angle it can hold.
- Seventeen ready-made wars. Seven unreasonable weapons, 32 in all. Tempers change which target and shot the AI likes.

## Picture

- One WebGL2 context below the 2D canvas, in linear light with half floats. The 2D canvas
  carries only names, numbers, the aim and speech bubbles, so text stays sharp.
- The ground (strata, stones, veins, buried things) is baked once per round as colour,
  normal, gloss and glow. The height map cuts it, so craters show what lies inside.
- The mountains are a ray-marched height field, also baked once. Clouds march at low
  resolution and accumulate.
- Up to 14 lights: explosions, shots, fires, bolts. They light ground, tanks, grass and haze.
- Explosions are small ray-marched volumes at half size: lumps of soot with fire in the
  gaps, jets of earth, and for the big ones a rolling cap, a stem and a skirt of dust.
- Tanks and machines are meshes, drawn into a sheet of tiles and lit there.
- Fire is the combustion simulation of `js/firegl.js`, run in the same context.
- Four more passes of light in the same shaders: fog that lies in hollows and is lit by what
  burns, a day that blends dawn, noon, dusk and night (the mountains are lit again a strip a frame and fade
  over), fire in five colours, and a last step that turns the picture into a film.
- Grass burns column by column, with the wind, until its budget is spent. The scorch is the
  picture's own; the game's is never written.
- Eyes sit on the turret and follow the nearest shell. They narrow when aiming, widen as a
  shell comes close, droop with damage and close in the ice.
- Wrecks and gravestones of earlier rounds stand where the tanks fell; crows sit on them.
- The picture never changes the game; it uses `Math.random` only for sparks and smoke.

## Camera and words

- Before a shot leaves, a trial tells which tanks it will kill. When the shell comes near
  one, time slows and the camera goes in. Never, kills or every hit.
- A replay runs a copy of the round from before the shot with the same random numbers through
  the same code. The real round waits and is put back untouched.
- Behind the title four AIs fight a real battle, silent and without a word.
- A dying commander says something that fits the cause; the round table quotes it.

## Decisions

- `V` belongs to moving, so `P` switches painted and plain, and `L` opens the look.
- The look has 30 controls, so it comes in four pages. A war brings back the scene settings
  it does not name; camera and tank settings stay as chosen.
- New places are only drawn by lot when no seed is set, so a seeded link keeps its scenery.
- No turning camera, no flashing with reduced motion.
- Sharpness starts at two pixels per game pixel and follows the frame time.
- Nothing is offered that does nothing: controls the plain picture lacks are greyed out.
