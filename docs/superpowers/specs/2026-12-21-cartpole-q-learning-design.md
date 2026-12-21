# CartPole Q-learning — design

Date: 2026-12-21

Port of `neoneye_lab/python_q_learning_cartpole` (Nov–Dec 2023) to one standalone page,
`cartpole-q-learning/index.html`. The owner asked for "the best part" and handed the decisions
over ("make some reasonable decisions"), so everything below is my call.

## What the 2023 folder had

- `main1.py`: a DQN (4→128→64→2, replay memory 10 000, batch 128, target net, RMSprop, ε 0.9→0.05
  with decay 200 steps, γ 0.999, Huber loss). The training loop was commented out; it never ran.
- `main2.ipynb`: random actions (scores 10 and 40).
- `main3.ipynb`: actor-critic from a gist; crashed because Gymnasium's `reset()` returns
  `(obs, info)` and `step()` returns five values.
- `main4.ipynb`: stable-baselines3 PPO; worked after ~10 minutes (rendering every frame at 45 fps).

## Intent

Finish what `main1.py` started: watch a small Q-network learn to balance the pole, live, in seconds,
with no Python setup. Readable by the owner two years later, so the page explains the moving parts
in plain words.

## Goals

- CartPole-v1 physics exactly as Gymnasium 0.29.1 (Euler, τ 0.02 s, ±2.4 m, ±12°, 500-step limit,
  reset uniform ±0.05). Checked by test against a trajectory recorded from the installed library.
- Three learners on the same environment: Random (main2), Q-table (discretised states, the classic
  textbook method), DQN (main1, finished).
- Live view: the cart drawn while training runs fast; steps-per-episode chart with a rolling mean and
  the 500 ceiling; the four observation numbers with plain explanations; the network's Q-values for
  left/right.
- "Watch" mode: the current policy at real speed (50 steps/s), greedy, no learning, with a nudge
  button that kicks the pole so recovery can be seen.

## Non-goals / anti-goals

- No scores, levels or play-as-the-agent mode (faithful simulation, per repo rule).
- No PPO or actor-critic: too much machinery for the payoff; noted on the page as what 2023 tried.
- Not a benchmark: DQN's well-known collapse after solving is shown as it happens, not hidden.

## Approaches considered

1. One learner done well (chosen, extended with two simple comparison learners).
2. Side-by-side race of every 2023 method: more code, and the two broken/library ones would need
   rewriting from scratch.
3. Pure explainer with a hand-controlled cart: less of the "it learned!" moment that the 2023 work
   was chasing.

## Builder's calls

- DQN deviates from main1 where main1's values are known to be unstable for CartPole: γ 0.99
  (not 0.999), Adam (not RMSprop), slower ε decay, soft target updates. The page says so.
- Everything runs on the main thread in a requestAnimationFrame loop with a per-frame time budget.
- Seeded RNG so runs and tests are reproducible.
