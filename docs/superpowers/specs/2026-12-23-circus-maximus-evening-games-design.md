# Circus Maximus: the evening games

**Aim.** Rome at a scale that makes you gasp: low sun, long shadows, dust, a full
house, horses with weight. The races, roles, race days and then/now stay.

**Two looks.** "Grand" (default) and "Plain", `V` switches. Each has its own scene;
engine, sound, panel and race logic are shared. No half-float drawing: plain only.

**Light.** The sun stands where hour and date put it for 41.9° N, with the circus
turned to its real bearing (about 128°). In July it sets behind the starting gates,
which gives the opening view from the curved end. Colours are a hand-made table by
sun height. Two shadow maps: the whole circus, redrawn when the sun moves, and one
round the eye, every frame. Dust is lit along the line of sight, so shadows cut it.

**Figures.** Horses and people are sculpted from rounded rods into one skin at
start-up, with baked movement clips; poses for all figures of a kind go to the
graphics card as one float texture. The far crowd is photographed at start-up from
the same figures (8 sides, 8 poses, 4 kinds) and lit again in the shader, so near and
far agree. People close to the eye are real figures.

**Wide views.** The seat and the emperor's box are cylindrical, as in a panoramic
photograph: up to four pictures joined, upright lines stay upright.

**Races.** Options for the engine: teams 4/8/12, laps 1 to 7, pace, danger. The
defaults give the same races, step for step, as without options (tested). A stopped
driver is led off; ties go to who is further over the line.

**1998.** Its own scene in the same light: hollow, streets, brick arches with broken
tops, tower, pines, cars, a tour group, an off-duty legionary.

**Dark comedy, dry.** Wrecks: one wheel rolls on alone, the driver slides, gets up,
has words and walks off, the horses carry on. A curse tablet that names the leader
and that the program never reads. A bored emperor. Presets with opinions.

**Guessed.** Awnings here and torchlight games, colours of buildings, landmark
positions to a few tens of metres, all houses, the 1998 details, horse gaits by eye.
Ancient authors are cited from general knowledge, and the page says so.

**Speed.** The picture gets fewer pixels when frames take over 19 ms, more when there
is time. Checked in Chrome and Firefox at 1440 x 900, two pixels per point.
