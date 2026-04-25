#!/usr/bin/env python3
"""Extract lightweight source indexes from the provided German PDF notes.

The course itself stays in data/course.seed.json. This script creates a compact
source index with page counts, text excerpts, and transcript timestamps so new
course modules can be traced back to the original A1/A2 PDFs.
"""

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from pypdf import PdfReader


SOURCES = [
    {"level": "a1", "kind": "transcript", "path": "A1/A1 German Transcript for youtube video.pdf"},
    {"level": "a1", "kind": "course-notes", "path": "A1/Complete-A1-Course-Notes.pdf"},
    {"level": "a1", "kind": "vocabulary", "path": "A1/A1-Vocab-and-Phrases-Only-Notes.pdf"},
    {"level": "a2", "kind": "transcript", "path": "A2/A2 German Transcript for youtube video.pdf"},
    {"level": "a2", "kind": "course-notes", "path": "A2/Complete-A2-Course-Notes.pdf"},
    {"level": "a2", "kind": "vocabulary", "path": "A2/A2-Vocab-and-Phrases-Only-Notes.pdf"},
]


def clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def extract_source(root: Path, source: dict, max_pages: int, excerpt_chars: int) -> dict:
    pdf_path = root / source["path"]
    reader = PdfReader(str(pdf_path))
    page_count = len(reader.pages)
    pages = []
    timestamps = []
    char_count = 0

    for index, page in enumerate(reader.pages[:max_pages]):
        text = clean_text(page.extract_text() or "")
        char_count += len(text)
        timestamps.extend(re.findall(r"\[\d{2}:\d{2}:\d{2}\]", text))
        pages.append(
            {
                "page": index + 1,
                "excerpt": text[:excerpt_chars],
                "characterCount": len(text),
            }
        )

    return {
        **source,
        "pageCount": page_count,
        "indexedPages": len(pages),
        "indexedCharacterCount": char_count,
        "timestamps": sorted(set(timestamps))[:300],
        "pages": pages,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="data/generated/source-index.json")
    parser.add_argument("--max-pages", type=int, default=12)
    parser.add_argument("--excerpt-chars", type=int, default=900)
    args = parser.parse_args()

    root = Path.cwd()
    output_path = root / args.output
    output_path.parent.mkdir(parents=True, exist_ok=True)

    index = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "maxPagesPerSource": args.max_pages,
        "excerptChars": args.excerpt_chars,
        "sources": [
            extract_source(root, source, args.max_pages, args.excerpt_chars)
            for source in SOURCES
        ],
    }

    output_path.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {output_path}")


if __name__ == "__main__":
    main()
