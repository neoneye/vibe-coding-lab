# Soap bubbles: the evening stage

One page, `soap-bubbles/index.html`, with a full-window stage on top and two closer looks below it (a film on a frame, a bubble raft).

## The stage
- Five scenes: a floating bubble, joined bubbles, a freezing bubble, films on wire frames, the head on a beer.
- Eight places, each a formula in the shader, rendered once to an equirectangular half-float map with mipmaps. The bright side lies behind the camera, so the film mirrors it against a darker, blurred backdrop.
- Film colour comes from the Airy table in the shared code (thickness by angle, linear sRGB). Under a lamp other than daylight the place gives brightness only, because the table already holds the lamp's colour.
- Each bubble is two walls. The hollow back wall gives the upside-down image by itself.
- `V` switches to the plain drawing. Without WebGL 2 or half-float targets the plain drawing is used, its look is not remembered, and the stage's controls are hidden.

## Models
- **Fine flow:** thickness and spin on a cube map. The stream function is estimated from the mip chain. The thickness relaxes to the coarse grid, which keeps the drainage and the readings.
- **Joined bubbles:** each sphere as a quadratic form; the smallest one wins at each point. That gives the spherical shared walls, 120° and 109.47° without a solver.
- **Frames:** a triangle net pulled along the gradient of its area, with the caught air's volume held. Speeds of neighbouring points are evened out, or the net crumples when shaken. Steps are at most 1/200 s.
- **Rings:** the catenoid as a moving profile. It snaps past 1.3255 ring radii.
- **Frost:** crystal tips on great circles with side branches at 60°, stopped by whatever froze first. Drawn once into a cube map as time of freezing and height of crystal.
- **Beer:** the raft's soft disks, pushed up by the liquid, unrolled and wrapped round a conical glass. The head loses a fixed share per second (255 s, Leike 2002).
- **Wobble:** Lamb's method for a thin film with air on both sides, derived for this page and shown four times slower.

## Honesty
The page lists what is exact, tuned, simplified and guessed under "What is real and what is tuned". The guesses: fern shapes and speeds, damping, gust strength, the time constant for drinks other than wheat beer.

## Tests
`node soap-bubbles/test.mjs` covers the optics, drainage, rupture and raft, and also: angles and curvature of clusters, wobble frequency, catenoid limits and snapping, area and volume of frame films, frost coverage and repeatability, froth and the decay fit. `?selftest` presses every control in the browser.
