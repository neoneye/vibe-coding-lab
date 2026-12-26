//! A small bold alphabet for the names of points, drawn with lines and simple curves.
use crate::raster::*;

/// Pixels per unit. A capital letter is 20 units high, a small letter 15, and a line is 4 wide.
const UNIT: f64 = 0.733;

/// Each letter: its width, then its strokes. A stroke begins with `-` (straight lines), `~` (a curve that is pulled
/// towards the points between its ends) or `o` (a closed curve). Then come the points: A, B, C... is x = 0, 1, 2...
/// and a to z is y = -5 to 20, so f is the base line.
fn strokes(c: char) -> (f64, &'static str) {
    match c {
        '0' => (15.0, "oChNhNxCx"),
        '1' => (9.0, "-HfHz-BsHx"),
        '2' => (15.0, "~CtCxNxNpDh-BhNh"),
        '3' => (15.0, "~CuCxMxMqGq~GqNqNhChBk"),
        '4' => (15.0, "-KfKz-KyBjOj"),
        '5' => (15.0, "-MxDxCp~CpEsNtNhChBk"),
        '6' => (15.0, "~LyCwCm oChNhNrCr"),
        '7' => (15.0, "-BxMxEf"),
        '8' => (15.0, "oDqMqMxDx oChNhNqCq"),
        '9' => (15.0, "oCnNnNxCx~EgNiNs"),
        'a' => (13.0, "oChLhLsCs-LfLu"),
        'b' => (13.0, "oChLhLsCs-CfCz"),
        'c' => (13.0, "~LpLsCsChLhLk"),
        'd' => (13.0, "oChLhLsCs-LfLz"),
        'e' => (13.0, "-CmLm~LmLsCsChLhKj"),
        'f' => (9.0, "~JxExEp-EpEf-AsIs"),
        'g' => (13.0, "oChLhLsCs-LuLh~LhLcCcCe"),
        'h' => (13.0, "-CfCz~CmCsLsLm-LmLf"),
        'i' => (4.0, "-CfCu-CwCz"),
        'j' => (6.0, "-EuEg~EgEcAc-EwEz"),
        'k' => (12.0, "-CfCz-CkKu-FnLf"),
        'l' => (4.0, "-CfCz"),
        'm' => (18.0, "-CfCu~CmCsJsJm-JmJf~JmJsQsQm-QmQf"),
        'n' => (13.0, "-CfCu~CmCsLsLm-LmLf"),
        'o' => (13.0, "oChLhLsCs"),
        'p' => (13.0, "oChLhLsCs-CaCu"),
        'q' => (13.0, "oChLhLsCs-LaLu"),
        'r' => (8.0, "-CfCu~CmCsIs"),
        's' => (13.0, "~KqJsCsCmLmLhChCj"),
        't' => (9.0, "-EyEk~EkEhIh-AsIs"),
        'u' => (13.0, "-CuCl~ClChLhLl-LfLu"),
        'v' => (13.0, "-BuGkLu"),
        'w' => (19.0, "-BuFkJtNkRu"),
        'x' => (13.0, "-BfLu-BuLf"),
        'y' => (13.0, "-LuEa-BuGi"),
        'z' => (12.0, "-BsKsBhLh"),
        'A' => (17.0, "-BfIuPf-ElMl"),
        'B' => (15.0, "-CfCz-CxHx~HxMxMqHq-HqCq~HqNqNhHh-HhCh"),
        'C' => (15.0, "~NtNxCxChNhNl"),
        'D' => (15.0, "-CfCz-CxFx~FxNxNhFh-FhCh"),
        'E' => (13.0, "-MxCxChMh-CqLq"),
        'F' => (13.0, "-MxCxCf-CqLq"),
        'G' => (15.0, "~NtNxCxChNhNn-NnHn"),
        'H' => (15.0, "-CfCz-NfNz-CpNp"),
        'I' => (4.0, "-CfCz"),
        'J' => (11.0, "~BkBhJhJm-JmJz"),
        'K' => (15.0, "-CfCz-CmMz-GqNf"),
        'L' => (13.0, "-CzChMh"),
        'M' => (18.0, "-CfCz-QfQz-CwJkQw"),
        'N' => (15.0, "-CfCz-NfNz-CxNh"),
        'O' => (16.0, "oChOhOxCx"),
        'P' => (15.0, "-CfCz-CxHx~HxNxNnHn-HnCn"),
        'Q' => (16.0, "oChOhOxCx-JkPf"),
        'R' => (15.0, "-CfCz-CxHx~HxNxNnHn-HnCn-HnNf"),
        'S' => (15.0, "~MuMxCxCpNpNhChBk"),
        'T' => (12.0, "-AxMx-GfGz"),
        'U' => (15.0, "-CzCk~CkChNhNk-NkNz"),
        'V' => (14.0, "-BzHkNz"),
        'W' => (22.0, "-BzGkLyQkVz"),
        'X' => (14.0, "-BfNz-BzNf"),
        'Y' => (14.0, "-BzHoNz-HoHf"),
        'Z' => (14.0, "-BxMxBhNh"),
        ' ' => (3.0, ""),
        '_' => (12.0, "-AcMc"),
        '-' => (8.0, "-BmHm"),
        '+' => (12.0, "-BnLn-GiGs"),
        '=' => (12.0, "-BkLk-BqLq"),
        '.' => (4.0, "-CfCj"),
        ',' => (4.0, "-DjBb"),
        ':' => (4.0, "-CfCj-CqCu"),
        '/' => (9.0, "-BdIz"),
        '#' => (16.0, "-EfGz-JfLz-BlNl-CrOr"),
        '(' => (6.0, "~FzAuAeFa"),
        ')' => (6.0, "~AzFuFeAa"),
        '!' => (4.0, "-CkCz-CfCi"),
        '?' => (12.0, "~BtBxKxKpFpFk-FfFi"),
        _ => (12.0, "-ChKhKxCxCf"),
    }
}

/// Writes a line of text with its middle at `at`.
pub fn draw(canvas: &mut Canvas, text: &str, at: Pt, color: [f32; 4]) {
    const GAP: f64 = 3.7;
    if text.is_empty() {
        return;
    }
    let text = || text.chars().take(200);
    let width: f64 = text().map(|c| strokes(c).0 + GAP).sum();
    let mut left = at.x - width * 0.5 * UNIT;
    let mut o = Outline::new();
    for c in text() {
        let (w, s) = strokes(c);
        add(&mut o, s, pt(left + GAP * 0.5 * UNIT, at.y - 11.4 * UNIT));
        left += (w + GAP) * UNIT;
    }
    canvas.stroke(&o, &Pen { join: Join::Miter(3.0), ..Pen::new(4.0 * UNIT) }, color);
}

fn add(o: &mut Outline, strokes: &str, origin: Pt) {
    let mut kind = b' ';
    let mut points: Vec<Pt> = Vec::new();
    let mut bytes = strokes.bytes().chain(*b" ");
    while let Some(b) = bytes.next() {
        if b.is_ascii_uppercase() {
            let y = bytes.next().unwrap_or(b'f');
            points.push(origin + pt((b - b'A') as f64, y as f64 - b'f' as f64) * UNIT);
            continue;
        }
        stroke(o, kind, &points);
        points.clear();
        kind = b;
    }
}

fn stroke(o: &mut Outline, kind: u8, p: &[Pt]) {
    let n = p.len();
    if n < 2 {
        return;
    }
    let middle = |a: Pt, b: Pt| (a + b) * 0.5;
    // a quarter turn from a to b that is pulled towards c
    let bend = |o: &mut Outline, a: Pt, c: Pt, b: Pt| o.curve_to(a + (c - a) * 0.56, b + (c - b) * 0.56, b);
    match kind {
        b'o' => {
            let mut from = middle(p[n - 1], p[0]);
            o.move_to(from);
            for i in 0..n {
                let to = middle(p[i], p[(i + 1) % n]);
                bend(o, from, p[i], to);
                from = to;
            }
            o.close();
        }
        b'~' => {
            let mut from = p[0];
            o.move_to(from);
            for i in 1..n - 1 {
                let to = if i + 2 == n { p[n - 1] } else { middle(p[i], p[i + 1]) };
                bend(o, from, p[i], to);
                from = to;
            }
        }
        _ => {
            o.move_to(p[0]);
            p[1..].iter().for_each(|&q| o.line_to(q));
        }
    }
}
