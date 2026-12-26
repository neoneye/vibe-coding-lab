# Turing's Zeta Machine: design note

**Intent.** Show the machine Alan Turing and Donald MacPhail designed in 1939 to hunt zeros of the Riemann zeta function, and let a visitor run it. Three things must be clear at once: each turning weight is one cosine, the balance adds them, and a crossing is a zero.

**The sum.** Z(t) = 2 Σ n^-1/2 cos(t ln n − θ(t)) for n up to sqrt(t/2π), plus a leftover. The machine does the sum. The leftover can be added "by hand" with a checkbox. `TZ.reading` works from the angles of the wheels, so the error of the gear ratios is real. The reference is Riemann–Siegel with three correction terms, itself checked in the tests against Euler–Maclaurin and log Γ.

**The mechanism.** One main shaft (one turn = 2π / ln 8 in t), eight bays of wheels, 29 eccentric weights of equal diameter and length 5/√n inches, the whole frame on knife edges, one counterweight on an arm. Term 1 has speed 0 and turns with the frame. The frame turns by −θ(t). `TZ.layout()` puts every wheel at a place in its bay and a test checks that nothing collides.

**From the sources.** Purpose, grant, dates, range, one counterweight, tooth numbers from the corner table, sizes of weights, bay lengths, knife edges, stand.

**Read or concluded.** That the drawn wheels for 24 and 30 have the right sizes, found by matching circles to the table by size. That turning the frame sets θ(t). About a hundred wheels, against "about 80" and "hundreds" in the accounts.

**Guessed or added.** Room, colours, iron for the weights, the shape of the cut weights, the motor's reduction, spare weights on the bench, pen, cord and paper. The brake and slip rings are left out. All of this is said on the page.

**Picture.** three.js. Brushed plates, brass wheels with real tooth counts, black iron weights with painted numbers, a blurred painted room. `V` swaps it for a flat working blueprint of the eight plates and the balance. Drawn only on change.

**Traps**

- Seen from the balance end, a positive sum pulls to the right in the dials, in the blueprint and in the room. Check all three after touching any sign. The cord runs from the left arm to a pulley by the stand, so a positive sum also pulls the pen up.
- The wheels for terms 13 and 23 look as if they share an idler. They do not.
- An SVG of the full size over the canvas brought Firefox to 18 frames a second. The name lines are thin rotated boxes instead.
- The paper texture needs `willReadFrequently`, or its upload costs 80 ms in Firefox.
- The zero search steps by 0.01 to 0.02 in t. A pair closer than that would be lost; the closest in range is 0.043.
- The curve jumps where a weight is added (t = 2πn²). That is the method.
- `MeshPhysicalMaterial` needs `anisotropy` above 0, or the shader patch has no `tbn`.

**Said on the page.** What is sourced, read, guessed and left out; the disagreements on the number of wheels, on length or distance of the weights, and on how far it was built; the two slips in the table; that Lehmer's pair near 7005 is out of reach.
