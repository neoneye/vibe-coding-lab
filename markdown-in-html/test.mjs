// node markdown-in-html/test.mjs
// Runs the shared-code block of index.html: the Markdown reader, and the text that a page carries.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const page = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const code = /<script id="shared-code">([\s\S]*?)<\/script>/.exec(page)[1];
const M = new Function(code + '\nreturn MiniMark;')();

let good = 0, bad = 0;
const same = (name, got, want) => { if (got === want) good++; else { bad++; console.log('FAIL', name, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); } };

// ── The document "Hello, Markdown!": its text, which the copy button hands over, and its HTML. Do not change. ──
const HELLO = "\n# Hello, Markdown!\n\nThis is a **standalone** HTML page that renders _Markdown_ on load.\n\n## Features\n\n- Lists like this one\n- [Links](https://example.com)\n- `inline code`\n- And more...\n\n## Code block\n\n```js\nfunction greet(name) {\n  return `Hello, ${name}!`;\n}\n```\n\n## Quote\n\n> Markdown makes writing for the web simple.\n\n## Table\n\n| Fruit  | Color  |\n|--------|--------|\n| Apple  | Red    |\n| Banana | Yellow |\n";
const HELLO_HTML = "<h1>Hello, Markdown!</h1>\n<p>This is a <strong>standalone</strong> HTML page that renders <em>Markdown</em> on load.</p>\n<h2>Features</h2>\n<ul>\n<li>Lists like this one</li>\n<li><a href=\"https://example.com\">Links</a></li>\n<li><code>inline code</code></li>\n<li>And more...</li>\n</ul>\n<h2>Code block</h2>\n<pre><code class=\"language-js\">function greet(name) {\n  return `Hello, ${name}!`;\n}\n</code></pre>\n<h2>Quote</h2>\n<blockquote>\n<p>Markdown makes writing for the web simple.</p>\n</blockquote>\n<h2>Table</h2>\n<table>\n<thead>\n<tr>\n<th>Fruit</th>\n<th>Color</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>Apple</td>\n<td>Red</td>\n</tr>\n<tr>\n<td>Banana</td>\n<td>Yellow</td>\n</tr>\n</tbody></table>\n";
const doc = id => M.unhide(new RegExp('<script type="text/markdown" data-doc="' + id + '"[^>]*>([^]*?)</script>').exec(page)[1]);
same('Hello: text', doc('hello'), HELLO);
same('Hello: HTML', M.render(doc('hello')), HELLO_HTML);

// ── What marked 15.0.12 makes of these texts (recorded in a browser), character for character. ──
const MARKED = [
  ["# a","<h1>a</h1>\n"],
  ["## b ##","<h2>b</h2>\n"],
  ["###### c","<h6>c</h6>\n"],
  ["####### d","<p>####### d</p>\n"],
  ["#x","<p>#x</p>\n"],
  ["# ","<h1></h1>\n"],
  ["#","<h1></h1>\n"],
  ["a\n===","<h1>a</h1>\n"],
  ["a\nb\n---","<h2>a\nb</h2>\n"],
  ["---","<hr>\n"],
  ["***","<hr>\n"],
  ["_ _ _","<hr>\n"],
  ["- - -","<hr>\n"],
  ["*a*","<p><em>a</em></p>\n"],
  ["**a**","<p><strong>a</strong></p>\n"],
  ["***a***","<p><em><strong>a</strong></em></p>\n"],
  ["_a_","<p><em>a</em></p>\n"],
  ["__a__","<p><strong>a</strong></p>\n"],
  ["a_b_c","<p>a_b_c</p>\n"],
  ["*a **b** c*","<p><em>a <strong>b</strong> c</em></p>\n"],
  ["**a *b* c**","<p><strong>a <em>b</em> c</strong></p>\n"],
  ["*a","<p>*a</p>\n"],
  ["**a*","<p>*<em>a</em></p>\n"],
  ["*a**","<p><em>a</em>*</p>\n"],
  ["a*b*c","<p>a<em>b</em>c</p>\n"],
  ["** a **","<p>** a **</p>\n"],
  ["*(a)*","<p><em>(a)</em></p>\n"],
  ["a*\"b\"*","<p>a*&quot;b&quot;*</p>\n"],
  ["***a** b*","<p><em><strong>a</strong> b</em></p>\n"],
  ["***a* b**","<p><strong><em>a</em> b</strong></p>\n"],
  ["*a*b*","<p><em>a</em>b*</p>\n"],
  ["**a**b","<p><strong>a</strong>b</p>\n"],
  ["foo***bar***baz","<p>foo<em><strong>bar</strong></em>baz</p>\n"],
  ["~~a~~","<p><del>a</del></p>\n"],
  ["~a~","<p><del>a</del></p>\n"],
  ["~~a ~~b","<p>~~a ~~b</p>\n"],
  ["`a`","<p><code>a</code></p>\n"],
  ["`` a`b ``","<p><code>a`b</code></p>\n"],
  ["` a `","<p><code>a</code></p>\n"],
  ["`a","<p>`a</p>\n"],
  ["` `` `","<p><code>``</code></p>\n"],
  ["\\*a\\*","<p>*a*</p>\n"],
  ["\\a","<p>\\a</p>\n"],
  ["a\\\nb","<p>a<br>b</p>\n"],
  ["a  \nb","<p>a<br>b</p>\n"],
  ["a\nb","<p>a\nb</p>\n"],
  ["[a](b)","<p><a href=\"b\">a</a></p>\n"],
  ["[a](b \"t\")","<p><a href=\"b\" title=\"t\">a</a></p>\n"],
  ["[a](b 't')","<p><a href=\"b\" title=\"t\">a</a></p>\n"],
  ["[a](<b c>)","<p><a href=\"b%20c\">a</a></p>\n"],
  ["[a](b c)","<p>[a](b c)</p>\n"],
  ["[a]()","<p><a href=\"\">a</a></p>\n"],
  ["[a](b(c)d)","<p><a href=\"b(c)d\">a</a></p>\n"],
  ["![a](b)","<p><img src=\"b\" alt=\"a\"></p>\n"],
  ["![a *b*](c \"t\")","<p><img src=\"c\" alt=\"a b\" title=\"t\"></p>\n"],
  ["[![a](b)](c)","<p><a href=\"c\"><img src=\"b\" alt=\"a\"></a></p>\n"],
  ["[a][b]\n\n[b]: /u \"T\"","<p><a href=\"/u\" title=\"T\">a</a></p>\n"],
  ["[b]\n\n[b]: /u","<p><a href=\"/u\">b</a></p>\n"],
  ["[b][]\n\n[B]: <u v>","<p><a href=\"u%20v\">b</a></p>\n"],
  ["[a][nope]","<p>[a][nope]</p>\n"],
  ["[a]: x\n[b]: y\n\n[a] [b]","<p><a href=\"x\">a</a> <a href=\"y\">b</a></p>\n"],
  ["[a]: /u\nnot title [a]","<p>not title <a href=\"/u\">a</a></p>\n"],
  ["![a][b]\n\n[b]: /u","<p><img src=\"/u\" alt=\"a\"></p>\n"],
  ["*[a*](b)","<p>*<a href=\"b\">a*</a></p>\n"],
  ["[a`](b)`]","<p>[a<code>](b)</code>]</p>\n"],
  ["<http://a.b>","<p><a href=\"http://a.b\">http://a.b</a></p>\n"],
  ["<a@b.cc>","<p><a href=\"mailto:a@b.cc\">a@b.cc</a></p>\n"],
  ["http://a.bc/d.","<p><a href=\"http://a.bc/d\">http://a.bc/d</a>.</p>\n"],
  ["www.a.bc","<p><a href=\"http://www.a.bc\">www.a.bc</a></p>\n"],
  ["(https://a.bc/x)","<p>(<a href=\"https://a.bc/x\">https://a.bc/x</a>)</p>\n"],
  ["me@a.bc","<p><a href=\"mailto:me@a.bc\">me@a.bc</a></p>\n"],
  ["https://a.bc/(x)","<p><a href=\"https://a.bc/(x)\">https://a.bc/(x)</a></p>\n"],
  ["- a\n- b","<ul>\n<li>a</li>\n<li>b</li>\n</ul>\n"],
  ["- a\n\n- b","<ul>\n<li><p>a</p>\n</li>\n<li><p>b</p>\n</li>\n</ul>\n"],
  ["- a\n  - b\n    - c\n- d","<ul>\n<li>a<ul>\n<li>b<ul>\n<li>c</li>\n</ul>\n</li>\n</ul>\n</li>\n<li>d</li>\n</ul>\n"],
  ["1. a\n2. b","<ol>\n<li>a</li>\n<li>b</li>\n</ol>\n"],
  ["3. a\n4. b","<ol start=\"3\">\n<li>a</li>\n<li>b</li>\n</ol>\n"],
  ["1) a\n2) b","<ol>\n<li>a</li>\n<li>b</li>\n</ol>\n"],
  ["- a\n+ b","<ul>\n<li>a</li>\n</ul>\n<ul>\n<li>b</li>\n</ul>\n"],
  ["* a\n\n  b","<ul>\n<li><p>a</p>\n<p>b</p>\n</li>\n</ul>\n"],
  ["- a\n\n\n- b","<ul>\n<li><p>a</p>\n</li>\n<li><p>b</p>\n</li>\n</ul>\n"],
  ["- a\nb","<ul>\n<li>a\nb</li>\n</ul>\n"],
  ["-\n- b","<ul>\n<li></li>\n<li>b</li>\n</ul>\n"],
  ["- a\n\n      code","<ul>\n<li><p>a</p>\n<pre><code>code\n</code></pre>\n</li>\n</ul>\n"],
  ["1. a\n\n   b\n2. c","<ol>\n<li><p>a</p>\n<p>b</p>\n</li>\n<li><p>c</p>\n</li>\n</ol>\n"],
  ["- [ ] a\n- [x] b","<ul>\n<li><input disabled=\"\" type=\"checkbox\"> a</li>\n<li><input checked=\"\" disabled=\"\" type=\"checkbox\"> b</li>\n</ul>\n"],
  ["- > q","<ul>\n<li><blockquote>\n<p>q</p>\n</blockquote>\n</li>\n</ul>\n"],
  ["- # h","<ul>\n<li><h1>h</h1>\n</li>\n</ul>\n"],
  ["- ```\n  c\n  ```","<ul>\n<li><pre><code>c\n</code></pre>\n</li>\n</ul>\n"],
  ["a\n- b","<p>a</p>\n<ul>\n<li>b</li>\n</ul>\n"],
  ["a\n1. b","<p>a</p>\n<ol>\n<li>b</li>\n</ol>\n"],
  ["a\n2. b","<p>a\n2. b</p>\n"],
  ["- a\n  b\n\n  c\n- d","<ul>\n<li><p>a\nb</p>\n<p>c</p>\n</li>\n<li><p>d</p>\n</li>\n</ul>\n"],
  ["10. a\n    b","<ol start=\"10\">\n<li>a\nb</li>\n</ol>\n"],
  ["-   a\n\n    b","<ul>\n<li><p>a</p>\n<p>b</p>\n</li>\n</ul>\n"],
  ["- a\n\n  - b\n\n    c\n- d","<ul>\n<li><p>a</p>\n<ul>\n<li><p>b</p>\n<p>c</p>\n</li>\n</ul>\n</li>\n<li><p>d</p>\n</li>\n</ul>\n"],
  ["- a\n-\n- c","<ul>\n<li>a</li>\n<li></li>\n<li>c</li>\n</ul>\n"],
  ["- a\n---\nb","<ul>\n<li>a</li>\n</ul>\n<hr>\n<p>b</p>\n"],
  ["* a\n  * b\n* c","<ul>\n<li>a<ul>\n<li>b</li>\n</ul>\n</li>\n<li>c</li>\n</ul>\n"],
  ["> a","<blockquote>\n<p>a</p>\n</blockquote>\n"],
  ["> a\n> b","<blockquote>\n<p>a\nb</p>\n</blockquote>\n"],
  ["> a\nb","<blockquote>\n<p>a\nb</p>\n</blockquote>\n"],
  [">a","<blockquote>\n<p>a</p>\n</blockquote>\n"],
  ["> # h\n> - x\n> - y","<blockquote>\n<h1>h</h1>\n<ul>\n<li>x</li>\n<li>y</li>\n</ul>\n</blockquote>\n"],
  ["> a\n\n> b","<blockquote>\n<p>a</p>\n</blockquote>\n<blockquote>\n<p>b</p>\n</blockquote>\n"],
  ["> > a","<blockquote>\n<blockquote>\n<p>a</p>\n</blockquote>\n</blockquote>\n"],
  ["> a\n>\n> b","<blockquote>\n<p>a</p>\n<p>b</p>\n</blockquote>\n"],
  ["> - a\nb","<blockquote>\n<ul>\n<li>a\nb</li>\n</ul>\n</blockquote>\n"],
  ["> ```\n> c\n> ```","<blockquote>\n<pre><code>c\n</code></pre>\n</blockquote>\n"],
  [">","<blockquote>\n</blockquote>\n"],
  ["> a\n---","<blockquote>\n<p>a</p>\n</blockquote>\n<hr>\n"],
  ["> a\n===","<blockquote>\n<p>a\n===</p>\n</blockquote>\n"],
  ["    code","<pre><code>code\n</code></pre>\n"],
  ["    a\n\n    b","<pre><code>a\n\nb\n</code></pre>\n"],
  ["```\na\n```","<pre><code>a\n</code></pre>\n"],
  ["```js\na < b && c\n```","<pre><code class=\"language-js\">a &lt; b &amp;&amp; c\n</code></pre>\n"],
  ["~~~\na\n~~~","<pre><code>a\n</code></pre>\n"],
  ["````\n```\n````","<pre><code>```\n</code></pre>\n"],
  ["```\na","<pre><code>a\n</code></pre>\n"],
  ["  ```\n  a\n   b\n  ```","<pre><code>a\n b\n</code></pre>\n"],
  ["```\n\n```","<pre><code>\n</code></pre>\n"],
  ["```\n```","<pre><code>\n</code></pre>\n"],
  ["```js title\nx\n```","<pre><code class=\"language-js\">x\n</code></pre>\n"],
  ["\tcode","<pre><code>code\n</code></pre>\n"],
  ["\t\tcode","<pre><code>\tcode\n</code></pre>\n"],
  ["| a | b |\n|---|---|\n| c | d |","<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody></table>\n"],
  ["a | b\n---|---\nc | d","<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody></table>\n"],
  ["| a | b |\n|:--|--:|\n| c | d |","<table>\n<thead>\n<tr>\n<th align=\"left\">a</th>\n<th align=\"right\">b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td align=\"left\">c</td>\n<td align=\"right\">d</td>\n</tr>\n</tbody></table>\n"],
  ["| a | b |\n|:-:|---|\n| c |","<table>\n<thead>\n<tr>\n<th align=\"center\">a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td align=\"center\">c</td>\n<td></td>\n</tr>\n</tbody></table>\n"],
  ["| a | b |\n|---|---|\n| c | d | e |","<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody></table>\n"],
  ["| a |\n|---|","<table>\n<thead>\n<tr>\n<th>a</th>\n</tr>\n</thead>\n</table>\n"],
  ["| a \\| x | b |\n|---|---|\n| `c \\| d` | *e* |","<table>\n<thead>\n<tr>\n<th>a | x</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td><code>c | d</code></td>\n<td><em>e</em></td>\n</tr>\n</tbody></table>\n"],
  ["t\n| a | b |\n|---|---|\n| c | d |","<p>t</p>\n<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody></table>\n"],
  ["| a | b |\n|---|---|\n| c | d |\n\nx","<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody></table>\n<p>x</p>\n"],
  ["| a | b |\n|---|---|\n| c | d |\n> x","<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody></table>\n<blockquote>\n<p>x</p>\n</blockquote>\n"],
  ["a | b\n---","<h2>a | b</h2>\n"],
  ["| a | b |\n|---|","<p>| a | b |\n|---|</p>\n"],
  ["a <b>c</b> d","<p>a <b>c</b> d</p>\n"],
  ["<b>c</b>","<p><b>c</b></p>\n"],
  ["a <!-- c --> b","<p>a <!-- c --> b</p>\n"],
  ["a < b > c","<p>a &lt; b &gt; c</p>\n"],
  ["<script>\n*a*\n<\/script>\nb","<script>\n*a*\n<\/script>\n<p>b</p>\n"],
  ["<a href=\"x\">y</a>","<p><a href=\"x\">y</a></p>\n"],
  ["<http:a","<p>&lt;http:a</p>\n"],
  ["a<br/>b","<p>a<br/>b</p>\n"],
  ["&copy; &amp; &#35; & &x","<p>&copy; &amp; &#35; &amp; &amp;x</p>\n"],
  ["\"a\" 'b'","<p>&quot;a&quot; &#39;b&#39;</p>\n"],
  ["a & b","<p>a &amp; b</p>\n"],
  ["&lt;b&gt;","<p>&lt;b&gt;</p>\n"],
  ["a -- b ... c","<p>a -- b ... c</p>\n"],
  ["\\&copy;","<p>&amp;copy;</p>\n"],
  ["é*ü*","<p>é<em>ü</em></p>\n"],
  ["日本*語*","<p>日本<em>語</em></p>\n"],
  ["😀*a*","<p>😀<em>a</em></p>\n"],
  ["*😀*","<p><em>😀</em></p>\n"],
  ["“*a*”","<p>“<em>a</em>”</p>\n"],
  ["$*a*$","<p>$<em>a</em>$</p>\n"],
  ["Hello\n\n\nWorld","<p>Hello</p>\n<p>World</p>\n"],
  ["a\n\n\n","<p>a</p>\n"],
  ["",""],
  ["\n\n",""],
  ["a\tb","<p>a\tb</p>\n"],
  ["- a\tb","<ul>\n<li>a\tb</li>\n</ul>\n"],
  [">\ta","<blockquote>\n<p>a</p>\n</blockquote>\n"],
  ["# a\nb\n# c\nd","<h1>a</h1>\n<p>b</p>\n<h1>c</h1>\n<p>d</p>\n"],
  ["a\n# b","<p>a</p>\n<h1>b</h1>\n"],
  ["a\n***\nb","<p>a</p>\n<hr>\n<p>b</p>\n"],
  ["a\n```\nb\n```\nc","<p>a</p>\n<pre><code>b\n</code></pre>\n<p>c</p>\n"],
  ["- a\n\nb","<ul>\n<li>a</li>\n</ul>\n<p>b</p>\n"],
  ["- a\n\n\n  b","<ul>\n<li><p>a</p>\n<p>b</p>\n</li>\n</ul>\n"],
  ["1. a\n   - b\n   - c\n2. d","<ol>\n<li>a<ul>\n<li>b</li>\n<li>c</li>\n</ul>\n</li>\n<li>d</li>\n</ol>\n"],
  ["1. a\n- b","<ol>\n<li>a</li>\n</ol>\n<ul>\n<li>b</li>\n</ul>\n"],
  ["*a\nb*","<p><em>a\nb</em></p>\n"],
  ["**a\nb**","<p><strong>a\nb</strong></p>\n"],
  ["`a\nb`","<p><code>a b</code></p>\n"],
  ["[a\nb](c)","<p><a href=\"c\">a\nb</a></p>\n"],
  ["a\n\n    b\n\nc","<p>a</p>\n<pre><code>b\n</code></pre>\n<p>c</p>\n"],
  ["\\# a","<p># a</p>\n"],
  ["1\\. a","<p>1. a</p>\n"],
  ["* * *","<hr>\n"],
  ["+ a","<ul>\n<li>a</li>\n</ul>\n"],
  ["- a\n\n  > b\n\n  c","<ul>\n<li><p>a</p>\n<blockquote>\n<p>b</p>\n</blockquote>\n<p>c</p>\n</li>\n</ul>\n"],
  ["- **a**: b\n- `c`","<ul>\n<li><strong>a</strong>: b</li>\n<li><code>c</code></li>\n</ul>\n"],
  ["*a* *b* **c**","<p><em>a</em> <em>b</em> <strong>c</strong></p>\n"],
  ["__a__b","<p>__a__b</p>\n"],
  ["_a_ _b_","<p><em>a</em> <em>b</em></p>\n"],
  ["*a_b*","<p><em>a_b</em></p>\n"],
  ["**a:**b","<p>**a:**b</p>\n"],
  ["**a:** b","<p><strong>a:</strong> b</p>\n"],
  ["a**b:**c","<p>a**b:**c</p>\n"],
  ["***","<hr>\n"],
  ["* a *","<ul>\n<li>a *</li>\n</ul>\n"],
  ["_(a)_","<p><em>(a)</em></p>\n"],
  ["[link]( /x )","<p><a href=\"/x\">link</a></p>\n"],
  ["[a](/x \"a \\\"b\\\"\")","<p><a href=\"/x\" title=\"a &quot;b&quot;\">a</a></p>\n"],
  ["[a](x)[b](y)","<p><a href=\"x\">a</a><a href=\"y\">b</a></p>\n"],
  ["[ ]","<p>[ ]</p>\n"],
  ["[]","<p>[]</p>\n"],
  ["[x] a","<p>[x] a</p>\n"],
  ["!a","<p>!a</p>\n"],
  ["![","<p>![</p>\n"],
  ["!\\[a](b)","<p>![a](b)</p>\n"],
  ["[a]\\(b)","<p>[a](b)</p>\n"],
  ["<b>*a*</b>","<p><b><em>a</em></b></p>\n"],
  ["https://a.bc/*x*","<p><a href=\"https://a.bc/*x\">https://a.bc/*x</a>*</p>\n"],
  ["**https://a.bc**","<p><strong><a href=\"https://a.bc\">https://a.bc</a></strong></p>\n"],
  ["[https://a.bc](x)","<p><a href=\"x\">https://a.bc</a></p>\n"],
  ["a@b","<p>a@b</p>\n"],
  ["ftp://a.bc","<p><a href=\"ftp://a.bc\">ftp://a.bc</a></p>\n"],
  ["http://","<p>http://</p>\n"],
  ["`<b>`","<p><code>&lt;b&gt;</code></p>\n"],
  ["`&amp;`","<p><code>&amp;amp;</code></p>\n"],
  ["`\\*`","<p><code>\\*</code></p>\n"],
  ["[a](x%20y)","<p><a href=\"x%20y\">a</a></p>\n"],
  ["[a](x y)","<p>[a](x y)</p>\n"],
  ["[ä](ö)","<p><a href=\"%C3%B6\">ä</a></p>\n"],
  ["- a\n   - b","<ul>\n<li>a<ul>\n<li>b</li>\n</ul>\n</li>\n</ul>\n"],
  ["- a\n - b\n  - c","<ul>\n<li>a</li>\n<li>b</li>\n<li>c</li>\n</ul>\n"],
  ["1. a\n 2. b","<ol>\n<li>a</li>\n<li>b</li>\n</ol>\n"],
  ["# a *b* `c` [d](e)","<h1>a <em>b</em> <code>c</code> <a href=\"e\">d</a></h1>\n"],
  ["# [a](b) #","<h1><a href=\"b\">a</a></h1>\n"],
  ["a\\","<p>a\\</p>\n"],
  ["a\\\\","<p>a\\</p>\n"],
  ["***a***b","<p><em><strong>a</strong></em>b</p>\n"],
  ["**a***","<p><strong>a</strong>*</p>\n"],
  ["*a***","<p><em>a</em>**</p>\n"],
  ["a * b * c","<p>a * b * c</p>\n"],
  ["2 * 3 * 4","<p>2 * 3 * 4</p>\n"],
  ["snake_case_word","<p>snake_case_word</p>\n"],
  ["_a_b_","<p><em>a_b</em></p>\n"],
  ["**bold**text**bold**","<p><strong>bold</strong>text<strong>bold</strong></p>\n"],
  ["- a\n- b\n\nc\n- d","<ul>\n<li>a</li>\n<li>b</li>\n</ul>\n<p>c</p>\n<ul>\n<li>d</li>\n</ul>\n"],
  ["- a\n\n1. b","<ul>\n<li>a</li>\n</ul>\n<ol>\n<li>b</li>\n</ol>\n"],
  ["| `a|b` | c |\n|--|--|\n| d | e |","<p>| <code>a|b</code> | c |\n|--|--|\n| d | e |</p>\n"],
  ["| a | b |\n|--|--|\n| | x |","<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody><tr>\n<td></td>\n<td>x</td>\n</tr>\n</tbody></table>\n"],
  ["| **a** | [b](c) |\n|--|--|\n| ![d](e) | f<br>g |","<table>\n<thead>\n<tr>\n<th><strong>a</strong></th>\n<th><a href=\"c\">b</a></th>\n</tr>\n</thead>\n<tbody><tr>\n<td><img src=\"e\" alt=\"d\"></td>\n<td>f<br>g</td>\n</tr>\n</tbody></table>\n"]
];
for (const [text, html] of MARKED) same(JSON.stringify(text), M.render(text), html);

// ── Where marked differs, CommonMark decides. ──
const COMMONMARK = [
  ['[a [b](c) d](e)', '<p>[a <a href="c">b</a> d](e)</p>\n'], // no link inside a link
  ['- \n\n  a', '<ul>\n<li></li>\n</ul>\n<p>a</p>\n'],
  ['- a\n> q', '<ul>\n<li>a</li>\n</ul>\n<blockquote>\n<p>q</p>\n</blockquote>\n'],
  ['[a](x?a=1&b=2)', '<p><a href="x?a=1&amp;b=2">a</a></p>\n'],
  ['\t\tcode', '<pre><code>\tcode\n</code></pre>\n'],
  ['```\n\tall:\n\t\tgo\n```', '<pre><code>\tall:\n\t\tgo\n</code></pre>\n'] // tabs in code stay tabs
];
for (const [text, html] of COMMONMARK) same(JSON.stringify(text), M.render(text), html);

// ── Settings ──
same('every Enter breaks', M.render('a\nb', { breaks: true }), '<p>a<br>b</p>\n');
same('curly quotes', M.render('"It\'s" -- *"so"*... `"a"`', { smart: true }), '<p>\u201cIt\u2019s\u201d \u2013 <em>\u201cso\u201d</em>\u2026 <code>&quot;a&quot;</code></p>\n');
same('marks do not change the words', M.render(HELLO, { marks: true }).replace(/ data-(?:m|line)="[^"]*"/g, ''), HELLO_HTML);

// ── A text inside a page survives, whatever is in it ──
for (const t of ['', '\n\n', 'a </script> b', '<\\/script>', '<\\\\/SCRIPT <script <!-- -->', 'x\n', HELLO]) {
  same('carried: ' + JSON.stringify(t), M.extract('<!DOCTYPE html>\n' + M.embed(t) + '\n</html>'), t);
  same('closes once: ' + JSON.stringify(t), M.embed(t).match(/<\/script/gi).length, 1);
}
same('no Markdown inside', M.extract('<p>hello</p>'), null);

// ── Lines: every block knows where it came from, and joined HTML blocks stay together ──
const u = M.units(M.read('# a\n\n<details>\n\n*b*\n\n</details>\n\nc\nd'));
same('units', JSON.stringify(u.map(x => [x.k, x.a, x.b])), '[["h",0,0],["html",2,6],["p",8,9]]');
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
const BITS = ['# ', '- ', '1. ', '> ', '  ', '    ', '```', '\n', '\n', '\n\n', '*', '**', '_', '`', '[a]', '(b)', '|', '---', '~~', '<b>', '</b>', '<div>', 'a', 'b c', '\t', '\\', '!', '&amp;', 'www.a.b', '===', '[ ] ', ': '];
let odd = '';
for (let i = 0; i < 20000 && !odd; i++) {
  let s = ''; for (let k = rnd(14) + 1; k--;) s += BITS[rnd(BITS.length)];
  try { const d = M.read(s); let last = -1; for (const b of d.blocks) { if (b.a <= last || b.b < b.a) odd = s; last = b.b; M.write(d, b); } } catch (e) { odd = s + ' ' + e; }
}
same('20,000 scrambled texts are read, blocks in order', odd, '');

// ── Long, nasty lines take no time ──
for (const [name, s] of [['stars', '*a '.repeat(4000)], ['brackets', '[a]('.repeat(1500)], ['quotes', '>'.repeat(400) + 'a'], ['lazy lines', '> a\n' + 'b\n'.repeat(2000)]]) {
  const t = Date.now(); M.render(s); same('quick: ' + name, Date.now() - t < 3000, true);
}

console.log(good + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
