#!/usr/bin/env python3
"""Render the storefront to static files that can live on any dumb host.

Same strings the app serves, with absolute paths rewritten to relative ones so
index.html and sample.html work from a flat directory (or a single uploaded file).
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import server  # noqa: E402

OUT = os.path.join(HERE, "static")


def flatten(html):
    html = html.replace('href="/sample"', 'href="sample.html"')
    html = html.replace('<a href="/">&larr; back</a>', '<a href="index.html">&larr; back</a>')
    html = html.replace('<a href="/">Verified briefs', '<a href="index.html">Verified briefs')
    html = html.replace('href="mailto:<office-client-mailbox>@euploading.com"',
                        'href="mailto:<office-client-mailbox>@euploading.com"')
    return html


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, body in (("index.html", server.HOME), ("sample.html", server.SAMPLE)):
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            f.write(flatten(body))
        print(f"{name}: {len(body)} chars")
    # a single-file edition: sample inlined at #sample, for hosts that give one page
    one = flatten(server.HOME)
    sample = flatten(server.SAMPLE)
    inner = sample.split("<main>", 1)[1].rsplit("</main>", 1)[0]
    one = one.replace('<a href="sample.html">Here is what the measurement actually showed.</a>',
                      '<a href="#sample">Here is what the measurement actually showed.</a>')
    one = one.replace("</main>", '<hr id="sample">' + inner + "</main>")
    with open(os.path.join(OUT, "one.html"), "w", encoding="utf-8") as f:
        f.write(one)
    print(f"one.html: {len(one)} chars")


if __name__ == "__main__":
    main()
