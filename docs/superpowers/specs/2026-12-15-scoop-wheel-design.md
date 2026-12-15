# Scoop wheel (Pelton wheel) with evolving spoons

**Asked for:** a standalone page that demonstrates how a scoop wheel works: spoon shapes, spoon size, number of spoons, pressure, liquid density, flywheel. Is it more efficient with two wheels of spoons turned half a gap? An evolutionary algorithm that mutates shape and parameters, with the best 10 kept on show.

**Reading of the request:** spoons + pressure + flywheel = an impulse turbine, the Pelton wheel. (A "scoop wheel" in the Dutch sense is a drainage pump; not meant here.)

## Approaches considered
1. Textbook formula (turning angle, speed ratio). Cannot judge an arbitrary shape, so evolution would be meaningless.
2. Full free-surface CFD. Minutes to hours per shape.
3. **Chosen:** parcels that slide over the spoon surface as a thin sheet (the family of "fast Lagrangian" methods that researchers use to pre-optimise Pelton runners). About 30 ms per wheel, so thousands of shapes can be tested while you watch. The same code drives the 3D water.

## Model
- Units: jet diameter, jet speed, density = 1. Half the wheel is computed (mirror symmetry).
- Spoon: half cross-section given by five wall angles from centre to lip, width, length, end rounding, end closing, tip notch, tilt. Wheel: count, radius, spoon position, speed ratio. 16 genes.
- A parcel flies straight, lands, spreads from the stagnation point as a jet on a plate does, slides with wall friction (turbulent or laminar film), centrifugal and Coriolis forces, and leaves at an edge. It can hit another spoon's back.
- Efficiency = shaft energy of exactly one spoon passage of water / pressure energy. Energy is booked per loss; the books must balance.
- **Assumed constants** (said on the page): nozzle 0.98, loss on landing 15 % of the square-on part, each cut spoils 0.15 jet widths of water, windage 0.2, bearings 0.5 %.

## Checks
Flat paddles on a large wheel approach the 50 % textbook limit; best speed near 0.46; best count near 18; best width 3–4 jets; split spoon beats cup beats plate; energy balances within 0.5 %.

## Page
3D wheel with live water (screen-space fluid), view buttons incl. riding along with a spoon; controls; where the energy goes; change-one-thing chart; one wheel or two; flywheel; evolution with ten cards; what is real and what is assumed.

## Non-goals
Scores or game mechanics; Turgo and crossflow wheels; cavitation, stress and fatigue.
