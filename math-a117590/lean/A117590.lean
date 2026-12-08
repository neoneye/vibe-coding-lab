/-!
# OEIS A117590 and A333588

The page `math-a117590/index.html` makes a number of statements labelled "proved".
This file proves them. Indices here start at 0, so `a k` is the OEIS term a(k+1).

A117590 as listed:  a(n) = ⌈2·(3/2)^(n−1)⌉        here `a k = ⌈2·3^k / 2^k⌉`
A147788:            ⌊2·(3/2)^k⌋                    here `F2 k`
A002379:            ⌊(3/2)^k⌋                      here `F k`
A333588:            a(n) = ⌊−(3/2)·a(n−1)⌋, a(1) = −2   here `s i`, with |s i| = `t i`

Not proved here: that the inequalities of `t_bounds` are strict in the limit, and the
existence of the limit c itself; both are short arguments given on the page.

Proved, for every index:

* `a_eq_F2_succ`   a k = F2 k + 1 for k ≥ 2                       (page section 02)
* `a_eq_two_F`     a k = 2·F k + 1 + h k for k ≥ 2                (section 03)
* `a_odd_iff`      a k is odd ⇔ frac((3/2)^k) < 1/2, for k ≥ 2   (section 03)
* `a_step`         a (k+1) = ⌈3·a k / 2⌉ − e with e ∈ {0, 1}      (section 02)
* `s_eq`           s alternates in sign and |s| alternates ⌊3t/2⌋, ⌈3t/2⌉   (section 05)
* `t_bounds`       the finite form of −2/5 < t(n) − c·(3/2)^n < 3/5 (odd n) and its
                   mirror image for even n                         (section 05)
* `diff_first`     |A333588(n)| − A117590(n) = 0, 0, 0, 0, 0, 0, 1, 1, 2, 4, 6, 10, …  (section 05)
* `no_preimage`    no integer maps to −1 under x ↦ ⌊−3x/2⌋        (section 05)

Only core Lean is used (no Mathlib). Check with:

    lean A117590.lean
-/

namespace A117590

/-- A117590 as listed in the OEIS, shifted to start at 0: ⌈2·3^k / 2^k⌉. -/
def a (k : Nat) : Nat := (2 * 3 ^ k + 2 ^ k - 1) / 2 ^ k

/-- A002379: ⌊(3/2)^k⌋. -/
def F (k : Nat) : Nat := 3 ^ k / 2 ^ k

/-- A147788: ⌊2·(3/2)^k⌋. -/
def F2 (k : Nat) : Nat := 2 * 3 ^ k / 2 ^ k

/-- 1 when frac((3/2)^k) ≥ 1/2, else 0. The fractional part is (3^k mod 2^k)/2^k. -/
def h (k : Nat) : Nat := if 2 ^ k ≤ 2 * (3 ^ k % 2 ^ k) then 1 else 0

/-! ## The listed terms -/

/-- The 40 terms listed in the OEIS entry A117590. -/
def listed : List Nat := [2, 3, 5, 7, 11, 16, 23, 35, 52, 77, 116, 173, 260, 390, 584, 876,
  1314, 1971, 2956, 4434, 6651, 9976, 14964, 22446, 33669, 50503, 75754, 113631, 170446,
  255669, 383503, 575254, 862880, 1294320, 1941480, 2912220, 4368329, 6552494, 9828740,
  14743110]

/-- The listed terms are ⌈2·(3/2)^(n−1)⌉. -/
theorem listed_eq : (List.range 40).map a = listed := by decide

/-- The name of the entry, x(1) = 1, would give ⌈(3/2)^(n−1)⌉ = 1, 2, 3, 4, 6, 8, 12, … -/
theorem named_differs :
    (List.range 7).map (fun k => (3 ^ k + 2 ^ k - 1) / 2 ^ k) = [1, 2, 3, 4, 6, 8, 12] := by
  decide

/-! ## Rounding up is rounding down plus one -/

theorem two_pow_pos (k : Nat) : 0 < 2 ^ k := Nat.pow_pos (by decide)

theorem three_pow_odd (k : Nat) : 3 ^ k % 2 = 1 := by
  induction k with
  | zero => rfl
  | succ k ih => rw [Nat.pow_succ]; omega

/-- Ceiling of a non-integer quotient. -/
theorem ceil_of_not_dvd {N q : Nat} (hq : 0 < q) (hN : N % q ≠ 0) :
    (N + q - 1) / q = N / q + 1 := by
  have h1 := Nat.div_add_mod N q
  have h2 := Nat.mod_lt N hq
  have e : N + q - 1 = (N % q - 1) + q * (N / q + 1) := by
    rw [Nat.mul_add, Nat.mul_one]; omega
  rw [e, Nat.add_mul_div_left _ _ hq, Nat.div_eq_of_lt (by omega)]
  omega

/-- 2·3^k is not a multiple of 2^k once k ≥ 2. -/
theorem not_dvd {k : Nat} (hk : 2 ≤ k) : (2 * 3 ^ k) % 2 ^ k ≠ 0 := by
  intro h0
  obtain ⟨j, rfl⟩ : ∃ j, k = j + 2 := ⟨k - 2, by omega⟩
  obtain ⟨c, hc⟩ := Nat.dvd_of_mod_eq_zero h0
  have e : 2 ^ (j + 2) = 4 * 2 ^ j := by rw [Nat.pow_succ, Nat.pow_succ]; omega
  rw [e, Nat.mul_assoc] at hc
  have := three_pow_odd (j + 2)
  omega

/-- A117590(n) = A147788(n−1) + 1 for n ≥ 3. -/
theorem a_eq_F2_succ {k : Nat} (hk : 2 ≤ k) : a k = F2 k + 1 :=
  ceil_of_not_dvd (two_pow_pos k) (not_dvd hk)

/-- ⌊2x/q⌋ = 2·⌊x/q⌋ + (1 if the remainder is at least q/2). -/
theorem floor_double (x q : Nat) (hq : 0 < q) :
    2 * x / q = 2 * (x / q) + (if q ≤ 2 * (x % q) then 1 else 0) := by
  have h1 := Nat.div_add_mod x q
  have h2 := Nat.mod_lt x hq
  split
  · have e : 2 * x = (2 * (x % q) - q) + q * (2 * (x / q) + 1) := by
      rw [Nat.mul_add, Nat.mul_one, Nat.mul_left_comm]; omega
    rw [e, Nat.add_mul_div_left _ _ hq, Nat.div_eq_of_lt (by omega)]
    omega
  · have e : 2 * x = 2 * (x % q) + q * (2 * (x / q)) := by
      rw [Nat.mul_left_comm]; omega
    rw [e, Nat.add_mul_div_left _ _ hq, Nat.div_eq_of_lt (by omega)]
    omega

/-- A147788(k) = 2·A002379(k) + h(k). -/
theorem F2_eq (k : Nat) : F2 k = 2 * F k + h k := floor_double _ _ (two_pow_pos k)

/-- A117590(n) = 2·A002379(n−1) + 1 + h(n−1) for n ≥ 3. -/
theorem a_eq_two_F {k : Nat} (hk : 2 ≤ k) : a k = 2 * F k + 1 + h k := by
  rw [a_eq_F2_succ hk, F2_eq]; omega

/-- The parity of A117590 is the first binary digit after the point of (3/2)^k:
a term is odd exactly when the fractional part (3^k mod 2^k)/2^k is below 1/2. -/
theorem a_odd_iff {k : Nat} (hk : 2 ≤ k) : a k % 2 = 1 ↔ 2 * (3 ^ k % 2 ^ k) < 2 ^ k := by
  rw [a_eq_two_F hk]
  unfold h
  split <;> omega

/-! ## Rounding the power against rounding every step -/

/-- The defining property of a ceiling. -/
theorem ceil_spec (N q : Nat) (hq : 0 < q) :
    N ≤ q * ((N + q - 1) / q) ∧ q * ((N + q - 1) / q) < N + q := by
  have h1 := Nat.div_add_mod (N + q - 1) q
  have h2 := Nat.mod_lt (N + q - 1) hq
  omega

theorem step_lemma (q N x y : Nat) (h1 : N ≤ q * x) (h2 : q * x < N + q)
    (h3 : 3 * N ≤ 2 * (q * y)) (h4 : 2 * (q * y) < 3 * N + 2 * q) :
    y ≤ (3 * x + 1) / 2 ∧ (3 * x + 1) / 2 ≤ y + 1 := by
  generalize hm : (3 * x + 1) / 2 = m
  have m1 : 3 * x ≤ 2 * m := by omega
  have m2 : 2 * m ≤ 3 * x + 1 := by omega
  have p1 : 3 * (q * x) ≤ 2 * (q * m) := by
    have := Nat.mul_le_mul_left q m1
    rw [Nat.mul_left_comm, Nat.mul_left_comm q 2 m] at this; exact this
  have p2 : 2 * (q * m) ≤ 3 * (q * x) + q := by
    have := Nat.mul_le_mul_left q m2
    rw [Nat.mul_left_comm, Nat.mul_add, Nat.mul_left_comm q 3 x, Nat.mul_one] at this
    exact this
  constructor
  · apply Nat.le_of_not_lt
    intro hlt
    have := Nat.mul_le_mul_left q (show m + 1 ≤ y from hlt)
    rw [Nat.mul_add, Nat.mul_one] at this
    omega
  · apply Nat.le_of_not_lt
    intro hlt
    have := Nat.mul_le_mul_left q (show y + 1 + 1 ≤ m from hlt)
    rw [Nat.mul_add, Nat.mul_add, Nat.mul_one] at this
    omega

/-- a(n+1) = ⌈3·a(n)/2⌉ − e(n) with e(n) ∈ {0, 1}. -/
theorem a_step (k : Nat) :
    a (k + 1) = (3 * a k + 1) / 2 ∨ a (k + 1) + 1 = (3 * a k + 1) / 2 := by
  have hq := two_pow_pos k
  have e2 : 2 ^ (k + 1) = 2 * 2 ^ k := by rw [Nat.pow_succ, Nat.mul_comm]
  have e3 : 3 ^ (k + 1) = 3 * 3 ^ k := by rw [Nat.pow_succ, Nat.mul_comm]
  have h12 : 2 * 3 ^ k ≤ 2 ^ k * a k ∧ 2 ^ k * a k < 2 * 3 ^ k + 2 ^ k :=
    ceil_spec (2 * 3 ^ k) (2 ^ k) hq
  have h34 : 2 * 3 ^ (k + 1) ≤ 2 ^ (k + 1) * a (k + 1) ∧
      2 ^ (k + 1) * a (k + 1) < 2 * 3 ^ (k + 1) + 2 ^ (k + 1) :=
    ceil_spec (2 * 3 ^ (k + 1)) (2 ^ (k + 1)) (two_pow_pos _)
  rw [e2, e3, Nat.mul_assoc] at h34
  have := step_lemma (2 ^ k) (2 * 3 ^ k) (a k) (a (k + 1)) h12.1 h12.2
    (by omega) (by omega)
  omega

/-! ## A333588 -/

/-- A333588, shifted to start at 0. Lean's `/` on integers rounds down for a positive divisor. -/
def s : Nat → Int
  | 0 => -2
  | i + 1 => (-3 * s i) / 2

/-- The absolute values: round 3t/2 down, then up, then down, … -/
def t : Nat → Nat
  | 0 => 2
  | i + 1 => if i % 2 = 0 then 3 * t i / 2 else (3 * t i + 1) / 2

/-- The 42 terms listed in the OEIS entry A333588. -/
def listedS : List Int := [-2, 3, -5, 7, -11, 16, -24, 36, -54, 81, -122, 183, -275, 412, -618,
  927, -1391, 2086, -3129, 4693, -7040, 10560, -15840, 23760, -35640, 53460, -80190, 120285,
  -180428, 270642, -405963, 608944, -913416, 1370124, -2055186, 3082779, -4624169, 6936253,
  -10404380, 15606570, -23409855, 35114782]

theorem listedS_eq : (List.range 42).map s = listedS := by decide

/-- The signs alternate and the absolute values are `t`. -/
theorem s_eq (i : Nat) : s i = if i % 2 = 0 then -(t i : Int) else (t i : Int) := by
  induction i with
  | zero => rfl
  | succ i ih =>
    rw [s, ih, t]
    split <;> split <;> omega

/-- The first six absolute values equal A117590; the seventh does not. -/
theorem first_six : (List.range 6).map t = (List.range 6).map a ∧ t 6 = 24 ∧ a 6 = 23 := by
  decide

/-- The difference |A333588(n)| − A117590(n) for n = 1 … 20. -/
theorem diff_first : (List.range 20).map (fun i => t i - a i) =
    [0, 0, 0, 0, 0, 0, 1, 1, 2, 4, 6, 10, 15, 22, 34, 51, 77, 115, 173, 259] := by decide

/-- No integer maps to −1, and −1 ↦ 1 ↦ −2: A333588 is the orbit of −1 without −1, 1. -/
theorem no_preimage (x : Int) : (-3 * x) / 2 ≠ -1 := by omega

theorem orbit_start : (-3 * (-1 : Int)) / 2 = 1 ∧ (-3 * (1 : Int)) / 2 = -2 := by decide

/-- Finite form of the bounds on t(n) − c·(3/2)^n.

Put u = t(i+j)·2^j − t(i)·3^j. Dividing by 3^j and letting j → ∞ gives
u/3^j → c·(3/2)^i − t(i) (up to the index shift), so these inequalities give
−2/5 ≤ t − c·(3/2)^n ≤ 3/5 when the next step rounds down (i even, OEIS n odd)
and −3/5 ≤ t − c·(3/2)^n ≤ 2/5 when it rounds up. -/
theorem t_bounds (i j : Nat) :
    (i % 2 = 0 → j % 2 = 0 →
      5 * (t i * 3 ^ j) + 3 * 2 ^ j ≤ 5 * (t (i + j) * 2 ^ j) + 3 * 3 ^ j ∧
      5 * (t (i + j) * 2 ^ j) + 2 * 2 ^ j ≤ 5 * (t i * 3 ^ j) + 2 * 3 ^ j) ∧
    (i % 2 = 0 → j % 2 = 1 →
      5 * (t i * 3 ^ j) + 2 * 2 ^ j ≤ 5 * (t (i + j) * 2 ^ j) + 3 * 3 ^ j ∧
      5 * (t (i + j) * 2 ^ j) + 3 * 2 ^ j ≤ 5 * (t i * 3 ^ j) + 2 * 3 ^ j) ∧
    (i % 2 = 1 → j % 2 = 0 →
      5 * (t i * 3 ^ j) + 2 * 2 ^ j ≤ 5 * (t (i + j) * 2 ^ j) + 2 * 3 ^ j ∧
      5 * (t (i + j) * 2 ^ j) + 3 * 2 ^ j ≤ 5 * (t i * 3 ^ j) + 3 * 3 ^ j) ∧
    (i % 2 = 1 → j % 2 = 1 →
      5 * (t i * 3 ^ j) + 3 * 2 ^ j ≤ 5 * (t (i + j) * 2 ^ j) + 2 * 3 ^ j ∧
      5 * (t (i + j) * 2 ^ j) + 2 * 2 ^ j ≤ 5 * (t i * 3 ^ j) + 3 * 3 ^ j) := by
  induction j with
  | zero => simp
  | succ j ih =>
    have e2 : 2 ^ (j + 1) = 2 * 2 ^ j := by rw [Nat.pow_succ, Nat.mul_comm]
    have e3 : 3 ^ (j + 1) = 3 * 3 ^ j := by rw [Nat.pow_succ, Nat.mul_comm]
    have eY : t i * 3 ^ (j + 1) = 3 * (t i * 3 ^ j) := by rw [e3, Nat.mul_left_comm]
    have eX : t (i + (j + 1)) * 2 ^ (j + 1) = (2 * t (i + j + 1)) * 2 ^ j := by
      rw [e2, ← Nat.add_assoc]; ac_rfl
    have hfloor : (i + j) % 2 = 0 →
        t (i + (j + 1)) * 2 ^ (j + 1) = 3 * (t (i + j) * 2 ^ j) ∨
        t (i + (j + 1)) * 2 ^ (j + 1) + 2 ^ j = 3 * (t (i + j) * 2 ^ j) := by
      intro hp
      have ht : t (i + j + 1) = 3 * t (i + j) / 2 := by rw [t]; simp [hp]
      rcases Nat.mod_two_eq_zero_or_one (3 * t (i + j)) with hr | hr
      · left
        have : 2 * t (i + j + 1) = 3 * t (i + j) := by omega
        rw [eX, this, Nat.mul_assoc]
      · right
        have : 2 * t (i + j + 1) + 1 = 3 * t (i + j) := by omega
        rw [eX, ← Nat.mul_assoc 3, ← this, Nat.add_mul, Nat.one_mul]
    have hceil : (i + j) % 2 = 1 →
        t (i + (j + 1)) * 2 ^ (j + 1) = 3 * (t (i + j) * 2 ^ j) ∨
        t (i + (j + 1)) * 2 ^ (j + 1) = 3 * (t (i + j) * 2 ^ j) + 2 ^ j := by
      intro hp
      have ht : t (i + j + 1) = (3 * t (i + j) + 1) / 2 := by
        have hn : ¬ (i + j) % 2 = 0 := by omega
        rw [t]; simp [hn]
      rcases Nat.mod_two_eq_zero_or_one (3 * t (i + j)) with hr | hr
      · left
        have : 2 * t (i + j + 1) = 3 * t (i + j) := by omega
        rw [eX, this, Nat.mul_assoc]
      · right
        have : 2 * t (i + j + 1) = 3 * t (i + j) + 1 := by omega
        rw [eX, this, Nat.add_mul, Nat.one_mul, Nat.mul_assoc]
    generalize t (i + (j + 1)) * 2 ^ (j + 1) = X' at *
    rw [eY, e2, e3]
    generalize t (i + j) * 2 ^ j = X at *
    generalize t i * 3 ^ j = Y at *
    generalize 2 ^ j = P at *
    generalize 3 ^ j = T at *
    omega

end A117590

#print axioms A117590.a_eq_F2_succ
#print axioms A117590.a_odd_iff
#print axioms A117590.a_step
#print axioms A117590.s_eq
#print axioms A117590.t_bounds
