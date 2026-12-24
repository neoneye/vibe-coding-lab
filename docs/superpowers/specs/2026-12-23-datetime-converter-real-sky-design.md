# Time Zone Converter: the real sky over every row

A tool first. The time to convert, the rows and the answer are in the first window; the map stands beside the input and never in front of it.

## Clocks
- `TimeGrid` in the shared code turns instants into cells through the browser's `Intl` data. `Planner` builds on it: `gridAt` gives the same cells for any start and length, and the tests hold the two against each other for 21 zones through a year.
- A day starts at the first moment that exists: 1:00 where clocks jump at midnight (Cairo, Santiago). A day of 25 hours has 25 columns.
- Local time to instant returns none, one or two answers. A skipped or repeated time is told in words, and the second of two can be shown.
- Clock changes are found by asking `Intl` every fourth day and halving down to the minute.
- Typed text: ISO 8601, Unix time from seconds to nanoseconds, 12 and 24 hours, dates with month names, a city or country at the end. Letters such as PST and dates such as 3/4/2027 are refused with a suggestion, since they can mean several things.
- Older and newer spellings of a zone (Asia/Calcutta, Asia/Kolkata) count as the same.

## Sky and map
- Sun position after Meeus as in NOAA's calculator. Tests use the equinox and solstice of 2026 and sunrise tables for Copenhagen and Sydney.
- Each row is one gradient, a colour for the sun's height every quarter of an hour. Letters are black or white, whichever has more contrast (at least 4.5 to 1).
- The map is one WebGL2 shader over two textures made at start: coast and city lights, and height, moisture and nearness of land. It draws only when something changes. Without WebGL2 a flat drawing with a soft night takes its place (`?gl=0`).
- Coast: country borders of Natural Earth 1:50 million with shared edges removed, simplified to 0.1 degree, stored as differences, one character each. Zone coordinates: `zone.tab` of the tz database.
- Moving the pointer over the hours slides the sun with a time constant of 130 ms, so the map cannot flicker.

## Meetings
- Work 8 to 18, awake 7 to 22, free weekend: the same hours as the colours of the plain table, all adjustable, work hours also for one row.
- Cost per person: 0 at work, 1 and more awake, 5 and more asleep, taken at the worst quarter of an hour; the sum plus 1.5 times the worst. A rule of thumb, and the page says so.

## Storage and links
- Rows and clock format keep their key `datetime-converter-v1`; everything else is in `datetime-converter-view-v1`.
- Links hold zones, format, time and length after the `#`, never names. Rows from a link are shown but not saved until the visitor says so.
- Nothing is sent anywhere.

## Plain table
`V`, or the box in the options, shows the table alone in tints by clock hour.
