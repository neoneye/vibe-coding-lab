# The Danish optical telegraph

A standalone page about Denmark's optical telegraph, 1801–1862. It shows the
country as a relief with the stations on their hills, and you can send a message
along the line and watch it relay from mast to mast.

## Using the page

1. **Pick a year.** The network on the map changes to match: the lines of
   1801, the war line from Helsingør to Kiel, the northern line of 1810, the
   Great Belt link kept in peacetime, and the line to Als in 1848.
   Fisker's 18-flap mast gives way to Schumacher's five-board frame in 1811.
2. **Pick the route.** Choose a start and a destination, then the date, the
   start time and the weather.
3. **Write the message.** Pick phrases from the codebook, or spell a name
   letter by letter.
4. **Press Send.** A sign passes from one station to the next like this:
   - one crew sets it on their mast;
   - the next station reads it through a telescope, logs the number and sets
     it on its own mast;
   - the first station waits until it sees that repeat before it shows the
     next sign.

   Fog stops the hops that are too long to see across. The night stops the
   whole line: there were no lamps, and a mast can only be read against the
   daylight sky.
5. **Click any station to go inside.** The walls cut away to show the crew:
   - a watcher at the telescope;
   - a clerk with the codebook and the log;
   - rope-men hauling the flaps.

   "Look at the mast" shows the sign as the neighbouring stations saw it.
6. **Look through the telescope.** The round glass shows the neighbour's mast at
   its true size, with the contrast that the air leaves at that distance. Scroll
   to change the power, drag to move the glass.

The panel has four tabs:

- **Message:** the ten examples, the codebook, spelling, numbers.
- **Weather:** how far one can see, wind, clouds, the light and the season. The
  weather itself is chosen in the bar at the bottom: clear, haze, fog, fog on the
  Belt, rain, snow, or a rain front that crosses the country and stops one hop
  after another.
- **Picture:** living country, engraved map, bronze or porcelain; how much the
  hills and masts are enlarged; ships, sight lines, lens, blur and exposure;
  "Surprise me", and a clean PNG of the picture.
- **Crew:** the telescope's power, how fast the men read and set a sign, how often
  they misread, and whether the repeat is checked. Without the check a wrong
  number travels on to the end. "Copy a link" keeps the message, the weather and
  the picture.

Keys: Space sends or pauses, 1–7 choose a view, H hides the panels, V switches
to a plain map, Esc goes back. `?plain` opens the plain map, which is also what
the page shows when the graphics card cannot draw the relief.

Below the map, the page explains:

- the data on the line: numbers from a codebook, and their bits per sign;
- why there was no light;
- how often the telegraph was used, and by whom;
- the Norwegian sister line.

A final panel lists what is documented and what the page reconstructs.

Open `index.html` in a browser. Three.js loads from jsDelivr, and the rest of
the page is self-contained, including the Natural Earth coastline.

## Sources

- G. J. Holzmann, *The Use of Optical Telegraphs in England and Elsewhere*:
  - Fisker's 18 flaps, 2 × 0.75 m each;
  - at least 22 s per sign;
  - the lines of 1801 and 1808;
  - Schumacher's five-digit frame;
  - Norway's system.
- S. C. Pedersen, *Ord i sigte. Optisk telegrafi i Danmark 1794–1862* (Post &
  Tele Museum 2000), through S. E. Jørgensen's review in *Historie* 2000:
  - the routes of 1801, 1810 and 1848;
  - the 1797 book of 1,299 signals;
  - what the telegraph was used for.
- Skalk, *Mastetelegrafen*:
  - five yards and 18 flaps, with the sign as the sum of the flaps' values;
  - about 10 km between stations;
  - codes 4509, 4513 and 4514.
- Enigma (the Post & Tele Museum):
  - 23 stations;
  - speeds in clear weather and in fog;
  - the Great Belt line, 1801–1862;
  - "Der kommer rejsende".
- Store norske leksikon: the Norwegian working hours.
- Trap Danmark: the station at Juelsberg.

## What the page reconstructs

- **Fisker's flap values.** Only "each flap had its own value" is documented.
- **The intermediate stations.** The sources give how many stations each line
  had, not where they stood, so the page spaces them along the line.
- **The link from Kalundborg to Korsør.** The sources don't say how the 1810
  line joined the rest of the network.
- **Most of the codebook.**
- **The timings and the acknowledgement rule.**
- **The weather visibilities.**
- **The watch-house and its crew**, and the notes marked ✎ in the log's margin,
  which are invented.
- **The relief.** About thirty hilltops at roughly their real places and heights
  (general knowledge) are joined by noise and drawn ten times too high. Fields,
  woods, towns, mills, Kronborg and the ships are drawn to fill the country, not
  from a map.
- **The view through the glass.** Contrast falls with distance as in Koschmieder's
  law. The power of the real telescopes is not in the sources.
- **The rain front and the misreadings.**

## Tests

```
node test.mjs
```

The tests check:

- both encodings round-trip for every number;
- the station count of each line matches the sources;
- every station stands on land, and every hop is within sight;
- a route exists between every pair of stations;
- the relief leaves every sight line free, and hills stay on land;
- the relay's timing matches the closed-form formula, also with a crew's own times;
- a misread sign is caught when the repeat is checked, and arrives wrong when not;
- a rain front stops a hop only while it passes;
- a shared link gives the same message back;
- fog stalls the relay, and the night makes it wait until morning;
- the sunrise and sunset times at Copenhagen on the solstices are right.
