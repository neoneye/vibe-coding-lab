# The Writer and the Judge — design

A standalone page (`text-writer-and-judge/index.html`) that tries the GAN idea on text, as an explainer a visitor can watch and poke at.

## Intent

GANs pit a generator against a discriminator. On pictures this works because the discriminator's verdict flows back through the generator as a gradient. Text is made of discrete words, so that does not carry over. The page keeps the spirit (two players taking turns, each trying to beat the other) and replaces the gradient with something a visitor can follow: the writer tunes a handful of dials by trial against the judge's grades.

The owner chose **a judge that grades** over a judge that rejects: the judge outputs a 0–100 % "book-like" score, and the writer climbs that score round by round.

## Approaches considered

- **Judge that rejects (yes/no) and a writer that resamples until accepted.** Simple, but a binary verdict hides how close a passage came, and "rejection sampling" says little about the adversarial loop. Not chosen.
- **Judge that grades, writer tunes dials (chosen).** The grade is a logistic regression over clues with names, so the page can show why a passage scored as it did, and the writer's search is a few readable numbers.
- **A neural judge and generator.** Closer to a real GAN, but opaque, slow in a page, and it would bury the point under training details.

## The parts

- **Text.** Gutenberg book, header and footer stripped, lower-cased; tokens are words (inner apostrophes kept) and the marks `. , ; ! ?`, with runs of marks collapsed. The first 85 % trains the writer's tables; real passages (45 tokens, starting after a sentence end) come only from the last 15 %.
- **Writer.** Tables of followers after one word, after two words, and two places back (skip-gram), plus unigram frequencies of the 150 most common words. Each next word is drawn from a weighted mix. Five dials (0–1): memory (two words vs one), look further back (skip-gram weight), common words (unigram weight), adventure (sampling temperature 0.35–2.1), avoid repeats (penalty on words used in the last 30). It never puts two marks in a row.
- **Clues** (ten, each in about 0..1): share of words that were the top guess from two words back; share in the top 5; share never seen after the word before; share of four-word stretches copied word for word from the training part; repeated word pairs; word variety; sentence length; commas per word; share of the 100 most common words; mean word length.
- **Judge.** Logistic regression on standardised clues, 300 steps of gradient descent with a little L2. Its weights are shown as a diverging bar per clue; per passage, the three biggest pushes are shown as chips.
- **A round.** (1) The judge trains on 160 real and 160 written passages; with "remembers earlier writers" on, half the written ones come from the writer's dials in the last 8 rounds. Its accuracy is measured on 80+80 fresh passages. (2) The writer tries 10 Gaussian perturbations (σ 0.18) of its dials on 24 fixed seeds and keeps the best by mean grade; it never ends a round worse than it started.

## What the page shows

- Real and written passage side by side, each word coloured by how predictable it was (top guess / top 5 / top 5 after one word / seen / never seen), with the judge's grade and its reasons.
- A rounds chart: judge accuracy, the judge's mean grade for real text, and an arrow per round for the writer's grade before and after it turned its dials.
- The judge's clue weights and the writer's dials (which the visitor may turn while paused).
- "You judge": pick which of two passages is the book, then see what the judge would have said. No score is kept.
- An article: GAN idea, why text is hard (SeqGAN, RelGAN, ScratchGAN, *Language GANs falling short*), what to look for, and where judges went (GLTR, ELECTRA, reward models).

## Behaviour checked (War of the Worlds, seed 1)

- Without memory the writer finds an unseen style almost every round and gets graded near 100 % by the judge it just met; the next judge catches it (accuracy stays 93–100 %). This is the chasing-in-circles GANs are known for.
- With memory the game settles: judge accuracy drifts down to about 85–90 %, and the writer's best grade sits around 20–45 %. The written text does not get more sensible; it dodges the clues.

## Left out

- Danish, synonym lists, tense and negation clues: possible later clues, not needed for the point.
- Learning the dials by gradient: deliberately avoided, since the page is about the case where gradients do not reach.

## URL parameters

`?book=worlds|frankenstein|origin`, `?rounds=N` (plays N rounds synchronously on load, for screenshots), `?memory=0`. Debug handle: `window.__tj`.
