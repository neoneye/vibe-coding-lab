//! The ten courses of `../rust`, more arenas after them, and one that the
//! visitor draws. Map characters are the courses' own.

use std::cell::Cell;

use crate::goal::Goal;
use crate::world::World;

#[path = "../../rust/src/course.rs"]
mod base;
pub use base::{Course, CourseParams, TaskSpec, DEFAULT_PARAMS, NO_TASK};

const RUSH_HOUR: &str = "\
######################################
#SSSSSS.......#..........#...........#
#SSSSSS.......#..........#...........#
#SSSSSS..................#...........#
#SSSSSS.......#..........#...........#
#SSSSSS.......#....##....#..........E#
#SSSSSS.......#....##....#..........E#
#SSSSSS.......#....##....#..........E#
#SSSSSS.......#..........#...........#
#SSSSSS.......#......................#
#SSSSSS.......#..........#...........#
#SSSSSS.......#..........#...........#
######################################";

const THREE_LOCKS: &str = "\
########################################
#...........#..........#..........#....#
#...........#..........#..........#....#
#SSS....P...#....#.....G..........#....#
#SSS........#....#.....#......P...#....#
#SSS........#....#.....#..........#....#
#SSS........G..........#..........#...E#
#SSS........#..........#...###....#....#
#SSS........#......P...#..........#....#
#SSS........#..........#..........G....#
#...........#..........#..........#....#
#...........#..........#..........#....#
########################################";

const ROUGHLY: &str = "\
##################################
#...................#............#
#...................#............#
#SSSS...##..........#............#
#SSSS...............#....#.......#
#SSSS...............G....#.......#
#SSSS........P......G....#......E#
#SSSS...............G....#.......#
#SSSS...............#....#.......#
#SSSS...##..........#............#
#...................#............#
#...................#............#
##################################";

const HARVEST: &str = "\
####################################
#..........#.......................#
#.FF....FF.#..............FFF....F.#
#.F...#.F..#......###............F.#
#.....#....#............#######....#
#.....#............................#
#.....#........SSSS.............F..#
#..............SSSS..........#.....#
#..............SSSS..........#.....#
#.....#######..........#.....#.....#
#......................#.....#.....#
#.FF......FF...........#..FF.....F.#
#..F........F..........#..F.....FF.#
####################################";

const PAINT: &str = "\
##############################
#SSS......#.........#........#
#SSS......#.........#........#
#SSS......#..................#
#SSS......#..................#
#.........#...###...#........#
#.........#...###...#........#
#.........#...###...#........#
#...................#........#
#...................#........#
#.........#.........#........#
#.........#.........#........#
##############################";

const HUDDLE: &str = "\
################################
#SSS........................SSS#
#SSS........................SSS#
#SSS.........######.........SSS#
#.......#..............#.......#
#.......#..............#.......#
#.......#..............#.......#
#.......#..............#.......#
#.......#..............#.......#
#SSS.........######.........SSS#
#SSS........................SSS#
#SSS........................SSS#
################################";

const SPREAD: &str = "\
################################
#..............................#
#..............................#
#.....##.......................#
#.....##.......................#
#.............SSSS.............#
#.............SSSS.............#
#.............SSSS.............#
#.............SSSS......##.....#
#.......................##.....#
#..............................#
#..............................#
################################";

const SCHOLARS: &str = "\
######################################
#........FFFFF...........#...........#
#........FFFFF...........#...........#
#........................#...........#
#SSS....#................#...........#
#SSS....#................G...........#
#SSS....#..........P.....G..........E#
#SSS....#................G...........#
#SSS....#................#...........#
#SSS.....................#...........#
#........FFFFF...........#...........#
#........FFFFF...........#...........#
######################################";

const GRAND_MAZE: &str = "\
#############################################
#SSS............#...#.#...#...............#.#
#SSS###########.#.#.#.#.#.#.#######.#####.#.#
#SSS....#.#...#.#.#.#.#.#...#.......#...#.#.#
#SSS###.#.#.#.#.#.#.#.#.#####.#######.###.#.#
#SSS#...#...#.....#.#.....#...#...........#.#
#SSS#.#############.###.###.###.###########.#
#...#.........#.............#...#.......#...#
###.###.#####.###..........##.#.#.#####.#.###
#.#...#...#.#...#.................#...#.#...#
#.###.#.#.#.###.##..........#######.###.#.#.#
#.#...#.......#.#...........#.....#...#.#.#.#
#.#.#####.#####.#.#.#.#####.#.###.#.#.#.###.#
#.#.#...#.#.....#.#.#.#.....#.#.#...#.#.....#
#.#.#.#.###.###.#.###.#.#####.#.####...####.#
#...#.#.....#.......#.#...#...#...........#.#
#.###.#######.###.#.#.###.#.###.#.#.....###.#
#.....#...........#.......#.....#.....#....E#
#############################################";


/// A course plus what this crate adds to it.
#[derive(Clone, Debug)]
pub struct Arena {
    pub course: Course,
    pub goal: Goal,
    pub reference: &'static str,
}

fn build() -> Vec<Arena> {
    let mut all: Vec<Arena> = base::courses()
        .iter()
        .enumerate()
        .map(|(i, c)| Arena { course: c.clone(), goal: Goal::Escape, reference: crate::reference::program_for(i).unwrap_or("") })
        .collect();
    let task = |degree, coef, x, tol| TaskSpec { degree, coef, x, tol };
    let mut add = |name, description, evolution, map, params, goal, reference| all.push(Arena { course: Course { name, description, evolution, map, params }, goal, reference });
    add(
        "Rush hour",
        "Forty-eight of them, two openings one cell wide. Everybody wants to go home at the same time.",
        "Evolution verifies this in the first generation.",
        RUSH_HOUR,
        CourseParams { swarm: 48, ticks: 260, ..DEFAULT_PARAMS },
        Goal::Escape,
        crate::reference::EXIT,
    );
    add(
        "Three locks",
        "Three gates in a row, each with its own sum a0 + a1 to solve.",
        "Evolution verified this in three runs of three, in generation 12, 32 and 54.",
        THREE_LOCKS,
        CourseParams { ticks: 160, task: task(1, (0, 99), (1, 1), 0), ..DEFAULT_PARAMS },
        Goal::Escape,
        crate::reference::GATE,
    );
    add(
        "Near enough",
        "The gate wants a0 + a1·x, but accepts any answer within 10. A swarm that forgets a0 still gets through.",
        "Evolution verified this in two runs of three, in generation 7 and 9; the third had not after 33.",
        ROUGHLY,
        CourseParams { task: task(1, (-9, 9), (-9, 9), 10), ..DEFAULT_PARAMS },
        Goal::Escape,
        crate::reference::GATE,
    );
    add(
        "Harvest",
        "No exit. Eat everything, in every corner.",
        "Evolution verifies this in the first generation.",
        HARVEST,
        CourseParams { ticks: 140, ..DEFAULT_PARAMS },
        Goal::Eat,
        EAT,
    );
    add(
        "Paint the floor",
        "Leave a mark on every cell of the floor. Four fifths of it counts as done.",
        "Evolution verified this in three runs of three, in generation 7, 16 and 20.",
        PAINT,
        CourseParams { ticks: 120, ..DEFAULT_PARAMS },
        Goal::Paint,
        PAINTER,
    );
    add(
        "Huddle",
        "They start in four corners and have to end up as one group, shoulder to shoulder.",
        "Evolution verifies this in the first generation.",
        HUDDLE,
        CourseParams { swarm: 16, ticks: 80, ..DEFAULT_PARAMS },
        Goal::Huddle,
        LEADER,
    );
    add(
        "Personal space",
        "They start in a heap. In the end nobody may stand closer than three cells to anybody else.",
        "Evolution verifies this in the first generation.",
        SPREAD,
        CourseParams { swarm: 14, ticks: 100, ..DEFAULT_PARAMS },
        Goal::Spread,
        LONER,
    );
    add(
        "Hungry scholars",
        "Too little energy for the way and a sum at the gate: first eat, then think, then leave.",
        "Evolution did not verify this in three runs of 32 to 42 generations; the reference program shows it is solvable.",
        SCHOLARS,
        CourseParams { energy: 30, food_energy: 60, ticks: 140, task: task(1, (0, 99), (1, 1), 0), ..DEFAULT_PARAMS },
        Goal::Escape,
        SCHOLAR,
    );
    add(
        "Grand maze",
        "Eighteen of them see five steps far. The marks they leave are the only map there is.",
        "Evolution verified this in one run of three, in generation 6; the others stopped after 25 seconds.",
        GRAND_MAZE,
        CourseParams { swarm: 18, ticks: 900, sense_radius: Some(5), ..DEFAULT_PARAMS },
        Goal::Escape,
        crate::reference::FOG,
    );
    add(
        "Your arena",
        "Drawn by you.",
        "Nobody has measured how far evolution gets here.",
        base::courses()[0].map,
        DEFAULT_PARAMS,
        Goal::Escape,
        crate::reference::EXIT,
    );
    all
}

/// Walk to the nearest food.
pub const EAT: &str = "\
mov $10,5   ; walk_to_kind
mov $11,3   ; food
f11 $0,$10
";

/// Count a visit on this cell, then go where the count is lowest.
pub const PAINTER: &str = "\
mov $10,14  ; read_mark here
mov $11,0
mov $12,0
f21 $0,$10
add $0,1
mov $10,13  ; mark
mov $11,$0
f11 $1,$10
mov $10,15  ; walk_to_lowest_mark
f01 $2,$10
";

/// Everybody walks to creature number 1, who walks to itself.
pub const LEADER: &str = "\
mov $10,7   ; walk_to_id
mov $11,1   ; the leader
f11 $0,$10
";

/// Walk away while somebody is closer than three cells.
pub const LONER: &str = "\
mov $10,6   ; sense_nearest
mov $11,2   ; creature -> $0 id, $1 distance
f12 $0,$10
mov $2,3
sub $2,$1
max $2,0
min $2,1    ; 1 when too close
lpb $2
  mov $10,4   ; walk_from_nearest_creature
  f01 $3,$10
  mov $4,$3
  mul $4,-1
  max $4,0
  min $4,1    ; 1 when stuck
  lpb $4
    mov $10,0   ; my_position
    f02 $5,$10
    add $7,1
    mul $5,3
    mul $6,5
    add $5,$6
    add $5,$7
    mov $10,1   ; step on a heading that changes
    mov $11,$5
    f11 $3,$10
  lpe
lpe
";

/// Eat below 30 energy; otherwise the exit, and the riddle while it is shut.
pub const SCHOLAR: &str = "\
mov $10,10  ; my_energy
f01 $0,$10
mov $1,30
sub $1,$0
max $1,0
min $1,1    ; 1 when hungry
mov $10,5   ; walk_to_kind
mov $11,3   ; food
lpb $1
  f11 $2,$10
lpe
mov $11,7   ; exit
f11 $2,$10
mov $1,$2
mul $1,-1
max $1,0
min $1,1    ; 1 when the way out is shut
lpb $1
  mov $11,4   ; unsolved problem
  f11 $2,$10
  mov $12,8   ; read_task -> $3 x, $4 a0, $5 a1
  f05 $3,$12
  mov $13,9   ; submit_answer
  mov $14,$5
  mul $14,$3
  add $14,$4
  f11 $9,$13
lpe
";

pub const LIMIT_W: usize = 48;
pub const LIMIT_H: usize = 24;
pub const LIMIT_SWARM: usize = 64;

thread_local! {
    // Arenas live as long as the program, like the ten courses. A redrawn
    // arena leaves the old one (a few kB) behind.
    static ARENAS: Cell<Option<(&'static [Arena], &'static [Course])>> = const { Cell::new(None) };
}

fn install(all: Vec<Arena>) -> (&'static [Arena], &'static [Course]) {
    let courses: Vec<Course> = all.iter().map(|a| a.course.clone()).collect();
    let pair: (&'static [Arena], &'static [Course]) = (Box::leak(all.into_boxed_slice()), Box::leak(courses.into_boxed_slice()));
    ARENAS.with(|a| a.set(Some(pair)));
    pair
}

fn all() -> (&'static [Arena], &'static [Course]) {
    ARENAS.with(|a| a.get()).unwrap_or_else(|| install(build()))
}

pub fn courses() -> &'static [Course] {
    all().1
}

pub fn arena(i: usize) -> &'static Arena {
    let a = all().0;
    &a[i.min(a.len() - 1)]
}

/// The arena the visitor draws is the last one.
pub fn custom_index() -> usize {
    all().0.len() - 1
}

/// `key value` lines, then `map` and the rows of the map.
pub fn describe(a: &Arena) -> String {
    let p = &a.course.params;
    format!(
        "goal {}\nswarm {}\nticks {}\nenergy {}\nfood {}\nsight {}\nmix {}\ndegree {}\ncoef {} {}\nx {} {}\ntol {}\nmap\n{}",
        a.goal.index(),
        p.swarm,
        p.ticks,
        p.energy,
        p.food_energy,
        p.sense_radius.unwrap_or(0),
        p.mix.is_some() as u8,
        p.task.degree,
        p.task.coef.0,
        p.task.coef.1,
        p.task.x.0,
        p.task.x.1,
        p.task.tol,
        a.course.map
    )
}

/// Replaces the last arena. Reads what `describe` writes.
pub fn set_custom(text: &str) -> Result<(), String> {
    let (head, map) = text.split_once("map\n").ok_or("no map")?;
    let map = map.trim_end();
    let mut params = DEFAULT_PARAMS;
    let mut goal = Goal::Escape;
    for line in head.lines().map(str::trim).filter(|l| !l.is_empty()) {
        let mut parts = line.split_whitespace();
        let key = parts.next().unwrap();
        let v: Vec<i64> = parts.map(|s| s.parse().map_err(|_| format!("bad number in '{}'", line))).collect::<Result<_, _>>()?;
        let a = *v.first().ok_or_else(|| format!("'{}' needs a number", key))?;
        let pair = || -> Result<(i64, i64), String> {
            let b = *v.get(1).ok_or_else(|| format!("'{}' needs two numbers", key))?;
            let lim = |n: i64| n.clamp(-1000, 1000);
            Ok((lim(a.min(b)), lim(a.max(b))))
        };
        match key {
            "goal" => goal = Goal::from_index(a.max(0) as usize),
            "swarm" => params.swarm = a.clamp(1, LIMIT_SWARM as i64) as usize,
            "ticks" => params.ticks = a.clamp(5, 2000) as u32,
            "energy" => params.energy = a.clamp(1, 10_000),
            "food" => params.food_energy = a.clamp(0, 10_000),
            "sight" => params.sense_radius = (a > 0).then_some(a.min(99) as u16),
            "mix" => params.mix = (a != 0).then_some(crate::reference::WANDERER),
            "degree" => params.task.degree = a.clamp(0, 3) as u8,
            "coef" => params.task.coef = pair()?,
            "x" => params.task.x = pair()?,
            "tol" => params.task.tol = a.clamp(0, 1_000_000),
            _ => return Err(format!("unknown setting '{}'", key)),
        }
    }
    let (w, h) = (map.lines().next().map_or(0, str::len), map.lines().count());
    if w < 5 || h < 5 || w > LIMIT_W || h > LIMIT_H {
        return Err(format!("the map must be between 5 × 5 and {} × {} cells", LIMIT_W, LIMIT_H));
    }
    World::from_map(map, params, 1, vec![])?;
    let has = |c: char| map.contains(c);
    match goal {
        Goal::Escape if !has('E') => return Err("this goal needs an exit on the map".into()),
        Goal::Eat if !has('F') => return Err("this goal needs food on the map".into()),
        Goal::Riddles if !has('P') => return Err("this goal needs a riddle on the map".into()),
        _ => {}
    }
    let mut arenas = all().0.to_vec();
    let last = arenas.last_mut().unwrap();
    last.course.map = Box::leak(map.to_string().into_boxed_str());
    last.course.params = params;
    last.goal = goal;
    install(arenas);
    Ok(())
}
