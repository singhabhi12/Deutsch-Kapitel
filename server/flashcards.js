import { getLevel } from "./contentRepository.js";

export function generateFlashcardsForLesson(lesson) {
  const seen = new Set();
  const vocabularyCards = (lesson.vocabulary || []).map((item, index) => {
    seen.add(cardPairKey(item));
    return {
      id: item.id || `${lesson.id}:vocab:${index + 1}`,
      lessonId: lesson.id,
      level: lesson.level,
      day: lesson.day || lesson.number,
      chapterNumber: lesson.number || lesson.day,
      chapterId: lesson.chapterId || lesson.id,
      type: item.type || "vocabulary",
      front: item.de,
      back: item.en,
      hint: item.type,
      sourceRefs: lesson.sourceRefs,
      source: item.source,
      page: item.page
    };
  });

  const phraseCards = [];
  (lesson.phrases || []).forEach((item, index) => {
    const key = cardPairKey(item);
    if (seen.has(key)) return;
    seen.add(key);
    phraseCards.push({
      id: item.id || `${lesson.id}:phrase:${index + 1}`,
      lessonId: lesson.id,
      level: lesson.level,
      day: lesson.day || lesson.number,
      chapterNumber: lesson.number || lesson.day,
      chapterId: lesson.chapterId || lesson.id,
      type: "phrase",
      front: item.de,
      back: item.en,
      hint: item.context,
      sourceRefs: lesson.sourceRefs,
      source: item.source,
      page: item.page
    });
  });

  return [...vocabularyCards, ...phraseCards];
}

export function generateFlashcardsForLevel(levelId, filters = {}) {
  const level = getLevel(levelId);
  if (!level) return [];

  const chapters = Array.isArray(level.days) && level.days.length > 0
    ? level.days
    : level.chapters.map((chapter) => ({ ...chapter, day: chapter.number, chapterId: chapter.id }));

  return chapters
    .filter((lesson) => {
      if (filters.day && lesson.day !== Number(filters.day)) return false;
      if (filters.chapterId && lesson.chapterId !== filters.chapterId && lesson.id !== filters.chapterId) return false;
      return true;
    })
    .flatMap(generateFlashcardsForLesson);
}

export function decorateCardsWithProgress(cards, progress, { dueOnly = false } = {}) {
  const now = Date.now();
  const decorated = cards.map((card) => {
    const review = progress.flashcards?.[card.id];
    const dueAt = review?.dueAt || new Date(0).toISOString();
    const due = Date.parse(dueAt) <= now;

    return {
      ...card,
      review: {
        box: review?.box || 0,
        due,
        dueAt,
        lastReviewedAt: review?.lastReviewedAt || null,
        correctCount: review?.correctCount || 0,
        againCount: review?.againCount || 0
      }
    };
  });

  return dueOnly ? decorated.filter((card) => card.review.due) : decorated;
}

function cardPairKey(item) {
  return `${normalizeCardSide(item.de)}::${normalizeCardSide(item.en)}`;
}

function normalizeCardSide(value) {
  return String(value || "").trim().toLowerCase();
}
