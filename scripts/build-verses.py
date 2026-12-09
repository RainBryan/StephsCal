"""Builds the Verse widget's text from four public-domain Bibles.

From eBible.org, download each translation's "VPL" (verse per line) zip and
its "USFM" zip, and unpack both into one folder per translation under one
directory (eng-kjv2006, eng-web, engbsb, eng-asv):

    https://ebible.org/Scriptures/eng-kjv2006_vpl.zip  (King James Version)
    https://ebible.org/Scriptures/eng-kjv2006_usfm.zip
    ... and the same for eng-web (World English Bible), engbsb (Berean
    Standard Bible) and eng-asv (American Standard Version)

then run:  python -I scripts/build-verses.py <that directory>

It reads the curated references from src/widgets/verse/catalog.ts and writes
src/widgets/verse/data/<version>.json ({reference: text}). The text is cleaned
for a widget: KJV's paragraph marks and the [brackets] KJV and ASV put around
supplied words are dropped, a trailing "Selah" goes, a verse that stops on a
comma, semicolon or colon (KJV and ASV often do) ends with "…" (never in the WEB,
see below), and a psalm's heading ("A Psalm of David.") is
removed from its first verse (the VPL text joins it on; the USFM marks it with
a \\d line, which is where the heading is read from). Fails if a reference or
a heading is missing anywhere.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG = ROOT / "src" / "widgets" / "verse" / "catalog.ts"
OUT = ROOT / "src" / "widgets" / "verse" / "data"
SOURCES = {"kjv": "eng-kjv2006", "web": "eng-web", "bsb": "engbsb", "asv": "eng-asv"}
# catalog.ts uses USFM book codes; the VPL files use older ones for these.
VPL_BOOK = {"SNG": "SOL", "EZK": "EZE", "JOL": "JOE", "NAM": "NAH", "MRK": "MAR", "JHN": "JOH",
            "PHP": "PHI", "JAS": "JAM", "1JN": "1JO", "2JN": "2JO", "3JN": "3JO"}

BS = "\\"
MARKUP = [
    (re.compile(re.escape(BS + "f ") + r".*?" + re.escape(BS + "f*")), ""),  # footnotes
    (re.compile(re.escape(BS) + r"w ([^|]*)\|[^" + re.escape(BS) + r"]*" + re.escape(BS + "w*")), r"\1"),  # Strong's words
    (re.compile(re.escape(BS) + r"\+?[a-z]+\d?\*?"), ""),  # any other marker
]


def headings(folder: pathlib.Path) -> dict[int, str]:
    """Each psalm's heading (its \\d line), as plain text."""
    chapter = 0
    out = {}
    for line in next(folder.glob("*PSA*.usfm")).read_text(encoding="utf-8-sig").splitlines():
        if line.startswith(BS + "c "):
            chapter = int(line.split()[1])
        elif line.startswith(BS + "d "):
            text = line[3:]
            for pattern, repl in MARKUP:
                text = pattern.sub(repl, text)
            out[chapter] = text
    return out


def load(folder: pathlib.Path) -> dict[str, str]:
    txt = next(folder.glob("*_vpl.txt"))
    verses = {}
    for line in txt.read_text(encoding="utf-8-sig").splitlines():
        m = re.match(r"^(\w{3}) (\d+):(\d+) (.*)$", line)
        if m:
            verses[f"{m[1]} {m[2]}:{m[3]}"] = m[4]
    return verses


# Habakkuk 3:19 ends with a note for the singers, like a psalm heading.
SUBSCRIPT = re.compile(r"\s*(?:To|For) the (?:chief singer|music director|choirmaster|Chief Musician)\b.*$")


def squash(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[\[\]¶]", "", text)).strip()


def clean(text: str, heading: str | None) -> str:
    text = squash(text)
    if heading:
        heading = squash(heading)
        if not text.startswith(heading):
            sys.exit(f"heading not found: {heading!r} in {text!r}")
        text = text[len(heading):].strip()
    return text


def finish(text: str) -> str:
    """A clean end: no "Selah", and "…" where the sentence goes on in the next verse."""
    text = re.sub(r"\s*Selah\.?$", "", text)
    text = re.sub(r"[,;:—–-]+(\)?)$", r"…\1", text)
    return text


def main() -> None:
    src = pathlib.Path(sys.argv[1])
    refs = re.findall(r'\["(\w{3} \d+:\d+(?:-\d+)?)", "\w+"\]', CATALOG.read_text(encoding="utf-8"))
    assert len(refs) == len(set(refs)), "a reference appears twice in catalog.ts"
    OUT.mkdir(parents=True, exist_ok=True)
    for version, folder in SOURCES.items():
        bible = load(src / folder)
        heads = headings(src / folder)
        out = {}
        for ref in refs:
            m = re.match(r"^(\w{3}) (\d+):(\d+)(?:-(\d+))?$", ref)
            book, ch, a, b = m[1], int(m[2]), int(m[3]), int(m[4] or m[3])
            parts = []
            for v in range(a, b + 1):
                key = f"{VPL_BOOK.get(book, book)} {ch}:{v}"
                if key not in bible or not bible[key].strip():
                    sys.exit(f"{version}: missing {key}")
                text = clean(bible[key], heads.get(ch) if book == "PSA" and v == 1 else None)
                parts.append(SUBSCRIPT.sub("", text) if book == "HAB" else text)
            text = " ".join(parts)
            # "World English Bible" may only name its text unchanged: choose WEB verses that need no tidying.
            if version == "web" and finish(text) != text:
                sys.exit(f"web: {ref} would need its ending changed; pick another verse")
            out[ref] = finish(text)
        (OUT / f"{version}.json").write_text(json.dumps(out, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
        print(version, len(out), "verses,", sum(len(t) for t in out.values()), "characters")


if __name__ == "__main__":
    main()
