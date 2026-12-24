# Colorblind: five panes

**Goal.** Show what five kinds of eyes make of the same scene, before asking for a camera. Then explain why,
and be of use to people who are colour blind and to people who design for them.

**First look.** A fruit market at dusk behind five slanted panes that drift slowly. Colour is the subject, so
the picture has to be rich in it: red and green next to each other, ripe next to unripe.

**One model.** All rooms use the same reference: Brettel, Viénot and Mollon (1997) for the three dichromacies,
rod vision for achromatopsia. The shaders are generated from its constants and checked against it on the
graphics card. No slider for the mild forms, because fading to the original is not a model of them. The page
says so.

**Pictures.** Meshes in raw WebGL 2, averaged over 80 passes with a random sun point, sky direction, lens point
and haze depth. A half-size sketch of 14 passes comes first. The finished picture is a flat texture; panes,
lens, wipe and helpers are one pass over it, so moving them is cheap and an idle page draws nothing. Five
large scenes and five close-ups. Rash, map, shirts, graph and spreadsheet are drawn on a 2D canvas.

**Rooms.** Pictures, daily life, telling colours apart, why, palette, try, about. Each has an address.
`#/<vision type>` opens the camera with that type.

**Colours that fall together.** The direction both Brettel matrices send to zero gives a straight line in
linear light. It feeds the dot plates, the alternative names, the folding solid and the hard mode of "odd
one out". One construction, tested once.

**Palette.** OKLab distance after simulation, with limits 0.045 and 0.09 chosen by eye. The suggestion is a
seeded random search that weighs the closest pairs against the distance from the original colours.

**Interface colours.** Blue, yellow and light on dark, so the page itself survives all five eyes. States are
shown by lightness, not by hue.

**Privacy.** The camera starts only when asked for, stops on leaving, and is only filtered, never altered.

**Plain look.** `V` or `?look=plain`: the list of vision types with camera, photo or test card. Used by itself
when WebGL 2 or float textures are missing.

**Left out.** Medical claims, scores that are kept, any upload.
