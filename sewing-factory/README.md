# Sewing Factory

How flat pieces of cloth become a garment, and what each industrial sewing
machine on the line actually does with its threads. three.js is loaded from a CDN.

The page is too large to keep in one file, so `index.html` is a short Jekyll template that pulls in the files under
`parts/`. It cannot be opened straight from disk; see [Working on the page](#working-on-the-page).


## Figures after people's measurements

The Model page has a second row of figures, **After a person's measurements**, under Woman or Man. Each is built from published numbers; a note under the row says where they come from and how much is published. What is not published is filled in from a standard figure of that height.

| Figure | Published and used (cm) | Filled in |
|---|---|---|
| Arnold Schwarzenegger | height 188, chest 145, waist 86, seat 102, neck 50, upper arm 56, forearm 45, wrist 19, thigh 72, knee 43, calf 51, ankle 25, shoulders 60, back length 47, waist to knee 58, knee to ankle 46, inside leg 87, arm 66 | where the elbow sits, hand and foot sizes |
| Jeff Dabe | height 175, forearm 49 round | everything else: a standard man of that height, with large hands by eye |
| Robert Wadlow | height 272, feet 47 long, arm span 288 (the arm length is worked out from it), hands 32 long | chest, waist, hips, shoulders and inside leg, scaled up from a standard man |
| Marilyn Monroe | height 166, bust 89, waist 56, hips 89 (the dressmaker's figures as commonly quoted; unverified) | shoulders, arm, inside leg, shape of the bust |
| Maci Currin | height 208, legs 135 and 134 long (measured to the hip) | inside leg 116, the longest the figure allows at that height; girths, shoulders and arm |
| Naomi Campbell | height 178, bust 86, waist 64, hips 91 (agency card) | shoulders, arm, inside leg |

Standard figures derive most of their shape from height, chest, waist and hip. These figures can also set, in centimetres: back length, waist to knee, knee to ankle, the girths of the neck, upper arm, forearm, wrist, thigh, knee, calf and ankle, the depth of the chest, waist and hip sections, a hand size and a foot length. The height slider now runs to 275 cm, and the camera stands further back for a very tall figure. A figure has no setting for the elbow's place along the arm, for front chest width and back width as separate numbers, or for head girth and foot width.

## Six stages

1. **Studio.** Picks the backdrop the figure stands in front of: the plain
   studio, or a painted cloth sweep generated on the spot.
2. **Model.** A mannequin with sliders for height, chest, waist, hip,
   shoulder width, inside leg and arm length. The torso sections are solved so
   the tape girths equal the slider values. The head is sculpted like a shop
   mannequin's: hollow eye sockets without eyes, a nose, closed lips, a jaw and
   two plain ears. A Head card shapes it with 21 sliders: size, skull width,
   depth, crown and base, jaw and chin, brow, eye sockets and their spacing,
   cheekbones, nose length, projection and width, mouth position, width and lip
   fullness, ear size and angle, and how far the head blends into the neck. A Hands card draws the hands three ways:
   ellipsoids (plain mitts), ball joints (a palm, four fingers and a thumb, each
   bone a separate piece with a ball at every joint, like an artist's wooden hand)
   or natural (one smooth surface from the forearm to the fingertips); `&hands=jointed`
   or `&hands=natural` in a link. A Hair card gives the figure hair
   or leaves it hairless: four styles after reference photos (two-tone long,
   black curls, brown waves), two colours used as one colour, split at the parting,
   on the tips or as streaks, and sliders for length, curl and volume. The hair is worn loose, or slicked back into a bun (`&haircut=slick`): combed flat from the hairline with a parting in front and wound into a knot low on the back of the head, where Length sets the size of the knot and Volume how far the hair stands off the scalp; the fourth style, a blonde slicked-back bun (`&hair=slick`), comes that way. The hair is
   worn, like the shoes, not cut or sewn; it hangs under gravity and lies on the
   head, neck and shoulders, and is tucked away under a hood. A Legs card sets the buttocks,
   the gap between the thighs (as a share of the hip width) and the thigh, knee,
   calf and ankle girths. Seven more sliders shape the bust
   (projection, spacing, height, width, fullness above and below, and the rib cage
   under the bust as a share of the bust girth). The feet are posed for the heel of whichever shoe is worn, and stand flat when barefoot. The chosen garment is shown on the figure. Two modes: a full figure with head,
   arms and legs, or a tailor's dress form on a stand (it hangs from a rail for
   trousers and swimwear, which need the crotch free). A Skin card at the bottom sets the
   mannequin's finish, as shop mannequins come and not as real skin: matt ivory,
   four flesh tones, white, grey, gloss black, chrome, gold, rose gold, brushed
   bronze and gunmetal, with a colour and sliders for gloss, metal, reflections
   of the studio and clear lacquer (`&skin=chrome` in a link).
3. **Pose.** Moves the arms, elbows, feet and head. The cut pieces never
   change with the pose.
4. **Shoes.** Pick what the figure wears on its feet. Shoes are only worn,
   not cut or sewn, and stay on while the clothes are tried.
5. **Cloth.** Three subtabs. **Lab** draws a garment to make at random and **Categories** lists them all; the garment is drafted
   for the figure and shown on it. **Customize** is the cutting table: the pattern pieces of the chosen garment lie on a cutting table as a
   marker: grain arrows, cutting line, stitch line. Click a piece to give it its
   own cloth, print or colour. Beside the table stands the figure wearing the garment,
   so every change is seen on it at once.
6. **Finished.** The garment on the mannequin, with a clean PNG export. A
   **Sew** subtab on this page holds the sewing line: the operation list in factory order. Each operation goes to the
   machine a factory would use, and a close-up shows that machine forming its
   stitch, thread by thread. The pieces join on the form so you can see where
   each seam ends up.

The Finished page has an **Export** subtab: a document with the instructions
for making the chosen garment, written to be more detailed than a typical
pattern's. It can be printed, saved as a stand-alone HTML file, saved as
Markdown, or saved as JSON for another program to read. It holds:

- an overview: level, number of pieces, steps and machines, cloth to buy,
  total length of stitching, thread, and estimated cutting and sewing time;
- a self-audit that everything else in the document follows from. One
  validation engine (`SF.audit`, in the shared code) checks every pair of
  edges that is sewn together, every collar and hood against its neckline,
  and every zip against the stitching that holds it. Each check gets one of
  five verdicts: pass, ease, warning (a stretch cloth sewn to one that does
  not stretch), unverified (the model has nothing to compare, which is never
  counted as a pass) or fault. The document opens with the result: ready to
  cut, review first, or hold. A step with a fault is marked blocked and says
  what to correct before its instructions apply. How much a seam may ease
  follows the cloth: 2.5 % where nothing stretches, 8 % round a sleeve head,
  and up to 10 % in stretch cloth. A step that sets several zips has each of them
  checked on its own, against the rows of stitching nearest to it;
- a meaning audit (`SF.undrafted`): a step's words can call for a part that has no pattern
  piece (a facing, a pocket bag, a lining, a gusset). A step can give such parts by size
  (`parts` on an operation; a facing along a stitched edge is sized from that edge), and
  they are listed under the cutting table and counted in the leather to buy. One that
  nobody has sized is an unverified check;
- edge coverage (`SF.coverage`): passing seams are not enough, so every edge
  of every piece must also have something done to it: sewn to another edge,
  hemmed, elasticated, closed, stitched down, caught in a seam, the fold or
  the ends of a doubled band, a pocket mouth, or declared free (metal mesh).
  An edge with none of these is "not assigned" and keeps the garment from
  being ready. The report writes what becomes of each edge beside it. A
  waistband, collar, cuff or welt is stitched on by one edge; the edge it is
  sewn to is worked out (`SF.bandJoins`) and checked like any other seam, and
  the step says how the band is closed, folded and attached;
- corrections the generator makes itself, each listed in the audit as
  "Corrected". Seams are trued (`SF.trueSeams`): two edges that are sewn
  together are one line on the body, but each is unrolled flat with its own
  piece, and where they came out more than 2.5 % and 1 cm apart both are
  brought to their mean length. Where a sleeve head is more than 6 % longer
  than its armhole, the armhole is re-cut to leave 3 % of ease. A collar or
  hood is redrafted to the length of the neckline it is sewn to. Only the
  flat pieces change; the picture shows the garment as first drawn;
- an audit sweep (`SF.auditSweep`, run by the tests): every garment on the
  four standard figures, 488 builds. None is held and no edge is left
  unassigned (before truing, 30 were held; when coverage was first run, 611
  edges on 102 garments had no construction). About a quarter are "review",
  mostly for a zip whose opening the model does not draft. A second test
  breaks garments on purpose (a seam 10 % too long, a collar 30 % too long,
  the hem step removed, the waistband step removed) and checks each is caught;
- the figure it is drafted for (measurements and heights from the floor) and
  every option with its value, default and range;
- a gallery of the garment in six poses;
- what to buy: each different cloth in the garment with its own cutting plan,
  length to buy and weight (leather by area of skin, a piece the size of a
  hand as a remnant); thread, zips, buttons, elastic, interfacing; the
  tools, and what to do before cutting, chosen for every cloth used: needles,
  pins or clips, washing, and matching stripes;
- a cutting plan for each cloth, a cutting table, and every piece to one
  scale with cutting line, stitching line and grain line, and the length of
  each of its edges;
- each factory machine with what does the same job at home;
- every sewing step: a drawing of the pieces with the edges to sew drawn
  heavy, which edge joins which with both lengths (and how much to ease when
  they differ), where to stitch and how far from the edge, how much stitching,
  thread and time it takes, how to do it, and what to check before going on.
  The how-to is written from the step's own numbers and for its machine: an
  overlocked seam is not backtacked or pressed open, a hem names its depth,
  elastic is given cut lengths;
- finishing and fitting, care, and a glossary.

The times and thread amounts are estimates from the length of stitching; the
total sewing time is the sum of the times given at the steps. The document says of itself that it comes from a simplified model
that nobody has sewn.

The **Studio** page, the first, hangs a painted muslin sweep
behind the figure, wall curving into floor: Plain studio (none), Mottled
charcoal, Grey-brown, Grey cloud, Slate blue-grey, Old-master teal, Midnight
blue and Blush on blue. It is drawn by a shader, not from pictures: three
colours (cloth, mottle, light) and sliders for mottling, blotch size, the pool
of light and its size and height, dark corners, creases and the floor's shade,
plus **New pattern** for another mottling of the same kind. The pool of light
stays behind the figure as the view goes round. The backdrop stands on every
page that shows the figure in the studio (not at the cutting table or on the
sewing line) and is in the saved image (`&backdrop=teal` in a link). On a
backdrop the figure stands on the cloth, without the black disc.

An **X-ray** switch on the Finished page makes the body see-through and shows either a skeleton or
a robot mannequin inside it. The robot is an articulated shop mannequin: matt
black shells for chest, pelvis and each limb segment, with a ball at every
joint and a steel pin through hips, elbows, knees and ankles (`&xray=robot`).
The skeleton is the default (spine, rib cage, pelvis, limbs, hands, feet,
skull). Both are built from the same measurements and pose, with the clothing
still on.
The bones of the hand are drawn from the same finger lengths and curl as the hand
itself, so they lie inside it in all three hand styles; in the ellipsoid, which
has no fingers, they lie straight and close together.

Garments: jeans, shorts, jean shorts, hot shorts, silver shorts, gold shorts,
rainbow shorts, black zip-front shorts, striped knit shorts, beige suede shorts with zip pockets, beige high-waisted faux-leather shorts, black high-waisted brief with mesh panels, faux-leather shorts, bike shorts, leggings, speckled silver leggings, scrunch leggings, mesh leggings, shiny leggings, zebra leggings,
flared pants, leather jacket, black biker jacket with laced sides, brown-black rider jacket with a round pocket, red zip jacket with metal-mesh shoulders, black leather rider trousers, snake-skin jacket, puffer jacket, puffer coat, chainmail dress, cut-out swimsuit, red catsuit, beige catsuit, gold-shoulder suit, hazmat suit, red-brown crocodile leather jacket (in a generated crocodile emboss: rows of large belly tiles shrinking to small flank scales; fitted, a stand collar open in a deep V, three buttons with buttonholes cut across the overlap, three-quarter sleeves with turned-back cuffs, three parallel seams down the back, and the centre back seam left open below the collar over a leather underlay, with an arrowhead patch at each end of the opening), red leather bootcut trousers (in a smooth, dark red nappa leather; low rise, close to the knee, flaring to the hem), the crocodile jacket with the leather trousers (the two worn together, each in its own leather and sewn by its own steps; the jacket hangs outside the trousers), navy patrol uniform (a uniform shirt with flapped chest pockets and shoulder straps, tucked into straight trousers with belt loops; no badge, belt or shoes), blue dress, gold dress, long dress, racer-back swimsuit, halter bodysuit, tailored jumpsuit, sequin jumpsuit, holographic leggings, zip bodysuit, side-strap dress, glossy midi dress, gold slip dress, iridescent pink dress, harlequin mesh dress, six skirts (gold mesh, pleated leather, iridescent flared, tiered polka-dot, silver flared, tennis), four tops (zip tube top, leather zip vest, red snap shirt, glossy crop top), striped bikini, glossy blue shorts, white halter dress, pearl racer swimsuit, ruched blue bikini, white bikini bottom, iridescent high-neck swimsuit, white chain monokini, red keyhole monokini, pink vinyl dress, The Dress, fishnet tights, lace stockings, one-sleeve snake swimsuit, laser-cut swimsuit, two-cats swimsuit, gold lace-up monokini, olive ring monokini, black two-keyhole monokini, black and leopard monokini, three-colour one-shoulder swimsuit, black one-shoulder swimsuit, cross-halter three-colour swimsuit, colour-band swimsuit, hourglass-stripe swimsuit, sequin swimsuit with chains, plaid boy-leg swimsuit, holographic swimsuit with neon straps, cherry swimsuit, two-tone ring monokini, dark snake keyhole monokini, blue cross-wrap swimsuit, white mesh-strip halter top, brown gathered halter top, black bodysuit with a sheer V, black cross-halter dress, pink glossy racer swimsuit, bronze shimmer long-sleeve bodysuit, floral sequin romper, red vinyl unitard, navy and yellow swim unitard, gold ring keyhole monokini, black zip sports romper, waistcoat swimsuit, green exposed-seam crop tee, teal mesh top with bandeau, long black vinyl coat, long black buttoned coat, double-breasted vinyl coat, clear raincoat, orange prison coverall, black-and-white striped jacket and trousers, blue ticking-stripe jacket and trousers, striped prison dress, navy crew suit, grey crew jacket and trousers, white belted uniform dress, white officer coat dress, balloon cargo trousers, grey wide-leg sweatpants, brown plunge halter dress, black sequin bell-sleeve dress, black zip keyhole bodysuit, sequin bustier bodysuit, red foil and mesh bodysuit, black open-back bodysuit, purple zip bodysuit with mesh, oil-film fly-back swimsuit, python swimsuit with gold binding, gold zip swimsuit with black binding, silver zip swimsuit, white lace-up swimsuit with crossed straps, white swimsuit with mesh insets, white rib set with lace and hearts, silver high-neck two-piece, white knit dress with a mock neck, black catsuit with a ladder back, wet-look catsuit with a ladder back, white cable-knit halter top, white gathered halter top, white crossed halter top, white wrap-front tee, white halter top with wide bands, pink bralette with a lace back, heart-lace halter teddy, pink net romper, long-sleeve swimsuit,
shirt, dress, swimsuit, bikini. Cloths: denim, stretch denim, chino twill,
poplin, oxford, linen, flannel, satin, viscose crepe, cotton jersey, foil-coated
stretch, leather, scale-embossed leather, quilted nylon, faux leather, metal mesh, ring mesh, wet-look vinyl, coated barrier cloth, glossy tricot, swim tricot. Prints: solid, zebra, leopard, pink leopard, rainbow tie-dye, grey zebra, paisley stripes, red dragon brocade, mélange, open mesh,
polka dots,
stripes, gingham, floral, camouflage.

### Six women's shorts

All six sit on the natural waist, are cut close to the body, and share the
trouser block (two fronts, two backs, a waistband).

| Shorts | Cloth | What makes it different on the line |
|---|---|---|
| Jean shorts | pale stretch denim | yokes, patch pockets, belt loops, fly zip, tack button, lap-felled seams, a turn-up cuff |
| Hot shorts | cotton jersey | no fly: four-thread overlock seams, an elastic waistband, coverstitched hems (5 operations) |
| Silver shorts, gold shorts | foil-coated stretch | fly zip and a large sewn button, plain waistband, no pockets |
| Rainbow shorts | swim tricot, rainbow tie-dye | as the hot shorts |
| Black zip-front shorts (`zipshorts`) | faux leather | as the hot shorts, with a plain waistband open at the front and an exposed metal zip down to below the hip |
| Striped knit shorts (`knitshorts`) | textured wool knit in shell-stitch stripes, ribbed wool | deep ribbed waistband; deep ribbed cuffs, worn turned up or down (`cuffs` in the fit settings; the flat piece is the same); one rounded patch pocket on the right hip with a ribbed mouth and rim |
| Beige suede shorts, zip pockets (`suedeshorts`) | suede (new) | low waistband, no fly; the pockets open in a seam near the side, darts in the back, two zipped pockets with brass teeth, a concealed zip in the left side, a deep hem held by one row of pale stitches |
| Beige faux-leather shorts (`creamshorts`) | matt coated stretch | high waist, topstitched waistband, long darts in the back, a concealed zip in the left side, soft creases out from the crotch |
| Black high-waisted brief (`meshbrief`) | swim tricot, sheer stretch mesh | a black middle and black hips with a mesh panel between, narrow binding round the legs and the waist |
| Bike shorts | swim tricot, pink leopard | as the hot shorts, with a leg to mid-thigh |

The hem of the short ones can be cut higher at the side of the thigh than at
the inside leg. Worn, these six lie skin-tight: the body's own surface pushed
out by the ease, so the cloth goes into the cleft and tucks under each buttock.
The looser jeans and chino shorts span across instead.

## Six pages

The page has six steps: **1 Studio**, **2 Model**, **3 Pose**, **4 Shoes**,
**5 Cloth** and **6 Finished**; it opens on Studio. The header holds only the step buttons. Two pages have subtabs
at the top of their panel:

- **Cloth**: **Lab**, a random garment and the settings that steer it; **Categories**, the garments grouped by what they are (swimsuits,
  dresses, jackets…) and by what they are made of (denim, sequins, lace, snake and
  crocodile…), as text: a group opens to its garments, a garment of several cloths
  is in several groups, and the groups of the chosen garment are marked; and **Customize**, the cutting table with the garment's fit sliders
  and its fabric.
- **Finished**: **Finished**, the garment on the figure, and **Sew**, the
  sewing line with its machine close-ups.

Lab has a **Randomize** button that picks another garment. It starts from the
garment as designed and changes it as far as four sliders let it
(`SF.labPick`, `SF.labLook` in `parts/shared-09d-lab.js`):

- **Temperature**: how far each change goes and how likely it is. At 0 there are
  none. At 1 every fit slider lands anywhere in its range and every piece may get
  its own random fabric. In between, each slider moves that share of the way to a
  random value, options, cloth, print and thread are re-drawn with that
  probability, and the colour is mixed that far towards a random one. Separate
  fabrics for the pieces become likelier as its square.
- **Mutations, at most**: how many things may differ from the design. A fit
  setting, the cloth, the print, the colour, the thread and the fabric of one
  piece (or of a pair) each count as one. At the far right there is no limit.
- **Fabrics, at most**: how many fabrics the garment may be made of, told apart by
  cloth, print and colour; zips do not count. A garment that needs more by design
  is passed over, and once the number is reached a piece can only take a fabric
  that is already there. At the far right there is no limit.
- **Incompatible fabrics**: how badly a cloth may suit the garment (`SF.misfit`).
  At 0 only its usual cloths are drawn. Further right come cloths of another weight
  or transparency, then ones that stretch too little or are the wrong kind for its
  seams, and at 1 any cloth.

Below the sliders stand the garment's name and a list of what was changed. The
settings are remembered. The space bar presses
Randomize. On Categories the left and right arrow keys step through the group the
garment was picked from, wrapping round at the ends. Customize's fit
card has **Randomize** and **Reset** for the garment's fit sliders and options
(zip position and the like). Its fabric card has two more:
**Randomize** picks one cloth, print and colour for the whole garment, and
**Randomize, sides alike** gives every piece its own but lets the left and the right one of a pair share it, and **Randomize each piece** picks a different one for every piece (about half the time the print is plain, so the cloth itself shows; a
print that has its own ground colour, such as zebra, keeps it).

The view on Customize is in two: the cutting table, and the garment on the figure
(on a narrow screen the figure is below the table). Each part is turned and zoomed by
itself. Both are drawn from the same pieces, so whatever is picked or
randomized shows on the figure straight away. A chosen piece is tinted on
the table only; on the figure it keeps its true colour.

**F** fills the screen with the 3D view alone, without the header and the
panel; **Esc** (or F again) brings them back.

Switching tabs keeps the camera. The tabs that show the figure (Model, Pose,
Shoes, Lab, Finished) share one view, so an orbit or zoom set on one carries
over to the others. The preview on Customize is that same view, so
it opens as the figure was left, and turning it there turns it on the other tabs too. The cutting table has its own view and comes
back to where it was left, unless the garment changed. The sewing line (Sew)
turns to face each seam as before.

Poses are symmetric by default. **Left and right separately**, on the Pose
page, gives each side its own sliders: left and right arm out, arm forwards,
elbow bend and foot out. Left and right are the figure's own. With the legs
swung out by different amounts the figure stands on the lower foot and the
other is lifted. Randomize then draws each side on its own; Reset and the pose
presets set both sides alike. Turning it off makes the right side mirror the
left again. In a link the right side's values are the same keys with an R
(`&armOutR=`, `&armFwdR=`, `&elbowR=`, `&stanceR=`).

Pose has the pose buttons, the arm, elbow, stance and head sliders and their
Randomize and Reset. An **Animated** toggle beside them makes Randomize, Reset
and the pose presets move the figure to the new pose over about 1.3 seconds
instead of jumping to it. The figure and the garment are rebuilt for every
in-between pose (about 30 to 50 ms a step for most garments, about 130 ms for
the swimwear), so the transition is timed by the clock and shows fewer steps on
a slow machine. Touching a pose slider stops it. Shoes has the shoe picker. On Pose, Shoes and Lab the
chosen garment is shown on the figure.

## The garment on the Model page

The Model page shows the chosen garment on the figure, not a bare mannequin.
Moving any slider there (a measurement, the pose, the bust or leg shape)
redrafts the garment for the new body and redraws it at once, so the effect of
a measurement on the cut can be seen without leaving the page. A checkbox,
"Show the chosen garment on the figure", takes it off again to see the body
and the measuring tapes alone (`&dress=0` in a link).

## Randomize, Reset and saved settings

Each section of the Model page (the mannequin's measurements with the
head, bust, legs) has a **Randomize** and a **Reset** button. The
mannequin's Randomize changes the measurements and leaves the choices above
them (Woman/Man, Medium/Large) alone. Body
measurements are drawn within about a fifth of each slider's range of the
chosen figure, so the result is still a plausible body; pose and shape sliders
are drawn from their whole range. Reset returns a section to the chosen figure's
values.

The Model and Pose sliders, the figure choice, the shoes and the garment are
saved in the browser's local storage and restored on the next visit. A link that names a figure,
shoe or garment (`&form=`, `&shoe=`, `&g=`) uses that for that item, and a
review still (`?still`) ignores storage. The garment's fit sliders and fabric
are not saved.

## Figure presets

Two choices pick the starting figure: Woman or Man, and Medium or Large
(Large is the 3XL row of the size table).
The bust/chest, waist and hip girths are rows of the EN 13402-3 body-dimension
tables as printed on Wikipedia (women: bust 92 / waist 76 / hip 100 and
140 / 124 / 142; men: chest 100 / waist 88 and 138 / 126), the heights are
EN 13402 design heights. Arm length runs straight from the shoulder point (the top of the shoulder)
to the wrist; the standard's men's figures (65 and 67) are taped over a bent elbow, so the men here
have 62 and 64.5, which gives an arm span a little over the height, as people have. The
men's table has no hip column, so the men's hips, like every shoulder width,
inside leg and shape slider, are this page's own proportions. The ASTM tables
(D5585, D6240, D6960) are paywalled and were not used. Other figures are reached with the sliders.

### Leggings and flared pants

Full-length, skin-tight knits on the same block as the hot shorts (overlock
seams, elastic waistband, coverstitched hems).

| Leggings | Cloth | What makes it different |
|---|---|---|
| Leggings | cotton jersey, blue mélange | waistband dipping to a V at the centre front |
| Scrunch leggings | cotton jersey, olive | the V waistband, and elastic zigzagged along the back seam to gather it |
| Mesh leggings | swim tricot, grey | an open-mesh strip set into the outside of each leg, from the waistband to the ankle; the leg is cut away under it, so the skin shows through |
| Shiny leggings | glossy tricot, coral | the V waistband, seams in a pale contrast thread |
| Zebra leggings | swim tricot, grey zebra | plain waistband |
| Dark python foil leggings | snake-pressed foil jersey | a wide plain waistband, 10 cm |

**Flared pants** are the same knit block worn lower on the hips: tight to the
knee, then flaring to the hem (a Flare slider), in a paisley-stripe jersey with
a plain white elastic waistband and a drawstring.

The **long-sleeve swimsuit** is the swimsuit's lower half with a high neck,
shoulder seams and set-in sleeves cut from a second colour. Its sleeve stays a
tube round the arm until just before the armhole seam, because a skin-tight
sleeve pulled in earlier sinks into the shoulder.

Both swimsuits have a **Zip** option: none, centre front or centre back. The
panel is slashed from the neckline and the zip set into the slash on the
lockstitch machine, as its own operation (`&zip=0|1|2`).

### Two jackets

A short zip-front jacket on the shirt's block (two fronts, back, yoke, set-in
sleeves, cuffs, collar), with an open-ended front zip, a slanted zip pocket on
each front and cuff snaps in place of buttons. The leather jacket is plain
black leather with a pebbled grain; the snake-skin jacket is glossy leather
embossed with scales (how most "exotic" jackets are made). Both are sewn on
the lockstitch machine only, and the operation notes say what leather changes:
wedge-point needle, roller foot, long stitches, tape instead of pins, seams
glued and hammered open, no overlock. Grain and scales are relief on the
surface, built from the same pattern as the colour.

### Three leather jackets and leather trousers

After the owner's reference photos (`parts/shared-08s-leathers.js`). The jackets share
`jacketBlock`: a roomy body hung from the chest, the T-shirt's armholes and sleeves of two
parts (pieces `capL` and `underL`). All three are drawn hanging open, as in the photos; how far
is a slider.

- **Black biker jacket, laced sides** (`bikerjacket`): wide lapels, a zip down the left edge and
  its other half set into the right front, a sloping and an upright zip pocket, a pointed flap, a
  back with a pointed yoke and a lower hem, side laces, wrist zips, and a belt with hanging ends.
  The lapel is cut in one with the front (`lapelFront`): on the figure it is turned back along the
  line of its fold, on the flat piece it is folded out again. The facings have no piece of their
  own. In the photos the collar is turned up behind; here it lies down.
- **Brown-black rider jacket, round pocket** (`riderjacket`): the same jacket with shorter lapels
  whose edge carries the zip, edges that meet to one side, a D-shaped panel with a round pocket,
  a seam across the back above the belt and brown leather zip pulls.
- **Red zip jacket, metal-mesh shoulders** (`zipjacket`, new cloth *ring mesh*, whose holes are
  real): a tall stand collar with a zip round it, fifteen zips on the body and four in the hem band,
  zips round the armholes, and sleeves cut much too long that elastic draws up into folds along
  their outer seam. The sleeves are not shown zipped off.
- **Black leather rider trousers** (`riderpants`): the jeans in smooth leather, slim, each leg in
  three lengths with slanting seams across the thigh and below the knee, and an ankle zip in each
  side seam. The zips are drawn closed.

Sliders' tabs can point any way along the cloth (`dir` on a trim), and there are two new kinds of
trim, a press stud and a buckle. Zips and buttons that need more than one column beside the cloth
on the cutting table get one. The audit adds up the zips of a step that sets several.

### Two quilted winter jackets

The puffer jacket (grey, hip length) and the puffer coat (red, flaring to an
A-line above the knee, with zip pockets) are the jacket block in a quilted
nylon cloth whose channels are relief on the surface. A hood replaces the
collar; it is shown worn down, hanging behind the shoulders. The line starts
with a quilting operation, and the notes describe sewing through wadding
(walking foot, wadding trimmed out of the seam allowances, bound edges).

### Chainmail dress, faux-leather shorts, cut-out swimsuit

The **chainmail dress** is the dress block cut short and straight with thin
straps, in a metal mesh of small plates that glint separately. Real metal mesh
is joined by opening rings with pliers, not sewn; the cloth's note says so.
The **faux-leather shorts** are the knit shorts in a polyurethane-coated
stretch cloth. The **cut-out swimsuit** has a high neck and a front made of two
halves that meet only at two rings, leaving three teardrop openings down the
centre (a slider sets their size); below the lowest opening the halves are
seamed together.

### Catsuits

The red and the beige catsuit are one construction: the leggings and a
long-sleeved, high-necked bodice joined by a waist seam, with a stand collar,
in a mirror-smooth wet-look vinyl. The Zip option (none, front, back) starts
at the back on the red one and at the front on the beige one. It is a through
zip: from the collar down the centre, through the crotch and up the other side
to the waist, so the whole suit opens.

The **gold-shoulder suit** is the catsuit in black with pieces of gold foil
cloth stitched on top (bust panels, an under-bust band, a belt, cuffs) and a
giant ribbed gold shell bartacked over each shoulder.

The **blue dress** is the dress block cut close in wet-look vinyl, with thin
red straps, a red panel on the outer half of each cup and a red binding round
the hem. The **gold dress** is a qipao: one front and one back from hem to
neck, short set-in sleeves, a mandarin collar with a knot button, and a side
zip, in gold satin with a red brocade print.

The **long dress** is a close sleeveless sheath from neck to calf in four
lengthwise panels: beige centre front and centre back, a black panel down each
side, and a black band at the neck. The centre panels narrow in a curve from
the underarm to the neck, and a black band along that edge carries on over the
shoulder as the strap, so each armhole is a rounded opening. Each side panel has
a tall narrow slit up from the hem (a slider sets its height; 0 closes it). The **racer-back
swimsuit** (`racersuit`) is the fly-back swimsuit in three colours: a black middle
front that narrows at the waist, silver sides with a blue tape over each seam, a
black panel round each hip, a silver seat with black tape up its middle, and a black
yoke. The straps are silver in front and black behind.

### Three more one-piece suits

The **halter bodysuit** (black wet-look vinyl) is a high-cut brief joined by a
waist seam to two bodice halves. The halves meet at a point on the centre front,
plunge open above it, and each ends in a long tie; the ties knot in a bow at the
nape. The back is bare above a low back panel.

The **tailored jumpsuit** (camel chino twill) is a fitted long-sleeved bodice
with a pointed collar and wide straight legs, joined at the waist under a belt,
with a zip from the neckline to the hip. Its legs reuse the simple two-panel
trouser block, so it has no pockets, darts or pressed creases.

The **sequin jumpsuit** (green) has flared legs to a high waist, a midriff band,
and two bust pieces that cross to the opposite side of the neck, leaving a
keyhole between them; a neck band closes at the nape and the back is bare. It
comes with a new cloth, **sequin mesh**: discs in offset rows, each tilted its
own way so they glint separately.

### Slip dresses, a glossy sheath and two iridescent cloths

The **slip dress** block is two pieces, front and back, on thin rouleau straps,
with a low straight back. The **gold slip dress** (foil) and the **iridescent
pink dress** cross their straps over the back. The **side-strap dress**
(burgundy jersey) is seamed on one side only: the other stays open from underarm
to hem and is bridged by four short straps, the first right at its top under the arm.

The **glossy midi dress** is the qipao block as a plain black vinyl sheath: a V
neck, long close sleeves, no collar, a side zip. The **zip bodysuit** is the
long-sleeved swimsuit in red vinyl with a stand collar and a front zip. The
**holographic leggings** are the high-waisted leggings in holographic vinyl.

Two cloths are new. **Holographic vinyl** and **iridescent foil** carry a thin
clear film, and light reflected from its top and bottom interferes, so the
highlights take on colours that shift with the viewing angle (three.js
thin-film iridescence; on the vinyl the film thickness varies gently across the
cloth so one highlight splits into several colours).

### Skirts

One block makes six skirts: a fitted yoke band from the waist, and below it a
skirt that flares away from the body. The flare is extra cloth, which cannot
hang flat, so each skirt deals with it differently:

- **Iridescent flared skirt** and **silver flared skirt**: the hem falls into
  soft waves. Both yokes dip to a V at the centre front.
- **Pleated leather skirt** and **tennis skirt**: the skirt is pressed into knife
  pleats that open towards the hem (30 wide pleats in faux leather, 56 narrow
  ones in white tricot).
- **Tiered polka-dot skirt**: two gathered ruffles, the upper overlapping the
  lower, under a shirred waistband.
- **Gold mesh skirt**: no yoke. A straight panel of metal mesh hangs low from a
  chain that rests on the hips. The chain's ends link to the two top corners of
  the front, and a short chain drops from its middle to the centre of the back.
  The top edge is highest at those three points and sags between them, deepest
  over each hip.

The pleats and gathers are drawn as folds in the surface. The flat pattern is
unrolled from that surface, so it shows roughly how much wider the skirt piece
is than the yoke, but not the true depth of a pressed pleat (a real knife-pleated
strip is about three times the finished width).

The **harlequin mesh dress** is the slip dress in gold metal mesh with a new
black-diamond print, crossed chain straps and a hem cut
in points. The fringe that hangs below the points on the real dress is not
modelled.

### Tops

Three tops open down the centre front and share one block of two fronts and a
back:

- **Zip tube top** (black vinyl): a strapless band with an exposed zip and a
  hem that dips to a point. Elastic in both edges holds it up.
- **Leather zip vest** (faux leather): sleeveless, with shoulder seams, a stand
  collar and a zip.
- **Red snap shirt** (vinyl): the same body cut to the hip, with a fold-over
  collar and six snap fasteners. The line has no snap press, so the snaps are
  shown at the button station.

The **glossy crop top** is separate: a scoop-necked front, a racer back that
narrows to a tongue between the shoulder blades, wide straps over the
shoulders to the top of the tongue, and an elastic band round the hem.

The **striped bikini** is the bikini in a new pastel rainbow stripe print with
string-thin sides, and the **glossy blue shorts** are the knit hot shorts in
glossy tricot.

### White halter dress and pearl racer swimsuit

The **white halter dress** (linen) has a square bib front that narrows from the
waist to the chest. A band of eyelet trim runs up each slanting edge of the bib
and on round the neck, and that band is what holds the bodice up; the back is
bare to the waist and edged with the same trim. Below is a long A-line skirt
with two bands of eyelet. A new **eyelet** print draws the punched holes; the
skirt bands are laid on top, not let in, so they are not see-through.

The **pearl racer swimsuit** (`pearlracer`) is the fly-back swimsuit with its back
in four parts a side (`splitBack`): a zebra seat, the pearl cloth of the front round
the sides, a gold band over the opening and a zebra yoke that the zebra straps go
on from. The front has a deep scoop, two small studs beside it, and a scroll of gold
sequins on each side of the chest. The scroll is drawn
from strokes (`SF.scrollMotif`): a print gives the rows of sequins that follow each
stroke, and a mask (`mask` on a piece, an alpha map) cuts the piece out along the
motif, whatever cloth it is given. It is bought ready made and sewn on by hand.

### More swimwear

The **ruched blue bikini** has underwired half cups on thin shoulder straps
(not triangles on neck ties), a loop of cloth pinching the join between the
cups, and a small bottom with string-thin sides. The cups are gathered into
folds across, and the bottom front into folds lengthwise; both are drawn as
ripples in the surface.

The **white bikini bottom** is a high-cut bottom on its own, with a gusset
lining, in a new **crinkle swim cloth** (a knit that puckers like seersucker).

The **iridescent high-neck swimsuit** is the long-sleeved swimsuit without its
sleeves: a stand collar, a back zip, high-cut legs. Its cloth, **holographic
lycra**, is metallic and iridescent but lies smooth, so the colours run in
broad bands instead of the crumpled glints of the foil cloths.

### Monokinis

A monokini is a one-piece cut away at the sides. The front is two halves: each
is a cup that narrows to a strip at the waist and widens again into the bottom
front, and the halves are seamed together below the bust. The back is only a
bottom back. Front and back are sewn to each other at the crotch and nowhere
else; a short chain over each hip joins them, and thin straps run from the
cups over the shoulders and straight down to the top of the back.

- **White chain monokini**: white tricot. Its front is a V: a narrow strip
  rises from the crotch to a point, splits into two bands that run up and out
  to the sides of the bust with the belly bare between, and each band becomes
  a cup whose lower edge climbs back to a ring in the middle. Strings from the
  cups tie in a bow behind the neck. One gold chain, fixed only to the two top
  corners of the back, passes round the front over the point of the V.
- **Red keyhole monokini**: red foil, an oval opening below the bust, a small
  bow over the join, and chain for the shoulder straps as well.

The **pink vinyl dress** is the tight mini dress in pink wet-look vinyl with
wide straps and a scoop neck.

**The Dress** is the dress from the 2015 photo that people saw either as blue
and black or as white and gold. As made it is royal blue with black lace: a
tight sheath with lace bands stitched round it (at the top edge, under the
bust, a wide one at the waist, then evenly down to the hem) and lace straps.
Its default cloth, *jersey, as the 2015 photo showed it*, is a demonstration
and not a real fibre: the side the lamp falls on takes the colours the
overexposed photo gave (blue-white and golden brown), the shaded side keeps
the true ones, so turning the figure shows both readings at once. Pick cotton
jersey on Customize to see the dress as it was made. The real colour shift
came from the camera and from how the eye discounts the light, not from the
cloth. Simplified: the narrow overlapping tiers between the bands are a print
on plain panels, and the sheer yoke over the shoulders is left out.

### Three more swimsuits

- **One-sleeve snake swimsuit**: the long-sleeve swimsuit with only the right
  sleeve. On the sleeve side the neck hole ends half way out along the
  shoulder, so the top of the shoulder beside the neck is bare; on the bare
  side there is no shoulder at all: the top edge slants from the neckline down
  to the underarm, front and back, and a thin strap runs over the shoulder.
  Its print, *snake skin*, is a lattice of small scales, each one flat colour,
  carrying a large dark pattern of saddles and blotches that is the same on
  both sides of a centre line; the pattern's edges are stepped along the scales.
- **Laser-cut swimsuit**: the strap swimsuit in black, with a front panel in a
  *laser-cut leaves* print: pairs of leaf-shaped holes along the lines of a
  diamond lattice, drawn in the mannequin's colour. Simplified: the holes are a
  regular lattice rather than the original's vines, and the notch at the centre
  of the neckline is left out.
- **Two-cats swimsuit**: a sleeveless scoop-neck swimsuit whose front carries a
  *placement print*: one picture across the whole piece, built like a yin-yang.
  The left half is dark and the right half white, and each swells into a round
  cat's head on the other's side. Turn the picture half round and it is the
  same picture with the two colours exchanged. The back carries a second
  picture with the same property: two cats curled head to tail in a disc, dark
  below and white above inside it, and the other way up outside it. A placement print is
  the only print here that is not designed to repeat; chosen for any other piece
  on Customize it is tiled like the rest, and the picture is cut at the tile edges.

### Seven cut-away swimsuits

Four are the monokini (two front halves, a bottom back, no side seams) with new
options:

- **Gold lace-up monokini**: gold foil, the neckline open right down to the
  waist and laced across with a cream cord tied in a bow; cream neck ties and
  hip ties. The cream binding round every edge of the original is only the
  colour of the stitching here.
- **Olive ring monokini**: a narrow strip from under the bust down to the
  bottom, triangle cups on halter ties, a thin tie round the back, and a metal
  ring at each hip that the hip ties run from. The back is a full bottom, not
  the original's string.
- **Black two-keyhole monokini**: two openings one above the other down the
  centre front, a clasp at each join, hip ties and a band across the back.
- **Black and leopard monokini**: one opening under a ring; each front half is
  one fabric above the ring and the other below it, turn about. The lower parts
  are drawn as a second layer over a full-length half, not as separately cut
  pieces with a seam.

Three are not the same on both sides, and are built from flat panels and bands
laid on the body over an ordinary bikini bottom (`panelsuit`):

- **Three-colour one-shoulder swimsuit**: a blue one-shoulder top, a yellow
  panel slanting from the same shoulder over the other breast, a yellow band
  round the waist on a slant, and a pink bottom with a side tie. The slit the
  original leaves open between the two panels is not cut.
- **Black one-shoulder swimsuit**: a bandeau in crinkle cloth, a panel draped
  from one shoulder, and one slanting strap from an ornament at the centre down
  to a second ornament at the opposite hip.
- **Cross-halter three-colour swimsuit**: a red and a purple panel that cross
  over the chest and tie behind the neck, on a wide pink band with a clasp at
  the back, and two pink sashes from the band to a loop at the top of a
  high-waisted red bottom. The underwires and the small opening in the bottom
  are left out.

For these three the joins are shown as stitching and bartacks only; their seam
lengths are not checked against each other the way the other garments' are.

### Nine more swimsuits

Six are existing shapes with a new print or trim:

- **Colour-band swimsuit**: the sleeveless scoop-neck suit with a placement
  print of pink, green and black bands, two of them on a slant, front and back.
  On the original these are separately cut panels seamed together; here they
  are one printed piece.
- **Hourglass-stripe swimsuit**: a placement print of black stripes drawn in at
  the waist and fanning out above and below.
- **Sequin swimsuit with chains**: sequin mesh, with three lengths of gold
  chain hung in swags across one side of the front. The original's two-tone
  front is one colour here.
- **Plaid boy-leg swimsuit**: the strap swimsuit with a low back in a *window
  plaid* of thin and thick bars. The leg is cut low but has no short legs.
- **Holographic swimsuit with neon straps**: iridescent foil, a deep neckline,
  neon straps, and a wide neon binding round the neck, armholes and leg
  openings. The binding is drawn as separate strips lying on the suit along
  each edge, not as a strip folded over the edge.
- **Cherry swimsuit**: a *cherries* print on pale blue, wide straps and a red
  drawstring bow at the neckline. A ruffle runs round each leg opening: a
  strip of the suit cloth cut 1.8 times as long as the edge, roll-hemmed and
  gathered on, drawn standing off the suit in small waves. The gathered bust
  is left out.

Three are cut-away shapes:
- **Two-tone ring monokini**: a cream halter top, open to the waist, meeting a
  brown bottom at a ring; a band ties across the back. The lower fronts are a
  second layer in the other colour, as on the black and leopard one.
- **Dark snake keyhole monokini**: a new cloth, *iridescent snake-embossed
  lycra* in the print *night-blue scales*, one opening under the bust, hip ties and
  a band across the back. Its scales, and those of the snake-skin jacket's
  *scale-embossed leather*, are `SF.snakeSkin`: about 900 rounded scales to a 24 cm
  tile, small ones in slanting rows growing to belts of large ones, each with its
  own size and tone, nearly flat with a thin groove round it. The ruffles on the straps and
  under the bust are left out.
- **Blue cross-wrap swimsuit** (its own builder, rebuilt from the references):
  two wide halves that start at the sides of the bust, cross over the upper
  chest and narrow into straps. Each strap goes over the far shoulder and
  straight back across the bare back to its own half's outer corner, so the
  straps cross on the back as well. The bottom is cut high, and its sides
  rise in two narrow points that join the top's outer corners, with no strap
  between them, so the belly and the small of the back are bare. The
  reference's metal clasp and the cut-out under it are left out.

### Twelve more, mostly variations

Two use a new **halter top** builder (a front narrowing from the side seams up
to the base of the neck, a band or tie round the back, ties knotted at the
nape):

- **White mesh-strip halter top**: white, with one strip of open mesh down
  the centre front; a slider sets the strip's width. The original's straps run
  to a racer back; here they tie at the nape. (The *ladder* print of lines of
  small slots that it first used is still in the print list.)
- **Brown gathered halter top**: gathered into the neck, with only a thin tie
  round the back.

The rest are options on existing builders:

- **Black bodysuit with a sheer V** (long-sleeve swimsuit without its sleeves;
  `cutIn`: the armhole runs straight up, well inside the arm, to a short shoulder
  seam, and its edges are elasticated and coverstitched; the neck opening is half an
  oval in front and half an oval behind, running straight back over the shoulders).
  The front is cut as three
  pieces (`vPanel`): a centre V of fine mesh from the neck to the crotch (its width
  at both ends is a fit setting) and a side front on each side of it, so each can
  have its own cloth. A shiny black elastic ribbon (*Ribbon width*, 0 for none),
  cut straight, is sewn down each side of the V, 7 mm outside its seam. The gusset
  lining is cut short so that it does not show through the mesh.
  The other sleeveless suits built on the long-sleeve swimsuit (two-cats, colour-band,
  hourglass, sequin with chains, iridescent high-neck, pink racer, waistcoat) have the
  same armhole and neck opening.
- **Black cross-halter dress** (plunge halter dress): each bodice half crosses
  over the chest to the other side of the neck, leaving an opening below the
  crossing.
- **Pink glossy racer swimsuit** (sleeveless high-neck swimsuit with a back
  zip, in pink glossy tricot).
- **Bronze shimmer long-sleeve bodysuit** (long-sleeve swimsuit with the scooped neck
  opening of the sleeveless suits, `neckOut`): new cloth *holographic dot lycra* with
  the new print *holographic foil dots*. Thousands of tiny gold foil dots on a dark
  knit, embossed with one stamp 4 cm square that repeats edge to edge: nested
  chevrons of small facets (`SF.holoFacet`), each tilted its own way and the same in
  every repeat, so columns of bright Vs light up where the cloth faces the light.
- **Floral sequin romper** (`sequinromper`, on the catsuit with short legs): the
  opening at the front runs straight down from a choker and curves in to a point,
  drawn as it is seen head-on; the bodice front is two halves joined below it.
  A zip runs up the back between its two halves, from the waist to the top of the choker. The
  edges of the opening and the wrists are bound in stretch satin. New cloth *sequin mesh, in
  rows* and new print *embroidered flowers*: poppies, cream flowers and swallow-tailed
  teal leaves in satin stitch, which cover the cloth's own texture. The belt is left out.
- **Red vinyl unitard** and **navy and yellow swim unitard** (catsuit without
  sleeves or collar, legs to mid-thigh): the second has a yellow yoke as a
  placement print; its white side stripes barely show. Both have an oval
  neckline seen head-on and armholes cut in to narrow straps (`ringNeck`,
  `cutArm`, `tankFill`); the straps of the pattern are laid flat by their true
  lengths.
- **Gold ring keyhole monokini** (monokini whose tall cups stay apart: their inner edges run side by side down into the opening, an open metal ring sits in the gap, and a lace knotted to each side of it runs round the body to a bow at the back; each front half is cut in two at the ring, so the two cups and the two lower fronts can each take their own fabric; front and back narrow to the hip and meet there in a side seam a couple of centimetres long).
- **Black zip sports romper** (catsuit with short legs and short sleeves, a
  front zip from the collar to the waist seam, and a stand collar): each front leg
  is cut as a centre panel and an outer panel along one bowed curve from the
  side seam, a hand's width under the waist, in and down to the crotch, so the four panels can each take their own fabric.
- **Waistcoat swimsuit** (sleeveless high-neck swimsuit): the waistcoat, shirt
  front, tie and buttons are one placement print on the front, under a white
  stand collar.


### A sheer mesh top

From the `shirt/green` reference: the **Teal mesh top with bandeau**, a
long-sleeved, hip-length top with a mock neck and cuffs that flare a little,
in a new cloth, *Stretch mesh (sheer)*. It is the first cloth drawn half
see-through, so the figure and the opaque bandeau worn under the top show
through it. The bandeau is a separate tube, not sewn to the top. Not made:
the rippled lettuce edge at hem and cuffs (drawn plain), and the neck chain.
Where the sleeve heads overlap the body of the top, the double layer of
sheer cloth shows as a darker patch at each shoulder.

### A lamé shirt, a mesh T-shirt, harem trousers and denim micro shorts

Four garments from the `shirt/goldleopard`, `shirt/meshtshirt`,
`pants/haremblackshiny` and `shorts/jeanshortsspandex` references, each on a
builder the page already had:

- the **Gold leopard satin shirt** is the shirt in a new cloth, metallic satin
  (lamé), with the leopard print on a gold ground;
- the **Iridescent mesh T-shirt with bandeau** is a loose, hip-length tee in a
  new sheer cloth whose colour slides from violet to blue, with elbow-length
  sleeves and a flat black rib round the neck. A black bandeau is worn under
  it (the photo shows a triangle top; the page has no triangle top that goes
  under another garment);
- the **Black wet-look harem trousers** are the balloon trousers without their
  pockets and drawstring, in black vinyl, with an elastic waistband on the
  natural waist and the legs drawn in at the ankle;
- the **Blue stretch-denim micro shorts with a heart** are low-rise jean
  shorts with two tack buttons, leg hems bound in light blue rib, and an
  iron-on rhinestone heart on the right back pocket. The brand lettering and
  the silver tab on the photo's waistband are left out.

### A holographic skirt, top and shorts

From the `skirt/holographic`, `top/metallic` and `shorts/metallic`
references:

- the **Clear holographic circle skirt** is the flared skirt on a narrow
  waistband, in a new cloth: a see-through film with a holographic sheen;
- the **Holographic mock-neck crop top** is the sleeveless vest made to pull
  on: a one-piece front, a closed mock neck and no zip, sewn on the overlock
  and coverstitch, in silver holographic lycra;
- the **Holographic drawstring shorts** are loose shorts in the same lycra,
  with an elastic waistband, a drawstring and a hem that rises at the side.
  The notch in the photo's side hem is not cut.

### An exposed-seam crop tee

From the `top/green` reference: the **Green exposed-seam crop tee**, a short
cap-sleeved top in sage rib jersey whose front hem dips to a point. Its panel
seams are sewn wrong sides together, so the overlocked edges show on the
outside in a tan contrast thread: one down the centre and one curving from
each shoulder to the hem, front and back. Front and back are each cut as four
panels along those seams, so all eight can take their own cloth. The rippled
lettuce edges are drawn plain. The cloth is plain jersey; the rib
texture is not drawn.

### Four coats

From the `coat` reference folders, all on the uniform form of the sheath
builder, which gained a zip that can stop part-way, one or two columns of any
number of buttons, a collar that closes, and a hood worn up.

- **Long black vinyl coat**: ankle length and flared, a stand collar, a zip
  from the neck down past the hip. Two of the reference folders show this coat.
  One has two stitched panels on the chest, a longer zip and a fuller skirt: the
  *Chest*, *End of the zip* and *Flare* settings make it.
- **Long black buttoned coat**: matte, nearly floor length, a closed stand
  collar and thirteen small buttons from the neck to the hip.
- **Double-breasted vinyl coat**: mid-thigh, two columns of four metal buttons.
- **Clear raincoat**: knee length in a new see-through cloth, *Clear PVC
  film*, with a hood worn up, two columns of dark buttons and a dark belt.

Not made: lapels and fold-down collars (every coat has the stand collar or the
hood), the front opening below the zip or the buttons (the front is one
piece), princess seams, pocket flaps, cuffs straps, the dark piping along the
raincoat's edges, and gloves. The long coats flare less than the references:
each front and back is one piece, and a fuller one would not fit the 150 cm
cloth on the largest figure.

### Four prison uniforms

From the `uniform/prisoner1` to `prisoner4` reference folders, with two new
prints: *Broad bands, across* and *Ticking stripes, lengthwise*.

- **Orange prison coverall**: the tailored jumpsuit without its belt, cut
  loose, with a collar and a front zip. The references close with buttons or
  snaps and some have short sleeves.
- **Black-and-white striped jacket and trousers**: a loose buttoned jacket
  over loose pull-on trousers, both in broad bands across.
- **Blue ticking-stripe jacket and trousers**: the same two pieces in blue and
  white stripes running lengthwise. The reference is a museum piece with a
  number patch on the chest; the patch is not made.
- **Striped prison dress**: calf length with long sleeves and nine buttons
  down the front, in broad bands, after a 1920s photograph.

The jackets and the dress have the stand collar, not the fold-down collars of
the references, and no pockets.

### Four uniforms

From four reference folders of uniforms. The sheath builder (the qipao) got
a uniform form: long sleeves, a closure down the centre front (a zip, a
hidden placket or a buttoned placket) and trims.

- **Navy crew suit**: the catsuit in matte navy jersey with a stand collar.
  Its zip is on the back only, from the collar to a hand's width below the
  waist, and the crotch is closed with a small diamond gusset. The reference's
  chest wing and sleeve badge are left out.
- **Grey crew jacket and trousers**: the first two-piece outfit. A
  hip-length jacket with a stand collar, a dark collar lining that shows as a
  rim, a hidden placket, two stitched chest panels and shoulder pads (a slider sets
  their thickness), over slim pull-on
  trousers (the leggings pattern with more ease, not tailored trousers).
- **White belted uniform dress**: a short sheath with a front zip, wide dark
  shoulder straps, two name tapes and a separate belt with a buckle.
- **White officer coat dress**: a flared skirt (a slider sets the flare), a
  buttoned placket with four dark buttons, epaulettes, one name tape and a
  red sleeve badge.

Not made: boots, gloves, holsters and the knee guards (shoes and props are
not garments here), raglan seams on the navy suit, and the lettering on tapes and badges.

### Two wide trousers

Both sit low on the hips under an elastic waistband, and both have a *Leg
width* slider (the measure round one leg).

- **Balloon cargo trousers**: olive poplin, very wide from the crotch down and
  drawn in again at the hem, with a drawstring and a big patch pocket on the
  outside of each thigh. Simplified: the back pocket and the fly are left out,
  and the hem's elastic is not a separate piece.
- **Grey wide-leg sweatpants**: grey mélange jersey, opening out from the
  crotch to a wide straight leg that reaches the floor.

### Two more dresses

- **Brown plunge halter dress**: a close mini skirt up to a seam under the
  bust, and above it two gathered bodice halves that meet only at that seam,
  part into a deep V and narrow into ties knotted in a bow behind the neck,
  with the ends hanging down the bare back. The gathers are drawn as fine folds
  fanning up from the seam. Simplified: the back zip is laid on a one-piece
  skirt back.
- **Black sequin bell-sleeve dress**: the long-sleeved sheath in black sequin
  mesh, with a wide shallow neck, a back scooped out almost to the waist, and
  sleeves that flare from the elbow to the wrist.

### Bodysuits

- **Black zip keyhole bodysuit**: black vinyl, high neck, no sleeves. It is the
  cut-out swimsuit with one oval opening over the belly instead of three, and a
  zip from the neck down to the top of the opening.
- **Sequin bustier bodysuit**: the monokini in sequin mesh with black trim:
  black straps, hip ties, a tie across the back, a narrow black belt right
  round the waist, and a sheer black net back. The cups' black binding and
  boning lines are not drawn.
- **Red foil and mesh bodysuit**: red foil with a red binding round every edge
  and a sheer red net back. The front's sheer insets are a placement print
  (*mesh insets*) on the foil, so they are not really see-through, and the
  strap harness over the bust is left out.
- **Heart-lace halter teddy**: black net with embroidered red hearts (a new
  *heart lace* print), open to the waist, on red halter ties, with red hip ties
  and a red back. The scalloped lace edge and the small diamond opening below
  the waist are left out.
- **Pink net romper**: the catsuit cut short in the leg, in hosiery net with a
  new *diamond net* print. It has the catsuit's high neck, not the original's
  scoop, and one net all over, where the original has rows of round holes
  across the chest.

### Three bodysuits with something at the back

From the `bodysuit/back-cutout`, `bodysuit/back-mesh-front-zipper` and
`bodysuit/chemical_reaction` references:

- **Black open-back bodysuit** (`openback`): the long-sleeve swimsuit with a
  stand collar, in a new cloth, *Matt coated stretch*. A tall opening runs down
  the spine from the collar to above the waist; the collar bridges its top and
  closes with one button at the nape. Sliders set the opening's width and how
  far down it goes. The back is two halves with a seam below the opening, which
  the photos do not clearly show. The creases in the cloth are not modelled.
- **Purple zip bodysuit with mesh** (`meshzip`): drafted in quarters. In front
  a centre panel in a new cloth, *Dot-foil lycra*, between side panels of real
  see-through mesh; at the back mesh down the middle between two side panels in
  the foil. Four wide bands run from the stand collar to the underarms, with
  black elastic showing inside the back ones; legs and underarms are bound in
  black, and the crotch is lined in black. The zip is concealed, from the collar
  to below the hip. The armhole bands are separate from the panels, so each
  kind of panel can take its own fabric.
- **Oil-film fly-back swimsuit** (`oilracer`): the swimsuit's front with a round
  scoop, and a new back: two wide straps slant in to a small yoke between the
  shoulder blades, and below it one round opening takes up the whole back down
  to the waist. Its print, *Oil-film bloom*, is a height field read as a film's
  thickness (violet, olive, green, blue), on a new cloth, *Thin-film lycra*.

### Five swimsuits: python, two zips, and two in white

From the `bodysuit/snake-gold`, `zipper`, `white-cross` and `white2`
references. The first three are one construction, a tank suit with wide straps
and a real binding strip on every edge:

- **Python swimsuit with gold binding** (`pythongold`): a round neck, a square
  back, the legs cut up to the waist and the seat cut away to a strip. New print
  *Python*: dark-rimmed saddles in rows, every edge of them stepped along a
  lattice of small scales. The back is two halves.
- **Gold zip swimsuit with black binding** (`zipgold`) and **silver zip
  swimsuit** (`zipsilver`): a black zip from the neck nearly to the crotch,
  between two topstitched facings. A slider sets how far down the zip is pulled;
  above the slider the front falls open. The gold one (new cloth *Smooth foil
  lycra*) has a round neck; the silver one (*Pearl-foil lycra*) runs in to the
  zip in a V and is cut higher in the leg. No photo shows the silver one's back,
  so its depth is a guess.
- **White lace-up swimsuit, crossed straps** (`crosslace`): a deep, narrow V with
  a cord laced across it, metal tips on its ends, thin straps that cross on the
  back, run through a loop at each inner corner of the back and are tied in a
  bow over a half-moon opening. Front and back are two halves each; the photos
  show no seam down the middle, so none is drawn.
- **White swimsuit with mesh insets** (`meshinset`): gathered cups with a strip of
  see-through mesh along the neck and one along the armhole, a plain band under
  the bust, a strip of mesh below it and mesh at both sides. At the back a narrow
  band with a ruched clasp, two straps and a bar between them. The mesh is a net
  of diamonds; the original's cells are six-sided.

### Six tops

Six tops after the owner's reference photos.

- **White cable-knit halter top** (`cablehalter`): two cups that meet in the
  middle of a fitted band, with a puckered, elasticated binding along the neck,
  the armholes and the back. The seam under the cups dips under each breast. The
  cloth is a new one, a knit with wavy ridges and thin cables (*cable*).
- **White gathered halter top** (`gatherhalter`): the same cut in a smooth glossy
  knit, with a V right down to the band and the cups gathered at top and bottom.
  On both, a slider takes the neckline from a V to a scoop. The photos show only
  the front; the backs are a guess.
- **White crossed halter top** (`crosstop`): each half crosses over the chest to
  the other side of the neck and carries on as a band behind it. A keyhole stays
  open below the crossing, and the band under it is ruched at the sides.
- **Grey cap-sleeve T-shirt** (`greytee`, `captee`): a close T-shirt with a
  crew neck and a narrow neck band, armholes cut in to the shoulder's end, and
  short set-in sleeves whose hem rises on the outside. The sleeve (`capSleeve`)
  is laid on the skin's own rounded shoulder (`SF.shoulderField`) in whatever
  pose the arm is in, so it has no corner at the top; with the arm forward the
  armhole is drawn in round the root of the arm. The piece ids are `capL` and
  `capR`, not `sleeve…`, so the skin of the armpit stays as it is with bare
  arms. New print *fine heather*. On the large woman, with the arms forward, a
  small opening is left at the front of the armhole.
- **Mink cropped cardigan** (`cardigan`): the T-shirt's neckline and armholes in
  fine rib, with the close sleeve carried on to the wrist as a tube (`long` in
  `capSleeve`), a button band, a ribbed neck band and a deep ribbed welt in three
  pieces. It is drawn buttoned to the neck.
- **Blue denim overalls** (`overalls`): the jeans with wide legs, without
  waistband or fly, a front band, a bib with a pocket and a back in two halves
  that part between the shoulder blades (`wideStrap` for the straps). The
  buckles are drawn as plain rings.
- **Gold-brown see-through halter dress** (`sheerhalter`, new cloth *shimmering
  voile*): close at its edges, hanging in folds from the bust; a keyhole and a
  bow (`tapeBow`), cords round the neck and down the back. The bikini under it in
  the photos is left out.
- **Grey check tiered dress** (`tierdress`, new prints *small plaid* and *ladder
  lace*): five gathered tiers, a shirred waist drawn as rows of puffs, and puff
  sleeves (`puffSleeve`) whose upper edge is the side of the neckline. A piece
  gathered on both sides is drawn flat by its own rule (`flatPart`).
- **Black cherry off-shoulder dress** (`bardotdress`, new cloth *chiffon*, new print
  *dark cherries, scattered*): close to the knee, then a flounce with a slanting
  hem. The ruffles follow the outline of the body and both upper arms
  (`armsHull`); with an arm lifted the cloth lies round its root.
- **White wrap-front tee** (`wraptee`): short sleeves, a yoke that comes over the
  shoulder to the front, and a wide, deep neckline whose right side crosses over
  the left under the bust. The photo ends there; the length is a guess (slider).
- **White halter top, wide bands** (`bandhalter`): a wide band round the neck
  opening, mitred in the middle, and one along each armhole, which end together
  in the strap behind the neck. The back is a guess.
- **Pink bralette, lace back** (`lacebralette`): a plain front, cut in at the
  armholes; the back is two panels of flower lace (a new print, *guipure*) with
  a tall opening between them, a button at the nape and a hook-and-eye band.

The neck ties lie on the surface between shoulder and neck and turn with it.
Where gathers end in a seam the folds are drawn only on the panel, not on the
tie that takes them up. The fronts of the wide-band halter and the bralette are
drafted in two halves; that seam is not in the photos and is not drawn.

### Corset with wings, two red dresses, a bomber and a satin shirt

After the owner's reference photos.

- **Holographic corset with wings** (`wingcorset`): ten boned panels, a zip in
  front and lacing down an open back, in *crinkled holographic foil* (new
  cloth). Two wired wings stand out from each hip and two rise from each
  shoulder. The hip wings do not know about the arms.
- **Red vinyl halter skater dress** (`skaterred`): two gathered halves that part
  into a V, a smooth midriff, and a flared skirt from a dropped waist; the back
  is bare.
- **Red one-shoulder cut-out dress** (`cutdress`): cut away over the belly, the
  left side and the back, so top and skirt meet only at the right side; an
  opening over the chest with a band and a slide, and a string round the waist.
- **Teal-violet cropped bomber** (`bomber`): a stand collar, a zip, and shirred
  elastic at the hem and wrists, in *two-colour foil taffeta* (new cloth, teal
  seen square on and violet at a slant).
- **Mint satin shirt, painted flowers** (`satinshirt`): *glossy satin* (new),
  printed to shape front and back, with sheer sleeves and a dense flower print
  on collar and cuffs. The flowers are drawn in code, after the photos' lilies,
  roses and carnations.

### Two mini dresses

After the owner's reference photos.

- **Black ruched mini, wired keyhole** (`keyholemini`): strapless, ruched down
  both side seams and along a keyhole that plunges nearly to the waist; a wire
  in its edge ends in a metal ball at each point.
- **White draped halter mini** (`drapehalter`): two fronts that lap below the
  waist and part in a deep V up to a band round the neck, a low scooped back,
  and a bodice that blouses over a hip seam above a close, ruched skirt.

### Tulle skirt and snake leggings

After the owner's reference photos.

- **Dusty-pink tulle skirt, frilled hem** (`tutu`): a wide elastic waistband,
  three gathered tiers of *soft tulle* (new cloth) and four rows of frills at
  the hem, over an underskirt with two more rows that hold it out. Every tier
  and frill is a straight strip, gathered on to the edge above it. Sliders for
  the length, and for how far the skirt stands out. It does not know about the
  arms: hung straight down, they go through it.
- **Dark python foil leggings** (`snakeleggings`): high-waisted, with a wide
  plain waistband, in *snake-pressed foil jersey* (new cloth, with a relief of
  irregular scales and belts of large rounded ones under a glossy film) and the
  print *dark python, gold edges* (new): brown patches on black, with thin bronze
  lines, triangles and eyes drawn by hand after the photo.

### Two two-piece sets and a knit dress

After the owner's reference photos, without the print and the lettering on them.

- **White rib set, lace and hearts** (`heartset`): bra and brief in a fine rib
  (new cloth, *finerib*), every edge bound in stretch lace (pink or lilac). Two
  rounded openings down the middle of the bra, bridged by three straps with a
  metal heart on each. The brief is a panel in front and one behind, on two
  straps over each hip. Only fronts are in the photos: the backs are guesses.
- **Silver two-piece, high neck** (`neckset`): a short top with a tall neck band
  and armholes cut away to the neck, and a brief that dips in front and rises
  over the hips, in silver *metallic lycra* (new cloth). The back of the top is a guess.
- **White knit dress, mock neck** (`knitdress`): a close dress in a chunky
  *stocking stitch* (new cloth), sleeveless with the armholes cut well in, straight down from the hip. The
  picture ends at the waist: the skirt and its length are a guess (slider).

### Two ladder-back catsuits and silver leggings

After the owner's reference photos.

- **Black catsuit, ladder back** (`ladderjersey`): black jersey, long sleeves and
  a scoop neck. The back is open from the neck to the waist and bridged by five
  straps (sliders for how many, how wide, and how wide the opening is). Sleeves
  and legs are cut long and lie in folds at wrists and ankles.
- **Wet-look catsuit, ladder back** (`ladderwet`): wide shoulder straps, a low
  neck, a seam down the front; two straps across the shoulder blades and three
  below, and a short concealed zip under the opening. Its check is "unverified",
  because no opening is drafted for the zip.
- **Speckled silver leggings** (`silverleggings`): a dark jersey with a silver
  foil broken into specks (new cloth, *crackfoil*), a narrow elastic casing at
  the top and folds round the ankles.

Bodice and legs of the catsuits are cut apart and joined at the waist; the photos
show no seam there, so it is not drawn, and neither is the centre front seam of
the jersey one. Close-cut full-length legs have about two mesh rows to a
centimetre, or the cloth gapes where the legs part.

### Hosiery

**Fishnet tights** and **lace stockings** are one tube of **hosiery net** per
leg, worn skin-tight. The net is mostly holes, so the cloth is drawn as dark
strands on the mannequin's own colour. The tights go up to a narrow waist
elastic and come in four mesh sizes (a *Mesh size* choice: large, medium,
small, micro); the two legs are joined front and back through the crotch. The
stockings are hold-ups in a floral lace net, ending on the thigh under a wide
band of lace (sliders for where the top sits and how wide the band is).
Simplified: the foot of the stocking is not a pattern piece. Each leg piece
ends at the ankle and the figure's foot is shown in the same cloth, so shoes go
on over it. Real sheer tights are knitted as seamless tubes; net and lace are
made flat and seamed, which is what the operations show, with the seam down
the inside of the leg (often it is at the back). The lace top's scalloped edge
and its silicone grip are only described in the step's note.

### Hazmat suit

A loose one-piece coverall in yellow coated cloth: bodice and legs joined at an
elasticated waist, a front zip, and a hood worn up that is open only round the
face. A ready-made respirator (face piece, visor, two filters) is worn with it;
like the shoes, it is not cut or sewn. The notes explain that the stitched
seams of a real suit are then sealed with welded tape.

## Shoes

A Shoes row in the header puts ready-made shoes on the full figure: flip-flops,
platform heels, knee boots, leopard over-the-knee boots, green hazmat boots,
yellow platform knee boots (block heel, square toe, a white zip up the inside
of the leg), black Chelsea rain boots (ankle height, elastic gores at both
sides, a pull tab at the back), white split-toe ankle boots (a round heel and
a notched toe with a groove between the big toe and the rest), tall black
patrol boots (to below the knee, laced over the instep), black cap-toe shoes
(low, laced, a seam across the toe) or chunky
platform boots (or barefoot). They are not
part of the factory line: nothing is cut or sewn, and they stay on at every
stage, so garments can be tried with them. Each shoe sets the heel height the
foot is posed at and the thickness under it, and the figure stands that much
taller. The dress form has no feet and wears none. `&shoe=flipflops|heels|boots|otk|hazmat|yellowboots|rainboots|tabi|patrolboots|derby|engineer|pointed|wedge|chunky`. The brown wedge boots (`wedge`) are tall chestnut pull-on boots whose leather goes on down to the floor over a closed wedge; a piece of pale wood shows through a window on each side under the arch, which makes the wedge look like a high heel, with small nails round the window and along the bottom edge, a seam down each side, and a strip down the back with a white stitch at the top. The pointed ankle boots are chocolate brown, with a zip up the inside, a long pointed toe and a slim silver heel. The engineer boots are pull-on, with a straight mid-calf shaft, a stitched welt on a lug sole, a buckled strap over the instep and a small one at the top, and a curb chain hung from the instep strap round the back of the heel.

## The shoulders

From the shoulder tip the body's width runs in a straight slope up to the neck,
which rises steeply out of it, and the section there is an ellipse instead of
the torso's boxy one, so the top of the torso is a dome: round from the side
as well as from the front. The corner
at the shoulder point is rounded with a soft minimum. Sleeveless garments
(dress, swimsuit, bikini) are fitted to that shape. The dress and the swimsuit
end in a corner on the upper chest and on the shoulder blade, and a separate
strap, bartacked at each end, runs flat over the shoulder between them;
the shirt keeps a fuller envelope so its sleeve head clears the top of the arm.
The close sleeves of catsuits, long-sleeve swimsuits and the wrap tee are kept
outside the body as worn (`headOver`): where the tube of the arm would run inside
the shoulder, the sleeve lies on the bodice's own surface instead.

Where the arm leaves the torso the two are one shape with a rounded join, in any
pose (`parts/shared-01b-shoulder.js`): the skin is a smooth minimum of the
distance to the torso and the distance to the arm, and both meshes are moved on
to it and shaded by it. The join is widest where the two surfaces meet at a right
angle and closes to nothing where they face each other, so a hanging arm does not
grow on to the side. Cloth without a sleeve is lifted with the join. On a side
with a sleeve the plain shoulder is kept under it. The wider the chest, the
further down the arm the join lies.

## The lower body

Each side of the lower body is one surface: the thigh, whose ring opens out
into half of the hip section over the 6 cm above the crotch line. The inside of
each thigh swells in to the centre line just below the crotch, so the gap
between the legs ends in an arch and the crotch has length from front to back.
Legs swing out from the hip as rigid limbs for the stance; the swing fades out
over a few centimetres round the crotch, and the lift of the outer thigh is
spread down the leg so the hip does not fold into a ledge. Trousers and shorts
are drafted on the same construction with ease, and swimwear carries on under
the body: 10 cm of cloth from the front and from the back, down to where the
thighs part and then under, meet in the crotch seam. Above the crotch line the
strip where the two sides lie together starts from the front and back ends of
the crotch, so the lower belly and the cleft stay smooth, as on a shop mannequin.

Skirts, dresses and coats hang from the torso and know nothing about the
stance, so with the feet apart they are pushed out, level by level, to a band
stretched round both posed legs: over the thighs and straight across between
them. This is a geometric stand-in for cloth being pulled taut, not a cloth
simulation: a narrow skirt simply widens (in life it would stop the stride),
the flat pattern is unchanged, and feet can show under a floor-length hem.

## How the pieces are made

Nothing is drawn by hand. Each garment is a set of surfaces round the body (the
body plus ease, or a hanging or flared shell), and each pattern piece is a
four-sided region of one surface. The worn shape is that region in 3D; the flat
pattern is the same region unrolled: across, the arc length round the body from
the centre line; along, the height. Crotch curves, armholes and sleeve heads come
out of the measurements, and the texture is laid in flat coordinates so prints
follow the grain and mismatch at seams as real cloth does. Swimwear is cut 14 %
narrower than the body (negative ease).

## Machines

| Machine | Stitch (ISO 4915) | Used for |
|---|---|---|
| Single-needle lockstitch | 301 | topstitching, pockets, collars, zips, hems |
| Zigzag lockstitch | 304 | elastic on swimwear |
| Bartacker | 304 pattern | pocket corners, belt loops, ties |
| Buttonhole machine | 304 bead + knife | buttonholes |
| Button sewer | 101 | sewn buttons |
| Twin-needle feed-off-the-arm | 2 × 401 | lap-felled jeans seams |
| Overlock, 3- and 4-thread | 504, 514 | edge finishing, stretch seams |
| Safety stitch | 516 | side seams |
| Coverstitch | 406 | swimwear hems |

## What is simplified

A set-in sleeve's pattern piece ends at the armhole seam. At rest that seam lies
round the root of the arm, and the arm above it is buried in the shoulder. When
the arm swings forward or up, that buried part comes out ahead of the seam; a
real sleeve head and the stretched bodice cover it. Here a close layer of the
sleeve's cloth is kept over the shoulder and the top of the arm, following the
skin's own shape there (the figure's shoulder swells past the arm's plain
radius over the deltoid), and a patch of the same cloth closes the armhole
under the bodice. So no skin shows there. None of this is a pattern piece or
appears on the cutting table.

Machine timing is schematic and slowed; thread is drawn thick. There is no cloth
physics, no darts, facings or linings, and the sleeve head has more ease than a
real pattern. On very short, close-cut legs the back inside-leg edge is up to
2 cm longer than the front one and is eased on to it. The turn-up cuff of the
jean shorts is a separate band (on real cut-offs it is the leg rolled up). Near
the crotch the worn cloth lies closer to the body than the drafted pattern
allows for. Fabric changes the look, not the construction: an unsuitable cloth
gets a note.

More that is simplified or left out (this list used to be a panel on the
Finished page):

- Machine timing is schematic and slowed down; real machines make 4,000–8,000 stitches a minute. Thread is drawn much thicker than life.
- There is no cloth physics. Garments are smooth surfaces fitted round the form, so there are no folds or drape.
- Pattern pieces are unrolled from the form, not graded industry blocks. There are no darts, facings, linings or interfacing, and the sleeve head has more ease than a real pattern.
- Left out: pocket bags, fly facings, rivets, labels, pressing and inspection. Buttons and zips are sewn but simplified.
- Assembly is shown on the form. In a factory each operation is done flat at its machine and bundles move between operators.
- Fabric changes the look only. The construction is fixed per garment, so an unsuitable cloth gets a note, not a different set of machines.
- The weave of each cloth is drawn enlarged. Zebra and leopard prints come from the zebra-pattern and leopard-pattern pages of this lab.
- A real marker nests many garments and sizes to reach 80–90 % cloth use; this one lays out a single garment.

## Working on the page

`index.html` starts with Jekyll front matter and consists of `{% include_relative parts/… -%}` lines. GitHub Pages joins
them into one self-contained page when it builds the site. The parts, in the order they are joined:

| File | What is in it |
|---|---|
| `parts/style.css` | the page's styles |
| `parts/body.html` | the page's markup: header, side panels, canvas |
| `parts/shared-01-body.js` | test harness, small helpers, measurements, figures and the body model |
| `parts/shared-01b-shoulder.js` | the rounded join of arm and torso |
| `parts/shared-02-shell-pieces.js` | the garment shell, charts, and how one pattern piece is built and unrolled |
| `parts/shared-03-drafting-trousers.js` | shared drafting blocks; trousers, jeans, shorts |
| `parts/shared-04-shirt-dress.js` | hosiery, shirt, dress, slip dress, skirt, tops, halter dress |
| `parts/shared-05-swim.js` | swimwear: monokini, panel suit, wrap, swimsuit, rash suit, cut-out suit |
| `parts/shared-06-suits.js` | catsuit, hazmat suit, plunge dress, halter top |
| `parts/shared-07-qipao-uniforms.js` | the qipao block that jackets, coats and uniforms are cut from; crew suit, striped suit, patrol uniform, long dress |
| `parts/shared-08-more-suits.js` | halter bodysuit, sequin and tailored jumpsuits, sequin scrolls, bikini |
| `parts/shared-08b-bodysuits.js` | open-back bodysuit, mesh zip bodysuit, fly-back, pearl racer and racer-back swimsuits, tank suits (python, gold and silver zip), lace-up swimsuit, swimsuit with mesh insets |
| `parts/shared-08c-tops.js` | halter ties, folds, and six tops: V-neck halters, crossed halter, wrap-front tee, wide-band halter, lace-back bralette |
| `parts/shared-08d-shorts.js` | suede shorts with zip pockets, high-waisted faux-leather shorts, mesh-panel brief |
| `parts/shared-08e-ladder.js` | folds at ankles and wrists, two ladder-back catsuits, silver leggings |
| `parts/shared-08f-sets.js` | lace edging, white rib set, silver high-neck set, knit dress |
| `parts/shared-08s-leathers.js` | two biker jackets, red zip jacket, leather rider trousers |
| `parts/shared-09a-garments.js` | the garment catalogue: every garment, with its fit sliders |
| `parts/shared-09b-cloths.js` | cloths and the list of prints |
| `parts/shared-09c-categories.js` | product and texture groups, and the cloths of each garment; after a change of cloths the test says what the table should hold |
| `parts/shared-09d-lab.js` | the Lab's Randomize: how badly a cloth suits a garment, and a random look within the limits |
| `parts/shared-10-prints-cloth.js` | how prints, weaves and embossed leathers are drawn |
| `parts/shared-11-machines.js` | sewing machines, stitch geometry, seam types |
| `parts/shared-12-tests.js` | the tests `node test.mjs` runs |
| `parts/ui-01-machine.js` | the 3D close-up of a sewing machine |
| `parts/ui-02-scene.js` | page state, renderer, scene, studio backdrop |
| `parts/ui-03-figure.js` | mesh helpers, mannequin finishes, head, hair, hands |
| `parts/ui-04-shoes.js` | shoes and feet |
| `parts/ui-05-materials-skeleton.js` | reflections and relief maps, the dress-form stand, the figure, the x-ray skeleton |
| `parts/ui-06-pieces.js` | cloth textures, pieces as meshes, stitching, cutting table, cameras, labels |
| `parts/ui-07-controls.js` | every panel and control |
| `parts/ui-08-loop.js` | resizing, pose animation, the frame loop |
| `parts/ui-09a-export-image.js` | picture export |
| `parts/ui-09b-document.js` | the making-up document (HTML, Markdown, JSON) |
| `parts/ui-10-start.js` | start-up and URL parameters |

The `shared-*` files together are one `<script>`, and the `ui-*` files together are one `<script type="module">`. A part
is a slice of that script, not a module of its own: it cannot be loaded or syntax-checked alone, and the order matters.

To see the page:

- **With Jekyll**, as GitHub Pages builds it: follow "Running the site locally" in the [repository README](../README.md), then open
  http://localhost:4000/sewing-factory/ .
- **Without Jekyll**: `node assemble.mjs out.html` writes the finished page to `out.html`, which opens straight from disk.
  Write it somewhere outside the repository, or delete it afterwards.

No part may contain `{{` or `{%`: Jekyll reads them as Liquid and the site stops building. `assemble.mjs` and the tests
refuse such a part.

## Tests and review hooks

`node test.mjs` joins the parts and runs the checks embedded in the page, on up to
eight cores at once (about a minute; `--garments=jeans,bikini` tries only those
garments in a few seconds, `--serial` runs everything in one process): tape girths against the
sliders, every garment at default and extreme sizes, the seam walk (joined edges
must match in flat length), the marker, stitch thread paths and tile wrap.

URL parameters for screenshots: `?still` renders one settled frame, `&bare`
hides the panel, `&stage=1..6` (1 Studio, 2 Model, 3 Pose, 4 Shoes, 5 Cloth, 6 Finished; `&tab=categories` opens Cloth's Categories subtab, `&tab=customize` its Customize subtab and `&tab=sew` Finished's Sew subtab, `&tab=export` its Export subtab), `&g=jeans|shorts|jeanshorts|hotshorts|metalshorts|goldshorts|rainbowshorts|bikeshorts|leggings|scrunchleggings|meshleggings|shinyleggings|snakeleggings|zebraleggings|flarepants|leatherjacket|bikerjacket|riderjacket|zipjacket|riderpants|snakejacket|pufferjacket|puffercoat|chaindress|leathershorts|rashsuit|cutoutsuit|catsuitred|catsuitbeige|goldsuit|hazmat|bluedress|golddress|longdress|racersuit|halterbody|tailoredsuit|sequinsuit|hololeggings|zipbody|sidedress|glossdress|goldslip|pinkslip|harlequindress|chainskirt|leatherskirt|pinkskirt|dotskirt|silverskirt|tutu|skaterred|cutdress|keyholemini|drapehalter|wingcorset|bomber|satinshirt|tennisskirt|tubetop|vesttop|snapshirt|croptop|stripebikini|blueshorts|halterdress|metalsuit|bluebikini|whitebottom|holosuit|chainsuit|redmonokini|pinkvinyl|thedress|fishnets|lacestockings|snakesuit|lasersuit|catswim|goldlace|olivering|blackcutouts|leopardblock|tricolor|blackshoulder|crosshalter|ladderhalter|brownhalter|sheervbody|crossdress|pinkgloss|bronzebody|flowerromper|greytee|cardigan|overalls|sheerhalter|tierdress|bardotdress|redunitard|yokeunitard|goldkeyhole|sportromper|vestswim|seamtee|meshtop|coatvinyl|coatbutton|coatgoth|coatdouble|raincoat|prisonorange|convictstripe|tickstripesuit|stripedress|crewnavy|crewgrey|uniformbelt|uniformcoat|cargopants|widesweats|plungedress|sequindress|zipkeyhole|openback|meshzip|oilracer|pythongold|zipgold|zipsilver|crosslace|meshinset|sequinbody|redfoilbody|lacehalter|pinkromper|colorbands|hourglass|sequinchains|plaidromper|neonholo|cherrysuit|ringduo|nightsnake|bluewrap|shirt|dress|swimsuit|bikini`,
`&form=w|m|wl|ml`, `&xray`, `&mode=stand`, `&op=N&t=0..1` (operation and progress), `&cyc=6.55` (machine
cycle), `&az=&el=&zoom=&ty=` (camera), `&cloth=&print=&colour=RRGGBB`, `&sel=`
(selected piece). `window.__sf` exposes the state and a `tick/render` pair.
