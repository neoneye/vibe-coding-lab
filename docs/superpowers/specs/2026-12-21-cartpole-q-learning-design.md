# CartPole Q-learning — design

Date: 2026-12-21

One standalone page, `cartpole-q-learning/index.html`, where a learner teaches itself to balance a
pole on a cart. The owner handed the decisions over ("make some reasonable decisions"), so
everything below is my call.

## Intent

Watch a small Q-network learn to balance the pole, live, in seconds, with no Python setup. The page
explains the moving parts in plain words, so a visitor who has never seen reinforcement learning can
follow it.

## Goals

- CartPole-v1 physics exactly as Gymnasium 0.29.1 (Euler, τ 0.02 s, ±2.4 m, ±12°, 500-step limit,
  reset uniform ±0.05). Checked by test against a trajectory recorded from the installed library.
- Three learners on the same environment: Random pushes (the baseline), Q-table (discretised states,
  the classic textbook method) and DQN (replay memory and a target network).
- Live view: the cart drawn while training runs fast; steps-per-episode chart with a rolling mean and
  the 500 ceiling; the four observation numbers with plain explanations; the network's Q-values for
  left/right.
- "Watch" mode: the current policy at real speed (50 steps/s), greedy, no learning, with a nudge
  button that kicks the pole so recovery can be seen.

## Non-goals / anti-goals

- No scores, levels or play-as-the-agent mode (faithful simulation, per repo rule).
- No PPO or actor-critic: too much machinery for the payoff; the page names them as other ways to
  solve it.
- Not a benchmark: DQN's well-known collapse after solving is shown as it happens, not hidden.

## Approaches considered

1. One learner done well (chosen, extended with two simple comparison learners).
2. Side-by-side race of Q-learning and policy-gradient methods: much more code for a page whose
   point is to show what one learner believes.
3. Pure explainer with a hand-controlled cart: less of the "it learned!" moment.

## Builder's calls

- DQN settings chosen for CartPole stability and speed: 4→64→64→2 network, γ 0.99 (not 0.999),
  Adam at 0.001, batch 32, ε 0.9→0.05 fading over ~1000 steps, soft target updates (τ 0.005),
  Huber loss with gradients clipped at 100. The page lists each with the reason.
- Everything runs on the main thread in a requestAnimationFrame loop with a per-frame time budget.
- Seeded RNG so runs and tests are reproducible.
