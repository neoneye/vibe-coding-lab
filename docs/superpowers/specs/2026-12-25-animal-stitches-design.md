# Animal Stitches

A veterinary sandbox: animals on an operating table, each with something that needs sewing, and every freedom to do it badly.

## Intent

The sister of Perfect Wall and Asphalt. It is not about getting it right. There is no score and no way to lose: the point is to
find out what could go wrong, and to see it go wrong for a reason. The humour is dark, the patient always survives, and it
remembers.

## The model

- **Skin.** The whole animal is one closed mesh, made from a distance field of capsules and ellipsoids. Every edge is a spring
  that is a little too short, because living skin is under tension: a cut opens by itself. Every point is held by a softer spring to
  the tissue under it. Position-based dynamics (XPBD), one pass per substep, in centimetres and newtons.
- **Cuts** split the mesh along its edges, wherever the scalpel or a tearing stitch goes. A piece of skin can be missing.
- **Thread** is a cable through all its holes, with one tension along its length. A running stitch is one knot away from opening
  everywhere. Two points make a tied loop; more points make whatever was sewn, also ear to tail.
- **Failure.** A hole tears towards the wound when the load is more than the skin there can hold, which is less close to the
  edge, in dead skin and with a thin hard thread. Threads snap, knots slip, staples bend open.
- **Days.** Edges that touch grow together, on a curve that ends at 80 % of the old strength. Cats are half as strong as dogs on
  day seven. Tight stitches starve the skin; hair, dirt and forgotten things feed an infection; licking makes it worse.
- **Bones** give way to threads: sew a leg to the belly and it stays there when the animal gets up.

## The page

- Nine patients: cat, dachshund, rabbit, piglet, sheep, zebra foal, shark, python and teddy bear.
- Tools for the hand, and surgeons who do it for you: each is a set of mistakes on sliders.
- Wake it up, feed it a big dinner, let it jump, let the days pass.
- Views: as it is, tension in the skin, blood supply, X-ray (what was left inside).
- A journal and a bill in veterinarian credits, instead of a score.

## Left out

Nerves, organs, bleeding to death, and any claim that this teaches surgery. Sizes: every patient is drawn about as large as a
cat, so that the same table, needle and tools fit them all.
