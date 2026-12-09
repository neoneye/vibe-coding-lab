/-!
# Pell mirror symmetry of OEIS A338227

A338227: x(n) = ⌊n²/2⌋, a(n) = x(n) mod ⌊√x(n)⌋ for n ≥ 2.

The page `oeis-a338227/index.html` (section 05) pairs each index n with
n′ = p·n mod q, where (p, q) is a Pell scale: p² − 2q² = 1. The mirror scales
q are OEIS A001542 (0, 2, 12, 70, 408, 2378, 13860, 80782, 470832, …) and the
matching p are OEIS A001541 (1, 3, 17, 99, 577, 3363, 19601, 114243, …).

This file proves, for every Pell scale and every 0 < n < q:

* `partner_partner`: pairing twice returns n.
* `mirror`: if a(n) ≠ 0 and a(n′) ≠ 0, then a(n) = a(n′).
* `pellScale_mirror`: the same for every term of A001541/A001542.

Only core Lean is used (no Mathlib). Check with:

    lean A338227Mirror.lean
-/

namespace A338227

/-- A338227 for n ≥ 2. (For n < 2 the formula divides by zero; Lean's `% 0` gives 0.) -/
def a (n : Nat) : Nat := (n * n / 2) % Nat.sqrt (n * n / 2)

/-- Integer square roots are unique. -/
theorem sqrt_eq {m x : Nat} (h1 : m * m ≤ x) (h2 : x < (m + 1) * (m + 1)) :
    Nat.sqrt x = m := by
  have hs1 := Nat.sqrt_le x
  have hs2 := Nat.lt_succ_sqrt x
  rcases Nat.lt_trichotomy (Nat.sqrt x) m with h | h | h
  · have : (Nat.sqrt x + 1) * (Nat.sqrt x + 1) ≤ m * m := Nat.mul_self_le_mul_self h
    simp only [Nat.succ_eq_add_one] at hs2
    omega
  · exact h
  · have : (m + 1) * (m + 1) ≤ Nat.sqrt x * Nat.sqrt x := Nat.mul_self_le_mul_self h
    omega

/-- Helper: shifting by a multiple of m does not change the remainder. -/
theorem mod_shift (X Y m c : Nat) (h : X = (X - Y) + m * c) : X % m = (X - Y) % m := by
  generalize hF : X - Y = F at h ⊢
  rw [h, Nat.add_mul_mod_self_left]

/-- Structure of a(n), for any n. Let h = ⌊√(2n²)⌋ (given by its defining inequalities),
m = ⌊h/2⌋ and F = ⌊n²/2⌋ − ⌊h²/4⌋. Then ⌊√x(n)⌋ = m, a(n) = F mod m, F ≤ m, and
F is determined by 2n² − h² and the parities of n and h. -/
theorem structure_of_a (n h : Nat) (h1 : h * h ≤ 2 * n * n)
    (h2 : 2 * n * n < (h + 1) * (h + 1)) :
    Nat.sqrt (n * n / 2) = h / 2 ∧
    a n = (n * n / 2 - h * h / 4) % (h / 2) ∧
    n * n / 2 - h * h / 4 ≤ h / 2 ∧
    4 * (n * n / 2 - h * h / 4) + 2 * (n % 2) + h * h = 2 * n * n + h % 2 := by
  obtain ⟨k, s, hs, rfl⟩ : ∃ k s, s < 2 ∧ n = 2 * k + s := ⟨n / 2, n % 2, by omega, by omega⟩
  obtain ⟨m, r, hr, rfl⟩ : ∃ m r, r < 2 ∧ h = 2 * m + r := ⟨h / 2, h % 2, by omega, by omega⟩
  have en : (2 * k + s) * (2 * k + s) = 4 * (k * k) + 4 * (k * s) + s * s := by grind
  have e2n : 2 * (2 * k + s) * (2 * k + s) = 8 * (k * k) + 8 * (k * s) + 2 * (s * s) := by grind
  have eh : (2 * m + r) * (2 * m + r) = 4 * (m * m) + 4 * (m * r) + r * r := by grind
  have eh1 : (2 * m + r + 1) * (2 * m + r + 1)
      = 4 * (m * m) + 4 * (m * r) + r * r + 4 * m + 2 * r + 1 := by grind
  have em1 : (m + 1) * (m + 1) = m * m + 2 * m + 1 := by grind
  have em2 : m * (m + 1) = m * m + m := by grind
  have hm : (2 * m + r) / 2 = m := by omega
  unfold a
  rw [hm, en, eh, e2n]
  rw [e2n, eh] at h1
  rw [e2n, eh1] at h2
  have hsq : Nat.sqrt ((4 * (k * k) + 4 * (k * s) + s * s) / 2) = m := by
    apply sqrt_eq <;>
      rcases (by omega : s = 0 ∨ s = 1) with rfl | rfl <;>
      rcases (by omega : r = 0 ∨ r = 1) with rfl | rfl <;>
      simp only [Nat.mul_zero, Nat.mul_one, Nat.add_zero] at * <;> omega
  rw [hsq]
  refine ⟨rfl, ?_, ?_, ?_⟩ <;>
    rcases (by omega : s = 0 ∨ s = 1) with rfl | rfl <;>
    rcases (by omega : r = 0 ∨ r = 1) with rfl | rfl <;>
    simp only [Nat.mul_zero, Nat.mul_one, Nat.add_zero] at * <;>
    first
      | omega
      | exact mod_shift _ _ m m (by omega)
      | exact mod_shift _ _ m (m + 1) (by omega)

/-- At a Pell scale (p² = 2q² + 1) and n < q, h = ⌊pn/q⌋ is ⌊√(2n²)⌋, i.e.
h² ≤ 2n² < (h + 1)². (On the page: h = floor(n√2) = floor(pn/q).) -/
theorem pell_floor (p q n : Nat) (hp : p * p = 2 * q * q + 1) (hnq : n < q) :
    (p * n / q) * (p * n / q) ≤ 2 * n * n ∧
    2 * n * n < (p * n / q + 1) * (p * n / q + 1) := by
  have hq : 0 < q := by omega
  have d1 : (p * n / q) * q ≤ p * n := Nat.div_mul_le_self _ _
  have d2 : p * n < q * (p * n / q + 1) := Nat.lt_mul_div_succ _ hq
  generalize p * n / q = h at d1 d2 ⊢
  have e : (p * n) * (p * n) = 2 * n * n * (q * q) + n * n := by grind
  have nn : n * n < q * q := Nat.mul_self_lt_mul_self hnq
  constructor
  · have sq : (h * q) * (h * q) ≤ (p * n) * (p * n) := Nat.mul_self_le_mul_self d1
    have e2 : (h * q) * (h * q) = h * h * (q * q) := by grind
    apply Nat.le_of_not_lt
    intro hc
    have := Nat.mul_le_mul_right (q * q) (show 2 * n * n + 1 ≤ h * h by omega)
    have e3 : (2 * n * n + 1) * (q * q) = 2 * n * n * (q * q) + q * q := by grind
    omega
  · have sq : (p * n) * (p * n) < (q * (h + 1)) * (q * (h + 1)) := Nat.mul_self_lt_mul_self d2
    have e2 : (q * (h + 1)) * (q * (h + 1)) = (h + 1) * (h + 1) * (q * q) := by grind
    apply Nat.lt_of_not_le
    intro hc
    have := Nat.mul_le_mul_right (q * q) hc
    omega

/-- The partner n′ = pn mod q, with h = ⌊pn/q⌋ and h′ = 2qn − ph, satisfies
p·n′ = q·h′ + n. (On the page: n′ = pn − qh; h′ = 2qn − ph.) -/
theorem partner_data (p q n : Nat) (hp : p * p = 2 * q * q + 1) (hnq : n < q) :
    ∃ h', h' + p * (p * n / q) = 2 * q * n ∧ p * (p * n % q) = q * h' + n := by
  have e1 : p * n % q + q * (p * n / q) = p * n := Nat.mod_add_div _ _
  generalize p * n % q = n' at e1 ⊢
  generalize p * n / q = h at e1 ⊢
  have e2 : p * n' + q * (p * h) = q * (2 * q * n) + n := by grind
  have hph : p * h ≤ 2 * q * n := by
    apply Nat.le_of_not_lt
    intro hc
    have := Nat.mul_le_mul_left q (show 2 * q * n + 1 ≤ p * h by omega)
    have : q * (2 * q * n + 1) = q * (2 * q * n) + q := by grind
    omega
  refine ⟨2 * q * n - p * h, by omega, ?_⟩
  have e3 : q * (2 * q * n - p * h) + q * (p * h) = q * (2 * q * n) := by
    rw [← Nat.mul_add, Nat.sub_add_cancel hph]
  omega

/-- Pairing twice returns the original index: partner(partner(n)) = n. -/
theorem partner_partner (p q n : Nat) (hp : p * p = 2 * q * q + 1) (hnq : n < q) :
    p * (p * n % q) % q = n := by
  obtain ⟨h', -, e⟩ := partner_data p q n hp hnq
  rw [e, Nat.add_comm, Nat.add_mul_mod_self_left, Nat.mod_eq_of_lt hnq]

/-- A Pell scale has p odd and q even. -/
theorem pell_parity (p q : Nat) (hp : p * p = 2 * q * q + 1) :
    ∃ u v, p = 2 * u + 1 ∧ q = 2 * v := by
  obtain ⟨u, t, ht, rfl⟩ : ∃ u t, t < 2 ∧ p = 2 * u + t := ⟨p / 2, p % 2, by omega, by omega⟩
  obtain ⟨v, w, hw, rfl⟩ : ∃ v w, w < 2 ∧ q = 2 * v + w := ⟨q / 2, q % 2, by omega, by omega⟩
  have e1 : (2 * u + t) * (2 * u + t) = 4 * (u * u) + 4 * (u * t) + t * t := by grind
  have e2 : 2 * (2 * v + w) * (2 * v + w) = 8 * (v * v) + 8 * (v * w) + 2 * (w * w) := by grind
  rw [e1, e2] at hp
  rcases (by omega : t = 0 ∨ t = 1) with rfl | rfl <;>
    rcases (by omega : w = 0 ∨ w = 1) with rfl | rfl <;>
    simp only [Nat.mul_zero, Nat.mul_one, Nat.add_zero] at * <;>
    first | omega | exact ⟨u, v, rfl, rfl⟩

/-- **Pell mirror symmetry.** At a Pell scale p² − 2q² = 1, for every n < q with partner
n′ = pn mod q: if both remainders a(n) and a(n′) are nonzero, they are equal. -/
theorem mirror (p q n : Nat) (hp : p * p = 2 * q * q + 1) (hnq : n < q)
    (ha : a n ≠ 0) (ha' : a (p * n % q) ≠ 0) : a n = a (p * n % q) := by
  have hq : 0 < q := by omega
  have hn'q : p * n % q < q := Nat.mod_lt _ hq
  obtain ⟨h', hh', e⟩ := partner_data p q n hp hnq
  have hdiv : p * (p * n % q) / q = h' := by
    rw [e, Nat.mul_add_div hq, Nat.div_eq_of_lt hnq, Nat.add_zero]
  obtain ⟨b1, b2⟩ := pell_floor p q n hp hnq
  obtain ⟨c1, c2⟩ := pell_floor p q (p * n % q) hp hn'q
  rw [hdiv] at c1 c2
  have e1 : p * n % q + q * (p * n / q) = p * n := Nat.mod_add_div _ _
  obtain ⟨-, A1, F1le, F1eq⟩ := structure_of_a n (p * n / q) b1 b2
  obtain ⟨-, A2, F2le, F2eq⟩ := structure_of_a (p * n % q) h' c1 c2
  rw [A1] at ha ⊢
  rw [A2] at ha' ⊢
  generalize p * n % q = n' at *
  generalize p * n / q = h at *
  -- 2n′² − h′² = 2n² − h², and the parities of n and h are preserved.
  have dinv : 2 * n' * n' + h * h = 2 * n * n + h' * h' := by grind
  obtain ⟨u, v, rfl, rfl⟩ := pell_parity p q hp
  have x1 : (2 * u + 1) * n = 2 * (u * n) + n := by grind
  have x2 : 2 * v * h = 2 * (v * h) := by grind
  have x3 : (2 * u + 1) * h = 2 * (u * h) + h := by grind
  have x4 : 2 * (2 * v) * n = 2 * (2 * (v * n)) := by grind
  rw [x1, x2] at e1
  rw [x3, x4] at hh'
  have pn : n' % 2 = n % 2 := by omega
  have ph : h' % 2 = h % 2 := by omega
  generalize n * n / 2 - h * h / 4 = F at *
  generalize n' * n' / 2 - h' * h' / 4 = F' at *
  have hF : F' = F := by omega
  subst hF
  have lt1 : F' < h / 2 := by
    rcases Nat.lt_or_eq_of_le F1le with hlt | heq
    · exact hlt
    · rw [heq, Nat.mod_self] at ha; exact absurd rfl ha
  have lt2 : F' < h' / 2 := by
    rcases Nat.lt_or_eq_of_le F2le with hlt | heq
    · exact hlt
    · rw [heq, Nat.mod_self] at ha'; exact absurd rfl ha'
  rw [Nat.mod_eq_of_lt lt1, Nat.mod_eq_of_lt lt2]

/-! ## The Pell scales are OEIS A001541 (p) and A001542 (q) -/

/-- (p, q) = (1, 0), (3, 2), (17, 12), (99, 70), … via (p, q) ↦ (3p + 4q, 2p + 3q). -/
def pellScale : Nat → Nat × Nat
  | 0 => (1, 0)
  | k + 1 => ((3 * (pellScale k).1 + 4 * (pellScale k).2), (2 * (pellScale k).1 + 3 * (pellScale k).2))

/-- Every term is a Pell scale: p² − 2q² = 1. -/
theorem pellScale_pell (k : Nat) :
    (pellScale k).1 * (pellScale k).1 = 2 * (pellScale k).2 * (pellScale k).2 + 1 := by
  induction k with
  | zero => rfl
  | succ k ih => simp only [pellScale]; grind

/-- p follows A001541's recurrence a(k+2) = 6·a(k+1) − a(k). -/
theorem pellScale_p_rec (k : Nat) :
    (pellScale (k + 2)).1 + (pellScale k).1 = 6 * (pellScale (k + 1)).1 := by
  simp only [pellScale]; omega

/-- q follows A001542's recurrence a(k+2) = 6·a(k+1) − a(k). -/
theorem pellScale_q_rec (k : Nat) :
    (pellScale (k + 2)).2 + (pellScale k).2 = 6 * (pellScale (k + 1)).2 := by
  simp only [pellScale]; omega

/-- Same start as A001541 (1, 3, …) and A001542 (0, 2, …), so the sequences coincide;
the first nine q are the page's scales. -/
theorem pellScale_values :
    (List.range 9).map (fun k => (pellScale k).2) = [0, 2, 12, 70, 408, 2378, 13860, 80782, 470832] ∧
    (List.range 9).map (fun k => (pellScale k).1) = [1, 3, 17, 99, 577, 3363, 19601, 114243, 665857] := by
  decide

/-- Mirror symmetry at every mirror scale q from A001542. -/
theorem pellScale_mirror (k n : Nat) (hn : n < (pellScale k).2)
    (ha : a n ≠ 0) (ha' : a ((pellScale k).1 * n % (pellScale k).2) ≠ 0) :
    a n = a ((pellScale k).1 * n % (pellScale k).2) :=
  mirror _ _ n (pellScale_pell k) hn ha ha'

/-- …and pairing twice returns n at every mirror scale. -/
theorem pellScale_partner_partner (k n : Nat) (hn : n < (pellScale k).2) :
    (pellScale k).1 * ((pellScale k).1 * n % (pellScale k).2) % (pellScale k).2 = n :=
  partner_partner _ _ n (pellScale_pell k) hn

end A338227

-- Sanity check against the published initial terms (computed, not part of the proof).
#eval (List.range 16).map (fun i => A338227.a (i + 2))  -- [0, 0, 0, 0, 2, 0, 2, 4, 1, 4, 0, 3, 8, 2, 7, 0]
#eval (A338227.a 20140, A338227.a 21096, A338227.a 40952, A338227.a 70588)
#print axioms A338227.pellScale_mirror
