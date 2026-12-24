# Markdown in HTML: source and page, joined by ribbons

One HTML file carries its text as Markdown and sets it in type. The page shows both at
once, and the document it opens with explains how that works.

## Idea

- Left the source, right the page, optionally the HTML between them. A ribbon runs from
  every block of the source to what it became, in the colour of its kind, with the name of
  its HTML element on it. Letters that are typed fly along the ribbon.
- The tool comes first: it is ready at once, nothing moves at rest, and everything can be
  switched off under Look.

## Parts

- Documents: `<script type="text/markdown" data-doc=…>` blocks. `</script`, `<script` and
  `<!--` are written with a backslash after the `<` (`MiniMark.hide` and `unhide`).
- `shared-code`: `MiniMark`, a Markdown reader without a library. Blocks keep their line
  numbers, which the ribbons, the tick boxes and the joint scrolling need. `units` joins
  blocks between an opened and a closed HTML tag.
- Source: a transparent `textarea` over coloured lines with the same letters and wrapping.
  Only lines and blocks that differ are replaced.
- Ribbons: one small canvas per gap, drawn when something changes.
- `clean`: a list of allowed tags, attributes and addresses. All HTML passes through it
  before it reaches the page or a saved page. A content security policy blocks requests by
  scripts; pictures from the web wait for a click.

## Decisions

- Own reader in place of a library from a server: works offline, and a saved page can carry
  it (about 35 KB in all). Checked against marked 15.0.12 on 259 texts: 237 identical, 16
  differ in white space only, 6 differ, where CommonMark or HTML escaping is followed.
- "Hello, Markdown!" keeps its text and its HTML to the character; the copy button hands
  over an untouched document exactly as it stands in the file.
- `V` shows the document alone, with one button to copy it and one to go back to editing.
- Drafts are in local storage, per document, and can be switched off.
- The desk is dark by default because the ribbons glow there; day and system are choices.

## Limits

- No footnotes, no formulas. Colouring of the source is by simple rules and can be off in
  nested marks; the page itself is right.
- Text of 66,000 characters takes about 30 ms per key press.
