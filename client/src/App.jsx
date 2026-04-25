import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  Layers3,
  Library,
  ListChecks,
  MessageSquareText,
  PlayCircle,
  RefreshCcw,
  Search,
  Sparkles,
  TextCursorInput
} from "lucide-react";
import { apiGet, apiPost, apiPut } from "./services/api.js";
import {
  formatSourceLabel,
  getChecklistState,
  getLevelProgress,
  isLessonComplete
} from "./utils/lesson.js";

const userId = "local-learner";

export default function App() {
  const [levels, setLevels] = useState([]);
  const [selectedLevelId, setSelectedLevelId] = useState("a1");
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [level, setLevel] = useState(null);
  const [chapterBundle, setChapterBundle] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function bootstrap() {
      try {
        setLoading(true);
        const [levelsPayload, progressPayload] = await Promise.all([
          apiGet("/levels"),
          apiGet(`/progress/${userId}`)
        ]);
        setLevels(levelsPayload.levels);
        setProgress(progressPayload);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    bootstrap();
  }, []);

  useEffect(() => {
    async function loadLevel() {
      if (!selectedLevelId) return;

      try {
        const payload = await apiGet(`/levels/${selectedLevelId}`);
        setLevel(payload.level);
        setSelectedChapterId(payload.level.chapters[0]?.id || "");
      } catch (err) {
        setError(err.message);
      }
    }

    loadLevel();
  }, [selectedLevelId]);

  useEffect(() => {
    async function loadChapter() {
      if (!level || !selectedChapterId) return;

      try {
        const payload = await apiGet(`/levels/${level.id}/chapters/${selectedChapterId}`);
        setChapterBundle(payload);
      } catch (err) {
        setError(err.message);
      }
    }

    loadChapter();
  }, [level, selectedChapterId]);

  async function refreshProgress() {
    const payload = await apiGet(`/progress/${userId}`);
    setProgress(payload);
  }

  async function toggleChecklist(chapterId, taskId, done) {
    const payload = await apiPut(`/progress/${userId}/checklist`, {
      lessonId: chapterId,
      taskId,
      done
    });
    setProgress(payload);
  }

  async function completeChapter(chapterId) {
    const payload = await apiPost(`/progress/${userId}/chapters/${chapterId}/complete`, {});
    setProgress(payload);
  }

  async function resetProgress() {
    const payload = await apiPost(`/progress/${userId}/reset`, {});
    setProgress(payload);
  }

  const selectedLevelProgress = useMemo(
    () => getLevelProgress(progress, selectedLevelId),
    [progress, selectedLevelId]
  );

  if (loading) {
    return (
      <div className="loading-screen">
        <Sparkles size={22} />
        <span>Loading complete resource course</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <strong>Something needs attention.</strong>
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <GraduationCap size={24} />
          <div>
            <span className="brand-title">Deutsch Kapitel</span>
            <span className="brand-subtitle">A1 and A2 from the complete PDFs</span>
          </div>
        </div>

        <div className="topbar-actions">
          <LevelSwitcher
            levels={levels}
            selectedLevelId={selectedLevelId}
            onSelect={setSelectedLevelId}
          />
          <button className="icon-button text-button" onClick={resetProgress}>
            <RefreshCcw size={16} />
            Reset
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <ProgressCard progress={selectedLevelProgress} level={level} />
          {level ? (
            <ChapterNavigation
              level={level}
              selectedChapterId={selectedChapterId}
              progress={progress}
              onSelect={setSelectedChapterId}
            />
          ) : null}
        </aside>

        <main className="main-panel">
          {level && chapterBundle ? (
            <>
              <LevelDashboard
                level={level}
                progress={selectedLevelProgress}
                onContinue={() =>
                  setSelectedChapterId(selectedLevelProgress?.nextChapter?.id || level.chapters[0]?.id)
                }
              />
              <ChapterView
                level={level}
                chapterBundle={chapterBundle}
                progress={progress}
                onToggleChecklist={toggleChecklist}
                onCompleteChapter={completeChapter}
                onRefreshProgress={refreshProgress}
              />
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}

function LevelSwitcher({ levels, selectedLevelId, onSelect }) {
  return (
    <div className="segmented" aria-label="Select level">
      {levels.map((level) => (
        <button
          className={level.id === selectedLevelId ? "active" : ""}
          key={level.id}
          onClick={() => onSelect(level.id)}
        >
          {level.label}
        </button>
      ))}
    </div>
  );
}

function ProgressCard({ progress, level }) {
  if (!progress || !level) return null;

  return (
    <section className="sidebar-summary" aria-label="Chapter progress">
      <div className="summary-header">
        <BarChart3 size={17} />
        <span>Progress</span>
      </div>
      <div className="summary-number">{progress.percentComplete}%</div>
      <div className="progress-track">
        <span style={{ width: `${progress.percentComplete}%` }} />
      </div>
      <div className="summary-grid">
        <span>{progress.completedChapters}/{level.chapters.length} chapters</span>
        <span>{progress.cardsDue} due</span>
        <span>{progress.chaptersLeft} left</span>
        <span>{level.totalFlashcards || progress.cardsTotal} cards</span>
      </div>
    </section>
  );
}

function ChapterNavigation({ level, selectedChapterId, progress, onSelect }) {
  return (
    <nav className="day-list" aria-label={`${level.label} chapters`}>
      <div className="nav-title">
        <Library size={16} />
        <span>{level.label} Chapters</span>
      </div>
      {level.chapters.map((chapter) => {
        const complete = isLessonComplete(progress, chapter.id);
        return (
          <button
            key={chapter.id}
            className={`day-row ${selectedChapterId === chapter.id ? "active" : ""}`}
            onClick={() => onSelect(chapter.id)}
          >
            <span className="day-number">{chapter.number}</span>
            <span className="day-copy">
              <span>{chapter.title}</span>
              <small>{chapter.sourceCoverage?.flashcardsExtracted || chapter.flashcardCount || 0} cards</small>
            </span>
            {complete ? <CheckCircle2 size={16} /> : null}
          </button>
        );
      })}
    </nav>
  );
}

function LevelDashboard({ level, progress, onContinue }) {
  return (
    <section className="dashboard-band">
      <div className="dashboard-copy">
        <span className="eyebrow">{level.label} complete resource</span>
        <h1>{level.title}</h1>
        <p>{level.description}</p>
      </div>

      <div className="metric-grid">
        <Metric icon={Library} label="Chapters" value={level.chapters.length} />
        <Metric icon={Sparkles} label="Flashcards" value={level.totalFlashcards || progress?.cardsTotal || 0} />
        <Metric icon={FileText} label="Sources" value={level.sourceFiles?.length || 0} />
        <Metric icon={ListChecks} label="Done" value={`${progress?.completedChapters || 0}`} />
      </div>

      <div className="timeline-panel">
        <div className="timeline-row">
          <span>{level.label}</span>
          <div className="progress-track">
            <span style={{ width: `${progress?.percentComplete || 0}%` }} />
          </div>
          <strong>{progress?.percentComplete || 0}%</strong>
        </div>
        <button className="primary-button" onClick={onContinue}>
          <PlayCircle size={17} />
          Continue
        </button>
      </div>
    </section>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="metric-card">
      <Icon size={18} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ChapterView({
  level,
  chapterBundle,
  progress,
  onToggleChecklist,
  onCompleteChapter,
  onRefreshProgress
}) {
  const { chapter } = chapterBundle;
  const checklist = getChecklistState(progress, chapter.id);
  const complete = isLessonComplete(progress, chapter.id);

  return (
    <article className="lesson-layout">
      <section className="lesson-header">
        <div>
          <span className="eyebrow">
            Chapter {chapter.number} · {chapter.timestampStart}-{chapter.timestampEnd}
          </span>
          <h2>{chapter.title}</h2>
          <p>{chapter.summary}</p>
        </div>
      </section>

      <div className="lesson-grid">
        <section className="lesson-column">
          <ChapterChecklist
            chapter={chapter}
            checklist={checklist}
            complete={complete}
            onToggle={onToggleChecklist}
            onComplete={onCompleteChapter}
          />
          <SourcePanel chapter={chapter} />
          <CoveragePanel coverage={chapter.sourceCoverage} />
        </section>

        <section className="content-column">
          <GrammarSection grammar={chapter.grammar || []} />
          <SentenceFormation sentenceFormation={chapter.sentenceFormation} />
          <VocabularySection items={chapter.vocabulary || []} />
          <ExerciseSection exercises={chapter.exercises || []} />
          <FlashcardDeck
            levelId={level.id}
            chapterId={chapter.id}
            userId={userId}
            onReviewed={onRefreshProgress}
          />
          <Quiz chapter={chapter} userId={userId} onAttempt={onRefreshProgress} />
        </section>
      </div>
    </article>
  );
}

function ChapterChecklist({ chapter, checklist, complete, onToggle, onComplete }) {
  return (
    <section className="panel-block">
      <div className="section-title">
        <ClipboardList size={18} />
        <h3>Chapter Checklist</h3>
      </div>
      <div className="checklist">
        {(chapter.checklist || []).map((task) => (
          <label className="check-row" key={task.id}>
            <input
              type="checkbox"
              checked={Boolean(checklist[task.id])}
              onChange={(event) => onToggle(chapter.id, task.id, event.target.checked)}
            />
            <span>{task.label}</span>
            <small>{task.minutes} min</small>
          </label>
        ))}
      </div>
      <button
        className={complete ? "secondary-button complete" : "primary-button"}
        onClick={() => onComplete(chapter.id)}
        disabled={complete}
      >
        <CheckCircle2 size={17} />
        {complete ? "Completed" : "Mark Chapter Complete"}
      </button>
    </section>
  );
}

function SourcePanel({ chapter }) {
  return (
    <section className="panel-block">
      <div className="section-title">
        <FileText size={18} />
        <h3>Sources</h3>
      </div>
      <div className="source-list">
        {(chapter.sourceRefs || []).map((source, index) => (
          <span key={`${source.file}-${index}`}>{formatSourceLabel(source)}</span>
        ))}
      </div>
    </section>
  );
}

function CoveragePanel({ coverage }) {
  if (!coverage) return null;

  return (
    <section className="panel-block">
      <div className="section-title">
        <BarChart3 size={18} />
        <h3>Coverage</h3>
      </div>
      <div className="coverage-grid">
        <span>Transcript snippets <strong>{coverage.transcriptSnippets}</strong></span>
        <span>Note pages <strong>{coverage.courseNotePagesInChapter}</strong></span>
        <span>Vocabulary pages <strong>{coverage.vocabularyPagesInChapter}</strong></span>
        <span>Flashcards <strong>{coverage.flashcardsExtracted}</strong></span>
      </div>
    </section>
  );
}

function GrammarSection({ grammar }) {
  return (
    <section className="content-section">
      <div className="section-title">
        <Layers3 size={18} />
        <h3>Grammar and Notes</h3>
      </div>
      {grammar.map((item) => (
        <div className="grammar-block" key={item.title}>
          <h4>{item.title}</h4>
          <p>{item.explanation}</p>
          <ul className="objective-list">
            {(item.points || []).map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function SentenceFormation({ sentenceFormation }) {
  if (!sentenceFormation) return null;

  return (
    <section className="content-section">
      <div className="section-title">
        <TextCursorInput size={18} />
        <h3>Sentence Formation</h3>
      </div>
      <div className="pattern-grid">
        {sentenceFormation.patterns.map((pattern) => (
          <div className="pattern-card" key={pattern.name}>
            <strong>{pattern.name}</strong>
            <span>{pattern.formula}</span>
            <small>{pattern.example}</small>
          </div>
        ))}
      </div>
      <div className="example-list">
        {sentenceFormation.examples.map((example) => (
          <div className="example-row" key={`${example.de}-${example.pattern}`}>
            <strong>{example.de}</strong>
            <span>{example.en}</span>
            <small>{example.pattern}</small>
          </div>
        ))}
      </div>
      <div className="exercise-list compact">
        {sentenceFormation.drills.map((drill) => (
          <div className="exercise-row" key={drill}>
            <span>drill</span>
            <p>{drill}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function VocabularySection({ items }) {
  const [query, setQuery] = useState("");
  const filtered = items.filter((item) => {
    const haystack = `${item.de} ${item.en} ${item.type}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  });

  return (
    <section className="content-section">
      <div className="section-title split-title">
        <span>
          <Sparkles size={18} />
          <h3>All Chapter Flashcard Words</h3>
        </span>
        <label className="search-field">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
          />
        </label>
      </div>
      <div className="vocab-grid dense">
        {filtered.map((item) => (
          <div className="vocab-card" key={item.id}>
            <strong>{item.de}</strong>
            <span>{item.en}</span>
            <small>{item.type} · page {item.page}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function ExerciseSection({ exercises }) {
  return (
    <section className="content-section">
      <div className="section-title">
        <ListChecks size={18} />
        <h3>Exercises</h3>
      </div>
      <div className="exercise-list">
        {exercises.map((exercise) => (
          <div className="exercise-row" key={exercise.prompt}>
            <span>{exercise.type}</span>
            <p>{exercise.prompt}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function FlashcardDeck({ levelId, chapterId, userId, onReviewed }) {
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dueOnly, setDueOnly] = useState(false);

  useEffect(() => {
    async function loadCards() {
      const payload = await apiGet(
        `/levels/${levelId}/flashcards?chapterId=${chapterId}&userId=${userId}&dueOnly=${dueOnly}`
      );
      setCards(payload.cards);
      setIndex(0);
      setFlipped(false);
    }

    loadCards();
  }, [levelId, chapterId, userId, dueOnly]);

  async function review(rating) {
    const card = cards[index];
    if (!card) return;

    await apiPost(`/progress/${userId}/flashcards/${encodeURIComponent(card.id)}/review`, {
      rating
    });
    await onReviewed();

    const nextIndex = index + 1;
    if (nextIndex >= cards.length) {
      const payload = await apiGet(
        `/levels/${levelId}/flashcards?chapterId=${chapterId}&userId=${userId}&dueOnly=${dueOnly}`
      );
      setCards(payload.cards);
      setIndex(0);
    } else {
      setIndex(nextIndex);
    }
    setFlipped(false);
  }

  const card = cards[index];

  return (
    <section className="content-section flashcard-section">
      <div className="section-title split-title">
        <span>
          <MessageSquareText size={18} />
          <h3>Spaced Repetition</h3>
        </span>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={dueOnly}
            onChange={(event) => setDueOnly(event.target.checked)}
          />
          Due only
        </label>
      </div>

      {card ? (
        <div className="deck-layout">
          <button className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(!flipped)}>
            <small>{card.type} · box {card.review.box}</small>
            <strong>{flipped ? card.back : card.front}</strong>
            <span>{flipped ? card.front : card.hint}</span>
          </button>
          <div className="deck-controls">
            <span>
              {index + 1}/{cards.length}
            </span>
            <button className="secondary-button" onClick={() => review("again")}>
              <RefreshCcw size={16} />
              Again
            </button>
            <button className="primary-button" onClick={() => review("know")}>
              <CheckCircle2 size={16} />
              Know
            </button>
          </div>
        </div>
      ) : (
        <div className="empty-state">No cards in this filter.</div>
      )}
    </section>
  );
}

function Quiz({ chapter, userId, onAttempt }) {
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  useEffect(() => {
    setAnswers({});
    setResult(null);
  }, [chapter.id]);

  async function submitQuiz() {
    const scoredAnswers = (chapter.quiz || []).map((question) => ({
      questionId: question.id,
      answer: answers[question.id] || "",
      correct: answers[question.id] === question.answer
    }));
    const score = scoredAnswers.filter((answer) => answer.correct).length;
    const payload = {
      lessonId: chapter.id,
      answers: scoredAnswers,
      score,
      total: chapter.quiz.length
    };

    await apiPost(`/progress/${userId}/quizzes/${chapter.id}/attempt`, payload);
    setResult(payload);
    await onAttempt();
  }

  return (
    <section className="content-section">
      <div className="section-title">
        <CheckCircle2 size={18} />
        <h3>Quiz</h3>
      </div>
      <div className="quiz-list">
        {(chapter.quiz || []).map((question) => (
          <div className="quiz-question" key={question.id}>
            <strong>{question.prompt}</strong>
            <div className="choice-grid">
              {question.choices.map((choice) => {
                const selected = answers[question.id] === choice;
                const revealed = Boolean(result);
                const correct = choice === question.answer;
                return (
                  <button
                    key={choice}
                    className={`choice-button ${selected ? "selected" : ""} ${
                      revealed && correct ? "correct" : ""
                    } ${revealed && selected && !correct ? "wrong" : ""}`}
                    onClick={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: choice
                      }))
                    }
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
            {result ? <small>{question.explanation}</small> : null}
          </div>
        ))}
      </div>
      <button className="primary-button" onClick={submitQuiz}>
        <CheckCircle2 size={17} />
        Submit Quiz
      </button>
      {result ? (
        <div className="quiz-result">
          Score {result.score}/{result.total}
        </div>
      ) : null}
    </section>
  );
}
