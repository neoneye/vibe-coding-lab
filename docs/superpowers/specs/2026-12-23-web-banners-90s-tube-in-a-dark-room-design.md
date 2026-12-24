# 90s Web Banners: a tube in a dark room

The banners are shown where they were seen: on a homepage, on a picture tube, on somebody's desk at three in the
morning. `V` switches to the plain page, which has every tool as well.

## What stays exact
- `Banner`, the templates and the GIF, PNG, sprite-sheet and WebM exports do not know about the room. A banner is drawn
  at its own pixels and only then copied to the tube.
- `?sheet=classic` and `?sheet=all` list the first 53 types and leave out the graveyard shift, so that `range=`
  addresses keep their pictures. `?sheet=late` and `?sheet=types` show the rest.

## The room
- One scene of distance fields, ray-marched in WebGL 2. Six lights are measured once per camera position (four quarters
  of the screen, lamp, window) and stored as "how much of this light arrives here", up to 72 samples a pixel. A frame is
  a weighted sum of the stored pictures, so moving banners light the desk live at the price of one full-screen pass.
- Work is cut into slices, and the next one is sent only when a fence says that the last has finished. While the camera
  moves there is one coarse sample without jitter, which keeps edges still.
- A frame is drawn only when something changed. Paused costs nothing.
- The page is a 2D canvas of 640, 800 or 1024 pixels: a three-column homepage, nothing but banners, or banners with the
  joke beside them. Clicks are traced back through the curved glass.
- The tube: mask or stripes, scan lines, focus, colour fringes, glow, afterglow, burn-in, hum, snow, dust, reflections,
  degauss. Effects smaller than a screen pixel fade out, so they do not turn into moire.

## Arriving by telephone
Each banner arrives at the size of its real GIF, at ten bits a byte, in the four passes of an interlaced GIF.

## Flashing
`FlashGate` counts swings of relative luminance (8 %) and of saturated red in two overlapping grids of about 24 x 20 and
40 x 30 pixels. When the next frame would go past the limit, that banner's own clock waits. The limit is set to 2.5
flashes a second, because a flash between two cells can add to both. Saved files are not touched. Reduced motion
starts paused.

## Sound
Off until the button is pressed: fan, rain, a synthesised modem handshake, a degauss thump. All of it can be rendered
offline, which is how its level is checked.

## Guessed or simplified
Sizes, dot pitch and materials are typical. Light bounces only as a soft fill. Telephone lines have no pauses between
requests. The brands, the browser, the monitor and Kevin are invented.
