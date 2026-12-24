# How electric motors work

Six motors sawn open on a workbench, running, each with its circuit, its scope and
its torque curve underneath. A standalone page: open `index.html` in a browser; it
needs nothing from the network. The 3D picture needs WebGL 2. Without it, or after
pressing `V`, the page shows the cross-sections alone.

## The six benches

1. **A loop of wire in a magnet.** Force on each side of the loop, torque
   against angle, and why the current has to be reversed every half turn.
   Commutator on or off, one to three loops, brush gap and brush angle.
2. **The brushed DC motor.** Many coils and a commutator. Permanent-magnet,
   shunt or series field; steady DC, switched PWM or AC supply; stall, back-EMF,
   torque-speed line with the load curve and working point.
3. **The brushless motor.** Three phases with a floating star point. Six-step
   commutation from Hall sectors, sine drive locked to the rotor, current control
   in the rotor's frame with field weakening, or open loop that can fall out of
   step. Timing, pole count, back-EMF shape, cogging.
4. **The rotating field and the induction motor.** Three-phase stator and a
   squirrel cage. Disconnect phases, swap two, change frequency with or without
   constant V/f, change the rotor resistance; torque-speed curve and slip. One
   phase with a capacitor, and what a wrong capacitor does.
5. **The synchronous motor.** Load angle, pull-out, hunting, starting by
   frequency ramp or by damper cage, excitation and power factor, reluctance
   rotor.
6. **The stepper motor.** One-phase, two-phase, half and microstepping; chopper
   or plain resistor drive; ringing, ramps, lost steps.

Each bench has a cross-section view (drag the rotor to turn, hold or flick it),
a readout, a torque curve with the present working point, a scope, presets and
an animation-speed control. On "Auto" the animation is slowed so the rotor turns
about once every two seconds; the physics is not affected. 135 parameters
for the motors and 30 more for the picture.

## The motors in 3D

- Windings, laminations, magnets, commutator and brushes, cage, bearings and shaft
  follow the parameters: change the poles, slots, bars or turns and the motor is
  rebuilt. Cut it open, pull it apart, or turn the iron to glass.
- The wires glow with the current of the moment, and field lines lie in front of the
  iron. A bench oscilloscope shows the traces.
- The load stands behind the motor: brake, eddy-current disc, fan, bicycle wheel,
  bucket lift with coal, drill in oak, coffee grinder. The stepper prints a vase.
- Heat has a faster clock of its own. Above its class the lacquer smokes, and if you
  allow it the motor burns out.
- Four places to stand, a lamp to move, a strobe that freezes the rotor, sound at the
  true speed (off at the start), a PNG export and a link with all settings.
- One WebGL canvas moves to the bench that fills most of the window; the other
  benches keep a still picture.

## How it works

- Loop and brushed motor: torque constant from the coil geometry and the
  commutator's switching points; armature circuit with R, L, back-EMF and brush
  drop; field saturation as tanh for wound fields.
- Brushless: three phase currents, star point solved each step; in six-step the
  switched-off phase freewheels through its diode until its current is zero.
- Induction: per-phase equivalent circuit in Thévenin form, evaluated at the
  present slip; forward and backward sequence fields when phases are missing.
- Synchronous: torque from load angle with a reluctance term, a damper torque
  proportional to slip speed, and the swing equation.
- Stepper: two phase currents with L, R and back-EMF, sinusoidal torque
  constant, detent torque.
- Current control: two regulators in the rotor's frame, limited by the battery voltage.
- One phase and a capacitor: forward and backward fields from symmetrical components.
- Shaft: inertia, viscous drag, dry friction with sticking, and constant, linear,
  fan, hanging-weight and angle-dependent loads.
- Heat: one lump of copper per motor, warmed by I²R, cooled better when it turns.
- Field picture: magnetostatics on a polar grid of about 6,500 cells (2,600 in the
  opening picture), factored once
  and solved again for each frame's currents; the lines are contours of the vector
  potential. It is a picture only, the torque comes from the circuits.

The page's last panel lists what is simplified or left out.

URL parameters: `?bench=<id>&set=<…>&pic=<…>` is what "Copy link" makes,
`?look=plain` opens with the drawings alone, `?nogl` does without WebGL. For
screenshots: `?only=<loop|dc|bldc|im|sy|st>` shows one bench,
`?preset=<n>` applies that bench's n-th preset, `?pump=<frames>` runs that many
frames before the first paint, `?slow=<factor|auto>` sets the animation speed.
`window.__em` exposes the benches (`__em.by('dc')`, `__em.pump('dc', 600)`).

## Tests

    node test.mjs

The physics is in the `shared-code` script block. The tests check it against
textbook results: no-load and stall values, power balance, pull-out slip and
torque, synchronous lock and load angle, step counts and lost steps. They also check the
loads, the heat, the current control, the capacitor motor, the field solver and the
sound.
