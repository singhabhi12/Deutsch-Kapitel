#!/usr/bin/env python3
"""Build a chapter-wise German A1/A2 course from the provided PDFs."""

import argparse
import json
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable, Optional

from pypdf import PdfReader


@dataclass(frozen=True)
class SourceFile:
    level: str
    kind: str
    path: str


SOURCES = [
    SourceFile("a1", "transcript", "A1/A1 German Transcript for youtube video.pdf"),
    SourceFile("a1", "course-notes", "A1/Complete-A1-Course-Notes.pdf"),
    SourceFile("a1", "vocabulary", "A1/A1-Vocab-and-Phrases-Only-Notes.pdf"),
    SourceFile("a1", "supplemental-dative-verbs", "A1/List-of-Verbs-with-Dativ.pdf"),
    SourceFile("a1", "supplemental-accusative-verbs", "A1/List-of-Verbs-with-Akkusativ.pdf"),
    SourceFile("a1", "supplemental-separable-verbs", "A1/Commonly-Used-Trennbare-Verben.pdf"),
    SourceFile("a1", "supplemental-irregular-verbs", "A1/Commonly-Used-Irregular-Verbs-in-German.pdf"),
    SourceFile("a1", "supplemental-plurals", "A1/Commonly-Used-Singular-Plural-in-German.pdf"),
    SourceFile("a1", "supplemental-adjectives", "A1/Common-German-Adjektiv-with-Examples.pdf"),
    SourceFile("a1", "supplemental-partizip", "A1/30-Commonly-used-Partizip-2-Verbs-in-German.pdf"),
    SourceFile("a2", "transcript", "A2/A2 German Transcript for youtube video.pdf"),
    SourceFile("a2", "course-notes", "A2/Complete-A2-Course-Notes.pdf"),
    SourceFile("a2", "vocabulary", "A2/A2-Vocab-and-Phrases-Only-Notes.pdf"),
    SourceFile("a2", "supplemental-dative-verbs", "A2/List-of-Verbs-with-Dativ.pdf"),
    SourceFile("a2", "supplemental-accusative-verbs", "A2/List-of-Verbs-with-Akkusativ.pdf"),
    SourceFile("a2", "supplemental-reflexive-verbs", "A2/Important-Reflexive-Verbs-in-Akkusativ-Dativ.pdf"),
]


CHAPTERS = {
    "a1": [
        ("Basics, Alphabet, Greetings, Introductions", "00:11:20", "00:45:00", "German alphabet, sounds, greetings, basic phrases, and self-introduction."),
        ("Articles, Dictionary Skills, Days", "00:45:00", "01:31:00", "Definite and indefinite articles, dictionary lookup, asking about things, classroom phrases, and weekdays."),
        ("Pronouns, Plurals, Numbers, Dates", "01:31:00", "02:12:00", "Personal pronouns, singular/plural nouns, numbers, phone numbers, months, and dates."),
        ("Sentence Structure, Present Tense, Negation", "02:12:00", "03:03:00", "Verb-second sentence structure, present-tense verbs, nicht/kein, time, ordering, and paying."),
        ("Questions, Time Prepositions, Weather", "03:03:00", "03:49:00", "Yes-no questions, W-questions, time prepositions, personal questions, weather, and seasons."),
        ("Adjectives, Endings, Colors", "03:49:00", "04:35:00", "Adjectives, adjective endings, color vocabulary, and richer descriptions."),
        ("Modal Verbs, Separable Verbs, Daily Routine", "04:35:00", "05:23:00", "Modal verbs in present tense, separable verbs, and daily routine."),
        ("Past Tense, Transport, Plans", "05:23:00", "05:37:00", "Past forms of haben/sein, regular and irregular verbs, transport, appointments, and plans."),
        ("Perfekt, Apartment, Weekend", "05:37:00", "05:59:00", "Perfekt and Partizip II forms, apartment vocabulary, and weekend conversations."),
        ("Accusative Case, Professions", "05:59:00", "06:26:00", "Accusative articles, pronouns, adjectives, negation, professions, and talking about work."),
        ("Possessives, Clothing", "06:26:00", "06:43:00", "Possessive articles/pronouns in nominative and accusative, clothing, and shopping phrases."),
        ("Dative Introduction, Directions", "06:43:00", "07:07:00", "Introductory dative case, location/direction prepositions, directions, and route language."),
        ("Comparison, Demonstratives, Grocery Shopping", "07:07:00", "07:32:00", "Basic comparison, demonstrative pronouns, grocery shopping, prices, and frequency words."),
        ("Imperative, Body, Doctor Appointment", "07:32:00", "08:05:00", "Imperative forms, body parts, pain/illness language, and doctor appointments."),
    ],
    "a2": [
        ("Cases Recap, Dative Pronouns, Languages", "00:11:50", "00:55:00", "Nominative, accusative, and dative review; dative pronouns; possessive articles in dative; languages and learning."),
        ("Accusative and Dative Prepositions, Family", "00:55:00", "01:45:00", "Fixed accusative and dative prepositions, family vocabulary, and family festivals."),
        ("Two-Way Prepositions, Verbs, Travel", "01:45:00", "02:40:00", "Wechselpräpositionen, accusative/dative verbs, indefinite pronouns, travel vocabulary, and train booking."),
        ("Connectors, Hobbies, First Aid", "02:40:00", "03:25:00", "Connector word order, online example-finding, hobbies, sports, and first-aid vocabulary."),
        ("More Connectors, Media, Complaints", "03:25:00", "04:10:00", "Additional connectors, letters and SMS, media types, complaints, and returning items."),
        ("Modal Verbs in Präteritum, Restaurant", "04:10:00", "05:00:00", "Modal verbs in simple past, als/wenn/falls, restaurant vocabulary, and ordering."),
        ("Um zu, Damit, Polite Requests, Apartment Ads", "05:00:00", "05:55:00", "Purpose clauses, polite requests, animals/farm life, and apartment advertisements."),
        ("Adjective Forms, Time Adverbs, City Visit", "05:55:00", "06:45:00", "Adjective forms, comparisons, dative adjective endings, time adverbs, city visits, and biography writing."),
        ("Werden, Passive, Workplace, CV", "06:45:00", "07:45:00", "Werden, passive recognition, workplace vocabulary, job ads, and writing a German CV."),
        ("Genitive, Car Vocabulary", "07:45:00", "08:25:00", "Genitive case plus car and car-part vocabulary."),
        ("Relative Clauses, Films, Products", "08:25:00", "09:20:00", "Relative pronouns and relative clauses, films, series, products, and inventions."),
        ("Reflexive Verbs, Emotions", "09:20:00", "10:10:00", "Reflexive verbs and pronouns, emotions, feelings, and personal state descriptions."),
    ],
}


SUPPLEMENTAL_TARGETS = {
    ("a1", "supplemental-dative-verbs"): 12,
    ("a1", "supplemental-accusative-verbs"): 10,
    ("a1", "supplemental-separable-verbs"): 7,
    ("a1", "supplemental-irregular-verbs"): 8,
    ("a1", "supplemental-plurals"): 3,
    ("a1", "supplemental-adjectives"): 6,
    ("a1", "supplemental-partizip"): 9,
    ("a2", "supplemental-dative-verbs"): 1,
    ("a2", "supplemental-accusative-verbs"): 2,
    ("a2", "supplemental-reflexive-verbs"): 12,
}


STOP_LINES = {
    "german", "course", "chapter", "a1 course", "a2 course", "german a1 course",
    "german a2 course", "vocabulary and phrases", "complete a1 course notes",
    "complete a2 course notes", "singular", "plural", "example", "reply",
    "informal", "formal", "masculine", "feminine", "neutral", "neuter",
}


def clean_space(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def text_pages(pdf_path: Path) -> list[dict]:
    reader = PdfReader(str(pdf_path))
    pages = []
    for index, page in enumerate(reader.pages):
        raw = page.extract_text() or ""
        text = "\n".join(clean_space(line) for line in raw.splitlines() if clean_space(line))
        pages.append({"page": index + 1, "text": text, "chars": len(text)})
    return pages


def time_to_seconds(value: str) -> int:
    hours, minutes, seconds = [int(part) for part in value.split(":")]
    return hours * 3600 + minutes * 60 + seconds


def chapter_number_from_text(text: str) -> Optional[int]:
    match = re.search(r"\bChapter\s+(\d{1,2})\b", text, re.IGNORECASE)
    return int(match.group(1)) if match else None


def valid_german_term(term: str) -> bool:
    term = clean_space(term.strip(":-–—·•"))
    low = term.lower()
    if not term or low in STOP_LINES or len(term) < 2 or len(term) > 90:
        return False
    if re.search(r"https?://|youtube|five minute|@|www\.", low):
        return False
    if re.search(r"\b(course|chapter|translation|english|example|meaning|reply)\b", low):
        return False
    if term.count(" ") > 9:
        return False
    return bool(re.search(r"[A-Za-zÄÖÜäöüß]", term))


def valid_translation(value: str) -> bool:
    value = clean_space(value)
    if not value or len(value) > 120:
        return False
    if re.search(r"https?://|youtube|five minute|@|www\.", value.lower()):
        return False
    return bool(re.search(r"[A-Za-z]", value))


def infer_type(term: str) -> str:
    if re.search(r"[.?!]$", term) or len(term.split()) >= 4:
        return "phrase"
    if re.match(r"^(der|die|das|ein|eine)\b", term):
        return "noun"
    if re.match(r"^sich\b", term):
        return "reflexive verb"
    if re.search(r"en$|eln$|ern$", term) and len(term.split()) <= 3:
        return "verb"
    return "vocabulary"


def make_card(level: str, chapter: int, source: SourceFile, page, de: str, en: str, card_type: str) -> dict:
    return {
        "level": level,
        "chapter": chapter,
        "de": clean_space(de),
        "en": clean_space(en),
        "type": card_type,
        "source": source.path,
        "page": page,
    }


def extract_pair_cards(level: str, source: SourceFile, page: dict) -> list[dict]:
    chapter = chapter_number_from_text(page["text"])
    if not chapter:
        return []
    lines = [clean_space(line) for line in page["text"].splitlines() if clean_space(line)]
    cards = []
    for index, line in enumerate(lines):
        for de, en in re.findall(r"([^()]{2,90}?)\s*\(([^()]{2,120})\)", line):
            if valid_german_term(de) and valid_translation(en):
                cards.append(make_card(level, chapter, source, page["page"], de, en, infer_type(de)))
        if index + 1 < len(lines):
            match = re.fullmatch(r"\(([^()]{2,120})\)", lines[index + 1])
            if match and valid_german_term(line) and valid_translation(match.group(1)):
                cards.append(make_card(level, chapter, source, page["page"], line, match.group(1), infer_type(line)))
    return cards


def extract_supplemental_cards(level: str, source: SourceFile, pages: list[dict]) -> list[dict]:
    chapter = SUPPLEMENTAL_TARGETS.get((level, source.kind))
    if not chapter:
        return []
    compact = clean_space("\n".join(page["text"] for page in pages))
    cards: list[dict] = []

    for match in re.finditer(r"(?:\bA[12]\s+)?([a-zäöüß]+(?:\s+\([^)]+\))?)\s+to\s+([a-z][a-zA-Z /,;.'-]{2,80})", compact, re.I):
        de, en = match.group(1), "to " + match.group(2)
        if valid_german_term(de) and valid_translation(en):
            cards.append(make_card(level, chapter, source, "table", de, en, infer_type(de)))

    for match in re.finditer(r"\b([a-zäöüß]+)\s+(hat|ist|Ist)\s+([a-zäöüß]+)\s+to\s+([a-zA-Z /,;.'-]{2,80})", compact, re.I):
        de, en = f"{match.group(1)} - {match.group(2).lower()} {match.group(3)}", "to " + match.group(4)
        if valid_german_term(de) and valid_translation(en):
            cards.append(make_card(level, chapter, source, "table", de, en, "participle"))

    for match in re.finditer(r"\b\d+\s+((?:der|die|das)\s+[A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]+)\s+(die\s+[A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]+)\s+([a-zA-Z /()'-]{2,50})", compact):
        de, en = f"{match.group(1)} -> {match.group(2)}", match.group(3)
        if valid_german_term(de) and valid_translation(en):
            cards.append(make_card(level, chapter, source, "table", de, en, "plural"))

    for match in re.finditer(r"\b\d+\s+([a-zäöüß]+)\s+([a-zäöüß]+)\s+([a-zA-Z /-]{3,60})\s+[A-ZÄÖÜ]", compact, re.I):
        de, en = f"{match.group(1)} / {match.group(2)}", match.group(3)
        if valid_german_term(de) and valid_translation(en):
            cards.append(make_card(level, chapter, source, "table", de, en, "adjective pair"))

    for match in re.finditer(r"\b(sich\s+[a-zäöüß]+)\s+to\s+([a-zA-Z /,;.'-]{2,80})", compact, re.I):
        de, en = match.group(1), "to " + match.group(2)
        if valid_german_term(de) and valid_translation(en):
            cards.append(make_card(level, chapter, source, "table", de, en, "reflexive verb"))

    return cards


def transcript_segments(pages: list[dict]) -> list[dict]:
    text = " ".join(page["text"] for page in pages)
    pattern = re.compile(r"\[(\d{2}:\d{2}:\d{2})\]\s*(.*?)(?=\[\d{2}:\d{2}:\d{2}\]|$)")
    return [
        {"time": match.group(1), "seconds": time_to_seconds(match.group(1)), "text": clean_space(match.group(2))}
        for match in pattern.finditer(text)
    ]


def snippets_for_timerange(segments: list[dict], start: str, end: str, limit: int = 10) -> list[dict]:
    start_seconds, end_seconds = time_to_seconds(start), time_to_seconds(end)
    selected = [
        {"timestamp": segment["time"], "text": segment["text"][:360]}
        for segment in segments
        if start_seconds <= segment["seconds"] <= end_seconds and len(segment["text"]) > 30
    ]
    if len(selected) <= limit:
        return selected
    step = max(1, len(selected) // limit)
    return selected[::step][:limit]


def note_bullets(pages: list[dict], chapter: int, limit: int = 30) -> tuple[list[str], list[dict]]:
    chapter_pages = [page for page in pages if chapter_number_from_text(page["text"]) == chapter]
    bullets, source_pages, seen = [], [], set()
    for page in chapter_pages:
        excerpt = clean_space(page["text"])[:520]
        if excerpt:
            source_pages.append({"page": page["page"], "excerpt": excerpt})
        for line in page["text"].splitlines():
            line = clean_space(line)
            low = line.lower()
            if not line or low in STOP_LINES or len(line) < 8 or len(line) > 160:
                continue
            if re.search(r"^(German|Chapter|A1 Course|A2 Course)$", line, re.I):
                continue
            if low not in seen:
                seen.add(low)
                bullets.append(line)
            if len(bullets) >= limit:
                break
        if len(bullets) >= limit:
            break
    return bullets, source_pages


def dedupe_cards(cards: Iterable[dict]) -> list[dict]:
    deduped, seen = [], set()
    for card in cards:
        de, en = clean_space(card["de"]), clean_space(card["en"])
        if not valid_german_term(de) or not valid_translation(en):
            continue
        key = (card["level"], card["chapter"], de.lower(), en.lower())
        if key in seen:
            continue
        seen.add(key)
        deduped.append({**card, "de": de, "en": en})
    return deduped


def sentence_examples(cards: list[dict], chapter_title: str, limit: int = 20) -> list[dict]:
    phrase_cards = [card for card in cards if card["type"] == "phrase"]
    noun_cards = [card for card in cards if card["type"] in {"noun", "vocabulary", "plural"}]
    verb_cards = [card for card in cards if "verb" in card["type"] or card["type"] == "participle"]
    examples = []
    for card in phrase_cards[:limit]:
        examples.append({"de": card["de"], "en": card["en"], "pattern": "memorized phrase from source material"})
    for card in noun_cards[: max(0, limit - len(examples))]:
        term = card["de"].split("->")[0].strip()
        examples.append({"de": f"Ich sehe {term}.", "en": f"I see {card['en']}.", "pattern": "Ich sehe + Akkusativ object"})
    for card in verb_cards[: max(0, limit - len(examples))]:
        verb = card["de"].split()[0].split("-")[0].strip()
        examples.append({"de": f"Ich möchte {verb}.", "en": f"I would like to {card['en'].replace('to ', '')}.", "pattern": "Modal verb + infinitive at the end"})
    if not examples:
        examples.append({"de": f"Ich wiederhole das Kapitel {chapter_title}.", "en": f"I review the chapter {chapter_title}.", "pattern": "Subject + verb + object"})
    return examples[:limit]


def exercises_for_chapter(cards: list[dict], chapter_number: int) -> list[dict]:
    sample_terms = [card["de"] for card in cards[:12]]
    term_text = ", ".join(sample_terms[:8]) if sample_terms else "the chapter vocabulary"
    return [
        {"type": "source review", "prompt": "Read the transcript snippets and slide excerpts. Write five rules or facts from the original material."},
        {"type": "flashcard mastery", "prompt": "Review every chapter flashcard until you can recall German to English and English to German."},
        {"type": "sentence formation", "prompt": f"Create ten original German sentences using these terms: {term_text}."},
        {"type": "word order", "prompt": "Write five main clauses and two questions. Mark the conjugated verb in each sentence."},
        {"type": "translation", "prompt": "Translate ten cards from German to English, then cover the German and translate back."},
        {"type": "speaking", "prompt": "Record a one-minute chapter explanation and re-record after fixing pronunciation and word order."},
        {"type": "dialogue", "prompt": "Write a six-line dialogue using at least six chapter cards and one repair phrase."},
        {"type": "dictation", "prompt": "Copy five German examples by hand, then write them again from memory."},
        {"type": "case and article drill", "prompt": "For every noun card, write the article and one sentence. Add case variants when relevant."},
        {"type": "chapter test", "prompt": f"Create a mini-test for Chapter {chapter_number}: five vocabulary prompts, three sentence-building prompts, and two speaking prompts."},
    ]


def quiz_for_chapter(cards: list[dict], chapter_number: int) -> list[dict]:
    quiz = []
    for index, card in enumerate(cards[:8]):
        distractors = [other["en"] for other in cards[index + 1:index + 4] if other["en"] != card["en"]]
        while len(distractors) < 3:
            distractors.append(["not this one", "review again", "different word"][len(distractors)])
        quiz.append({
            "id": f"ch{chapter_number:02d}-q{index + 1}",
            "prompt": f"What does '{card['de']}' mean?",
            "choices": [card["en"], *distractors[:3]],
            "answer": card["en"],
            "explanation": f"From {Path(card['source']).name}, page {card['page']}.",
        })
    return quiz


def checklist_for_chapter() -> list[dict]:
    return [
        {"id": "transcript", "label": "Review transcript timestamps", "minutes": 25},
        {"id": "notes", "label": "Read course-note slide excerpts", "minutes": 35},
        {"id": "vocabulary", "label": "Study all chapter vocabulary and phrases", "minutes": 35},
        {"id": "flashcards", "label": "Practice due flashcards", "minutes": 25},
        {"id": "sentences", "label": "Complete sentence-formation drills", "minutes": 30},
        {"id": "quiz", "label": "Complete the chapter quiz", "minutes": 15},
    ]


def build(root: Path) -> dict:
    loaded = {}
    for source in SOURCES:
        loaded[(source.level, source.kind)] = {"source": source, "pages": text_pages(root / source.path)}

    all_cards_by_level_chapter: dict[tuple[str, int], list[dict]] = {}
    for (level, kind), bundle in loaded.items():
        source, pages = bundle["source"], bundle["pages"]
        cards = []
        if kind in {"vocabulary", "course-notes"}:
            for page in pages:
                cards.extend(extract_pair_cards(level, source, page))
        elif kind.startswith("supplemental"):
            cards.extend(extract_supplemental_cards(level, source, pages))
        for card in cards:
            all_cards_by_level_chapter.setdefault((level, card["chapter"]), []).append(card)

    levels = []
    for level_id, chapter_defs in CHAPTERS.items():
        transcript_pages = loaded[(level_id, "transcript")]["pages"]
        note_pages = loaded[(level_id, "course-notes")]["pages"]
        vocab_pages = loaded[(level_id, "vocabulary")]["pages"]
        segments = transcript_segments(transcript_pages)
        chapters = []

        for number, (title, start, end, summary) in enumerate(chapter_defs, start=1):
            cards = dedupe_cards(all_cards_by_level_chapter.get((level_id, number), []))
            bullets, source_note_pages = note_bullets(note_pages, number)
            vocab_source_pages = [
                {"page": page["page"], "excerpt": clean_space(page["text"])[:420]}
                for page in vocab_pages
                if chapter_number_from_text(page["text"]) == number
            ][:30]
            transcript = snippets_for_timerange(segments, start, end)
            vocabulary = [
                {
                    "id": f"{level_id}-ch{number:02d}-card{idx + 1:04d}",
                    "de": card["de"],
                    "en": card["en"],
                    "type": card["type"],
                    "source": card["source"],
                    "page": card["page"],
                }
                for idx, card in enumerate(cards)
            ]
            chapters.append({
                "id": f"{level_id}-ch{number:02d}",
                "level": level_id,
                "number": number,
                "title": title,
                "timestampStart": start,
                "timestampEnd": end,
                "summary": summary,
                "sourceRefs": [
                    {"file": loaded[(level_id, "transcript")]["source"].path, "timestamp": f"{start}-{end}", "pagesIndexed": len(transcript_pages)},
                    {"file": loaded[(level_id, "course-notes")]["source"].path, "pagesIndexed": len(note_pages)},
                    {"file": loaded[(level_id, "vocabulary")]["source"].path, "pagesIndexed": len(vocab_pages)},
                ],
                "sourceCoverage": {
                    "transcriptSnippets": len(transcript),
                    "courseNotePagesInChapter": len(source_note_pages),
                    "vocabularyPagesInChapter": len(vocab_source_pages),
                    "flashcardsExtracted": len(vocabulary),
                },
                "transcriptSnippets": transcript,
                "courseNoteBullets": bullets,
                "courseNotePages": source_note_pages[:36],
                "vocabularySourcePages": vocab_source_pages,
                "grammar": [{
                    "title": f"{title} - source note focus",
                    "explanation": "Extracted from the complete course-note PDF pages tagged with this chapter. Use this as the chapter grammar and practical German checklist.",
                    "points": bullets[:18],
                }],
                "vocabulary": vocabulary,
                "phrases": [card for card in vocabulary if card["type"] == "phrase"][:80],
                "sentenceFormation": {
                    "patterns": [
                        {"name": "Main clause", "formula": "Subject + conjugated verb + complement", "example": "Ich lerne Deutsch."},
                        {"name": "Question", "formula": "Question word/verb + conjugated verb + subject + complement", "example": "Wo wohnen Sie?"},
                        {"name": "Expansion", "formula": "Main clause + connector + second idea", "example": "Ich lerne Deutsch, weil ich in Deutschland arbeiten möchte."},
                    ],
                    "examples": sentence_examples(cards, title),
                    "drills": [
                        "Choose five flashcards and write one statement for each.",
                        "Turn three statements into questions.",
                        "Add a time phrase or place phrase to five sentences.",
                        "Say each sentence aloud, then rewrite it with a different subject.",
                    ],
                },
                "exercises": exercises_for_chapter(vocabulary, number),
                "quiz": quiz_for_chapter(vocabulary, number),
                "checklist": checklist_for_chapter(),
            })

        levels.append({
            "id": level_id,
            "label": level_id.upper(),
            "title": "A1 Complete Resource Course" if level_id == "a1" else "A2 Complete Resource Course",
            "description": "Chapter-wise course generated from the complete provided PDF material, with transcript snippets, course-note slide excerpts, vocabulary extraction, flashcards, sentence formation, exercises, and quizzes.",
            "chapterCount": len(chapters),
            "chapters": chapters,
            "sourceFiles": [source.path for source in SOURCES if source.level == level_id],
            "totalFlashcards": sum(len(chapter["vocabulary"]) for chapter in chapters),
        })

    return {
        "metadata": {
            "name": "German A1-A2 Complete Resource Course",
            "version": datetime.now(timezone.utc).strftime("%Y.%m.%d.%H%M"),
            "defaultUserId": "local-learner",
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "description": "Generated chapter-wise content from all provided A1 and A2 PDFs.",
            "sourceFiles": [source.path for source in SOURCES],
        },
        "levels": levels,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="data/course.full.json")
    args = parser.parse_args()
    course = build(Path.cwd())
    output = Path.cwd() / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(course, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for level in course["levels"]:
        print(f"{level['label']}: {level['chapterCount']} chapters, {level['totalFlashcards']} flashcards")
    print(f"Wrote {output}")


if __name__ == "__main__":
    main()
