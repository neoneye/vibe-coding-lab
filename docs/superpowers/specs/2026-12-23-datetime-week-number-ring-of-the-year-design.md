# Week numbers: the ring of the year

The page answers "what week is it?" and helps with everything near that question.

## First window
- Top left, always: this week, the date, the ISO date. Top right: year (arrows, typed), Today.
- Left: the year as a ring. 365 or 366 slats, one for each day, coloured by the height of the sun from
  midnight (inner edge) to midnight (outer edge). Week tiles on the rim, months inside, the chosen week's
  number in the middle. Right: the twelve months with week numbers in the colours of the rim, and above
  each month its part of the ring, unrolled.
- Below the ring: the chosen day with texts to copy, counting between two days, notes, other rules.
- `V` or "Plain calendar" gives twelve plain months with ISO weeks.

## Rules
- All dates are whole day numbers in UTC, so no summer-time change can move a day.
- A rule is a first weekday and the least number of days week 1 has in the new year, or a fixed start
  date, or the retail rule. `weekInfo` gives number, year and the days of a week; the rest is built on it.
- ISO 8601 is the default. A chosen rule is kept; "Surprise me" never changes it.
- The ring shows calendar months, so a week that crosses New Year is cut and appears at both ends.

## Light
- NOAA's solar formulas, Meeus for full moons. Compared with the US Naval Observatory in `test.mjs`.
- The place is guessed from the time zone. No location is asked for and nothing is sent.
- Drawn on a 2D canvas, only when something changes; nothing runs while the page rests.
- Colours of the sky and the weeks are chosen by eye.

## Other decisions
- The page notices midnight, also after the computer slept.
- Notes stay in the browser and are not part of a copied link.
- Printing uses the light colours and leaves out today. Chrome prints an empty square for a canvas that was
  already on the screen, so a new canvas is made for the sheet.
- "24/12" and "3/4" are read day first; "12/24" can only be month first and is read so.
