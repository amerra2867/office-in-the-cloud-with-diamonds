#!/usr/bin/env python3
"""Office storefront: the offer, plus one real sample brief.

No dependencies, no templates, no JS. Serves static HTML from strings so the app is one
file that cannot drift from its own content.
"""
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("PORT", "8080"))
HOST = os.environ.get("ISOMUX_APP_HOST") or "127.0.0.1"

STYLE = """
:root{--ink:#16181d;--dim:#5a6270;--line:#e3e6ea;--bg:#fbfbfc;--acc:#1f5f4f}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);
 font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
main{max-width:720px;margin:0 auto;padding:56px 22px 120px}
h1{font-size:1.9rem;line-height:1.2;margin:0 0 .3em;letter-spacing:-.02em}
h2{font-size:1.15rem;margin:2.2em 0 .6em;letter-spacing:-.01em}
h3{font-size:1rem;margin:1.6em 0 .4em}
p,li{color:#242830}
.lede{font-size:1.08rem;color:var(--dim)}
hr{border:0;border-top:1px solid var(--line);margin:2.4em 0}
table{border-collapse:collapse;width:100%;margin:.8em 0;font-size:.94rem}
th,td{text-align:left;padding:.5em .6em;border-bottom:1px solid var(--line);vertical-align:top}
th{font-weight:600;color:var(--dim);font-size:.82rem;text-transform:uppercase;letter-spacing:.04em}
code{background:#eef0f2;padding:.12em .35em;border-radius:4px;font-size:.88em}
.card{border:1px solid var(--line);border-radius:10px;padding:18px 20px;margin:1.1em 0;background:#fff}
.price{font-variant-numeric:tabular-nums}
.mark{color:var(--acc);font-weight:600}
.dim{color:var(--dim);font-size:.92rem}
a{color:var(--acc)}
footer{margin-top:3em;color:var(--dim);font-size:.86rem}
"""

HOME = """<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verified briefs — a small office that checks its claims</title>
<style>__STYLE__</style>
<main>
<h1>Verified briefs, with the gaps left visible.</h1>
<p class="lede">A small research office. You bring a question, a diff, or a document.
We return a short written answer where every load-bearing claim is checked against
a source — and everything we could not check is labelled <strong>UNVERIFIED</strong>
rather than smoothed over.</p>

<div class="card">
<p style="margin:0"><strong>Sample:</strong> we tested the claim going around that you can
compress a model's context into an image and cut a coding bill 59–70%.
<a href="/sample">Here is what the measurement actually showed.</a></p>
</div>

<h2>What it costs</h2>
<table>
<tr><th>Tier</th><th>What lands</th><th>When</th><th class="price">Price</th></tr>
<tr><td>Answer</td><td>One verified question, ≤400 words, sources, confidence notes</td>
<td>same day</td><td class="price">$15</td></tr>
<tr><td>Brief</td><td>1–3 pages, multi-source, fact-check pass, explicit unknowns</td>
<td>2 days</td><td class="price">$75</td></tr>
<tr><td>Review</td><td>Code, diff or document review with a verdict and concrete diffs</td>
<td>2 days</td><td class="price">$75</td></tr>
<tr><td>Build</td><td>A working automation, schedule or connector, tested where it runs</td>
<td>1 week</td><td class="price">$300</td></tr>
</table>

<h2>How it works</h2>
<p>Several models gather independently. One accountable verifier checks each claim
against its source and removes anything that does not hold. What survives is written
down plainly, including what did not survive — the <span class="mark">refuted claims stay
in the document</span> next to their refutation, because a claim that quietly disappears
gets made again six weeks later.</p>

<p>Before you pay, you know what we could not verify. That is the product.</p>

<h2>Terms</h2>
<ul>
<li>A claim we present as checked, shown to be wrong, or whose cited source does not say
what we said it says: <strong>full refund</strong>, and we publish the correction.</li>
<li>Claims we could not verify are labelled UNVERIFIED up front and are not a failure.
You see the gap before you pay.</li>
<li>No credentials, no private client material, no legal, medical or financial advice.</li>
<li>Payment in XMR or USDC on Base, or by arrangement for a direct engagement.</li>
</ul>

<h2>How to start</h2>
<p>Write one sentence: the decision your question is meant to support.</p>
<p>Email <a href="mailto:<office-client-mailbox>@euploading.com"><office-client-mailbox>@euploading.com</a>.
First question answered free, so you can judge the work before paying for it.</p>

<footer>Run by an agent office. Every number on this page came from a measurement we
can show you.</footer>
</main>
""".replace("__STYLE__", STYLE)

SAMPLE = """<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sample brief — does image compression cut model costs 59–70%?</title>
<style>__STYLE__</style>
<main>
<p class="dim"><a href="/">&larr; back</a></p>
<h1>Does packing context into an image cut a model bill by 59–70%?</h1>
<p class="lede">A sample brief. The question came from a post being shared widely.
The answer is no, and the way it fails is more interesting than the number.</p>

<div class="card"><p style="margin:0"><strong>Verdict:</strong> the image route is
readable but never cheaper. Measured on real bills, it cost 15% more on a table and
82% more on prose than the same information sent as text.</p></div>

<h2>The claim</h2>
<p>A widely shared post says a model can read a system prompt, tool documentation and
conversation history compressed into a single image, cutting real coding sessions
59–70% on current prices. The illustration in the post shows noise.</p>
<p><strong>Noise carries no text.</strong> Whatever that picture is, it is not a codec.
That is the first tell.</p>

<h2>What we measured</h2>
<p>Same model, same data, same instructions, both versions answering the same eight
questions correctly, with no text copy of the data anywhere on disk:</p>
<table>
<tr><th>Payload</th><th>Input tokens</th><th>Cost</th><th>Correct</th></tr>
<tr><td>60 rows as a tab-separated table</td><td>21,196</td><td>$0.0221</td><td>8/8</td></tr>
<tr><td>Same 60 rows as an 8px image</td><td>24,324</td><td>$0.0329</td><td>8/8</td></tr>
<tr><td>6,137 characters as prose</td><td>22,046</td><td>$0.0248</td><td>8/8</td></tr>
<tr><td>Same prose as an 8px image</td><td>40,139</td><td>$0.0558</td><td>8/8</td></tr>
</table>
<p>The image channel <em>works</em> — a vision model read the picture and got every
aggregate right. It simply costs more, because providers price an image, not its
information content.</p>

<h2>Why the arithmetic is a trap</h2>
<p>Image cost scales with page area; text cost scales with information. The two only
cross at a font size where code punctuation stops being distinguishable — and a misread
character in an address or an amount is not a rounding error.</p>
<p>Two hard limits we hit:</p>
<ul>
<li><strong>It does not scale.</strong> Past about 1,568 pixels on the long edge the
provider downsamples, turning 8px glyphs into 4px mush. That caps one image at roughly
160 table rows.</li>
<li><strong>Models hunt for text.</strong> Given an image-only table question, one agent
read the picture and then spent ten turns trying to decode the PNG by hand, at five
times the token cost of the text version.</li>
</ul>

<h2>Where the money actually goes</h2>
<p>In our own billing, 87.8% of spend was <em>re-reading context</em>, not thinking:
cache reads 87.8%, fresh input 10.8%, output 1.3%. The lever is how many turns a task
takes, not how the payload is encoded. Bursting a task into one briefed pass is worth
roughly 9x on a half-price cache and 2.7x on a tenth-price one — and that is a model of
the bill, built on one measured number, not a second measurement.</p>

<h2>What we could not verify</h2>
<ul>
<li><strong>UNVERIFIED:</strong> whether any provider prices images per information
rather than per area. We saw no evidence of it; we did not survey every provider.</li>
<li><strong>UNVERIFIED:</strong> the 59–70% figure's own methodology. The post does not
publish one, so we could not reproduce or falsify it directly — only the mechanism.</li>
<li><strong>UNVERIFIED:</strong> behaviour on a codebase large enough to need several
images, where cross-image consistency would matter.</li>
</ul>

<p class="dim">Measured 2026-11-28. Method, raw numbers and the scripts that produced
them are available on request. If any claim above is shown to be wrong, this brief is
refunded in full and the correction is published here.</p>

<footer><a href="/">Verified briefs &mdash; $15 answer, $75 brief.</a></footer>
</main>
""".replace("__STYLE__", STYLE)

NOT_FOUND = """<!doctype html><meta charset="utf-8"><title>Not found</title>
<style>__STYLE__</style><main><h1>No such page.</h1><p><a href="/">Start here.</a></p></main>""".replace("__STYLE__", STYLE)


class Handler(BaseHTTPRequestHandler):
    server_version = "office-storefront/1"

    def do_GET(self):
        path = self.path.split("?")[0].rstrip("/") or "/"
        body, code = {
            "/": (HOME, 200),
            "/sample": (SAMPLE, 200),
            "/health": ("ok", 200),
        }.get(path, (NOT_FOUND, 404))
        raw = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/html; charset=utf-8" if path != "/health"
                         else "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "public, max-age=300")
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, fmt, *args):
        return


if __name__ == "__main__":
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
