# 1927 Solvay Conference: the photograph on a desk

The group photograph of the fifth Solvay conference, 29 people, lying on a desk under a lamp. One HTML page without a build step. The photograph is loaded from Wikimedia Commons and is shown as it is; nothing in it is redrawn, relit or animated.

- **Look**: zoom in, or pick up the loupe. Hover for a name, click for a card with dates, field, what they had done by October 1927, what came later, Nobel Prizes, how often they speak in the printed discussions, and a link to Wikipedia.
- **Stories, People, Threads, The week, Years**: sixteen short stories; filters by prize, age, origin, side and more; fifty threads between teachers, students, colleagues and opponents; 23 to 29 October day by day; the life lines from 1850 to 1990.
- **Argument**: Einstein's loose slit and Bohr's answer, one photon at a time, with the contrast of the fringes and the chance of naming the slit computed for the chosen screen.
- **Quiz**: a name, a clue or a face, ten questions.
- **Desk**: four desks, lamp, window, shadows, and how the people are lit.
- `V` shows the plain page with the photograph, the circles and the list of names. It also appears by itself where WebGL2 is missing. If the photograph cannot be loaded, the mount shows a numbered seating plan.

Links: `#who=dirac`, `#story=3`, `#thread=einstein-bohr-argued`, `#threads=taught-argued`, `#day=26.1`, `#year=1945`, `#argument`, `#quiz`, `#desk`, `#sources`.

The sources, and what is counted, simplified or guessed, are listed on the page under "Sources and credits".

## Tests

People, dates, threads, filters, quiz and the experiment are in the `shared-code` block of `index.html`.

```sh
node solvey-conference/test.mjs
```

## Face detection

`detect_faces.py` detects all 29 faces using OpenCV's YuNet DNN detector (`cv2.FaceDetectorYN`), which handles this 1927 B&W group photo where Haar cascades failed. It downloads the photo and the YuNet ONNX model to `/tmp` on first run, clusters the detections into the three known rows, matches them left-to-right to the attendee names, and prints the coordinate block used in `index.html` plus a labeled debug image at `/tmp/solvay_faces_debug.jpg`.

```sh
venv/bin/python detect_faces.py
```
