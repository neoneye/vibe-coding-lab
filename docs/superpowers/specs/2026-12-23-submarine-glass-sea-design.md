# Submarine: a sea behind glass

The page teaches how a submarine dives. The picture should show the machine at work and the
sea it works in, without touching the physics or the tasks.

## Decisions

- **One scene, two maps.** The side view is a perspective camera looking through a glass plane
  just off the starboard side; everything nearer than the glass is left out, so sea, seabed and
  ground are cut like a slab. The 3D map uses the same materials with the glass moved away.
- **The boat is opened, not transparent.** The starboard plating is discarded in the opening
  (`Opened` slides it shut). Tanks are boxes whose level, tilt, vents and pipes read the model.
  Air is shown as dots: their number follows the mass, the space they fill the volume.
- **Water in every material.** Each colour is lost over the way through the water and down from
  the surface; the light scattered into a ray has a closed form. Shafts, lamp beam and sonar
  shells are marched in a smaller pass and stop at the distance kept in the alpha channel.
- **Air and water have their own exposure**, as an eye moving between them would have.
- **Sonar as light.** A shell grows from the bow at a slowed speed and leaves contour lines.
- **Ice is physical.** It is a third value of the world's `ceiling`, so contacts are logged as
  ice. Thickness 0, the default, leaves the model as it is. Leads are kept at the start, at the
  last task and at the pickup buoy.
- **Animals, wrecks and signs are scenery** and the page says so.
- **Labels are SVG elements** that are moved, not a canvas painted over the window every frame.
- **Plain drawing** (Q) stays: it is quicker to read, and works without a network or WebGL 2.
- The resolution drops when frames are slow and is never raised during a drag. A paused page
  stops drawing.

## Guessed

Water colours and how fast they fade, daylight over the hours, rooms and crew, shapes of the
whales and wrecks, the ice field (level ice, ridges and leads from noise).

## Left out

Ice that breaks, sound, echoes that return, animals that react.
