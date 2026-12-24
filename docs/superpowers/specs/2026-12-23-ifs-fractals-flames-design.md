# IFS Fractals: flames, relief, ink and a dive

## Goal
Full-window fractal flames from hundreds of millions of points, with tools to find, shape,
breed, zoom and save them. The collection of presets, the crossfade of two systems and the
small CPU picture ("Plain", key V) stay.

## How a picture is made
- **Points.** 1024x512 particles live in float textures and play the chaos game in a
  fragment shader. Every variation exists in JavaScript and in GLSL.
- **Plot.** Each particle is splatted additively: colour x weight, and weight.
- **Develop.** Automatic exposure from the log-mean, smoothing that is wide where hits are
  few, then log density to brightness with the hue kept, then a bloom pyramid.
- **Looks.** Flame (optional dark water), Relief (density as height: gold, silver, lacquer,
  jade, obsidian), Ink on paper, Plain.

## Two plates
A picture in motion uses about 1.5 million pixels and ten stored rounds of points with fixed
random numbers, so the same view always gives the same picture and nothing shimmers. At rest a
full-resolution plate collects points up to the chosen number per pixel and the page then
stops drawing. Only the water keeps moving.

## Deep zoom
With affine maps the window is covered by "words", products of maps. `deepPieces` splits
pieces in double precision until each is about as large as the window and drops those outside.
The GPU draws a word by chance (alias table) and applies it to a point of the whole attractor.
Heavily overlapping systems would need too many words, so a fair random draw keeps at most
2000. Colours fade out for maps much larger than the window; otherwise everything in it would
have one colour. Limit: 1e11 times. Curved flames have no such trick and stop at 500 times.

## Three dimensions
The systems are flat. Each transform gets a height and a lean from a seed. That is a free
choice, and the page says so.

## Controls
System (presets, variants, turn, swell, lens, symmetry, draggable triangles), Depth, Light,
Save. Controls that do nothing in a look are hidden. Motions, the turntable included, start
switched off. Breed shows eight mutations around a parent. The address after `#s=` holds a
whole picture; the last one is also kept in localStorage.

## Mix two
The crossfade of two systems and of two bends stands in the Gallery, under the buttons that find
something, and again in System with the shuffle seed. A finished picture has transforms, a lens and
symmetries of its own that would hide a mix, so the first choice starts a clean picture and keeps
only colours and look. The system or bend just chosen always shows: a mix that stood at the other
end goes to the middle. Most pairs crumble into dust half way. Six that keep their body are there as
small pictures.

## Without WebGL2 or float targets
Plain only, opening on the dragon, with the other tabs and buttons hidden.

## Tests
`node ifs-fractals/test.mjs`: maps, variations, mixing, deep zoom against the plain game,
settings and links. The GLSL variations were compared with the JavaScript ones in both browsers.
