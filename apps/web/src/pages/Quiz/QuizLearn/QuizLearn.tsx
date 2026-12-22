import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useSearchParams, Link, useLocation } from "react-router-dom";
import styles from "./QuizLearn.module.css";
import { getDeckById, getPublicDecks, getMyDecks } from "../../../api/decks";
import { getStoredToken } from "../../../api/auth";
import type {
  DeckDetailsResponse,
  DeckListItemResponse,
  FlashcardResponse,
} from "@quiz-app/shared-types";

interface AnswerOption {
  text: string;
  isCorrect: boolean;
}

interface PreparedQuestion {
  id: string;
  frontText: string;
  timeLimitSeconds: number;
  options: AnswerOption[];
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

function shuffleArray<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function prepareQuestions(
  cards: FlashcardResponse[],
  defaultTimeLimitSeconds: number,
): PreparedQuestion[] {
  const fallbackPool = Array.from(
    new Set(cards.map((c) => c.backText.trim()).filter(Boolean)),
  );

  return cards.map((card) => {
    const correctText = card.backText.trim();
    const seen = new Set<string>([correctText.toLowerCase()]);
    const wrongAnswers: string[] = [];

    for (const rawDistractor of card.distractors ?? []) {
      const distractor = rawDistractor.trim();
      const key = distractor.toLowerCase();
      if (distractor && !seen.has(key)) {
        seen.add(key);
        wrongAnswers.push(distractor);
      }
      if (wrongAnswers.length === 3) break;
    }

    if (wrongAnswers.length < 3) {
      const candidates = shuffleArray(fallbackPool);
      for (const candidate of candidates) {
        const key = candidate.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          wrongAnswers.push(candidate);
        }
        if (wrongAnswers.length === 3) break;
      }
    }

    const options = shuffleArray<AnswerOption>([
      { text: correctText, isCorrect: true },
      ...wrongAnswers.map((text) => ({ text, isCorrect: false })),
    ]);

    return {
      id: card.id,
      frontText: card.frontText,
      timeLimitSeconds: card.timeLimitSeconds ?? defaultTimeLimitSeconds ?? 30,
      options,
    };
  });
}

export const QuizLearn = () => {
  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const targetDeckId = paramId || searchParams.get("id");

  const [deck, setDeck] = useState<DeckDetailsResponse | null>(null);
  const [questions, setQuestions] = useState<PreparedQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
    null,
  );
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const [isTimedOut, setIsTimedOut] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);

  const isAnswered = selectedOptionIndex !== null || isTimedOut;
  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    let isCancelled = false;

    const loadQuiz = async () => {
      setLoading(true);
      setError(null);
      setDeck(null);
      setQuestions([]);
      setCurrentIndex(0);
      setSelectedOptionIndex(null);
      setIsTimedOut(false);
      setScore(0);
      setIsCompleted(false);

      try {
        let activeId = targetDeckId;

        if (!activeId) {
          const publicDecks = await getPublicDecks();
          let availableDecks: DeckListItemResponse[] = [...publicDecks];

          if (getStoredToken()) {
            try {
              const myDecks = await getMyDecks();
              const existingIds = new Set(availableDecks.map((d) => d.id));
              for (const myDeck of myDecks) {
                if (!existingIds.has(myDeck.id)) {
                  availableDecks.push(myDeck);
                }
              }
            } catch {
              // Jeśli pobieranie moich talii się nie powiedzie, kontynuujemy z publicznymi
            }
          }

          const firstQuiz = availableDecks.find(
            (item) => item.defaultMode === "QUIZ",
          );

          if (!firstQuiz) {
            if (!isCancelled) {
              setError(
                "W bazie danych nie znaleziono jeszcze żadnych quizów do rozwiązania.",
              );
              setLoading(false);
            }
            return;
          }

          activeId = firstQuiz.id;
        }

        const fetchedDeck = await getDeckById(activeId);
        if (isCancelled) return;

        const prepared = prepareQuestions(
          fetchedDeck.flashcards ?? [],
          fetchedDeck.defaultTimeLimitSeconds,
        );

        setDeck(fetchedDeck);
        setQuestions(prepared);
        setTimeLeft(prepared[0]?.timeLimitSeconds ?? fetchedDeck.defaultTimeLimitSeconds ?? 30);
        setIsCompleted(prepared.length === 0);
      } catch (err: unknown) {
        if (!isCancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać quizu z bazy danych.",
          );
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    loadQuiz();

    return () => {
      isCancelled = true;
    };
  }, [targetDeckId, location.pathname, reloadKey]);

  // Odliczanie czasu dla bieżącego pytania
  useEffect(() => {
    if (loading || error || isCompleted || !currentQuestion || isAnswered) {
      return;
    }

    if (timeLeft <= 0) {
      setIsTimedOut(true);
      return;
    }

    const timerId = window.setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearTimeout(timerId);
  }, [loading, error, isCompleted, currentQuestion, isAnswered, timeLeft]);

  const handleSelectOption = useCallback(
    (optionIndex: number) => {
      if (isAnswered || !currentQuestion) return;
      const option = currentQuestion.options[optionIndex];
      if (!option) return;

      setSelectedOptionIndex(optionIndex);
      if (option.isCorrect) {
        setScore((prev) => prev + 1);
      }
    },
    [isAnswered, currentQuestion],
  );

  const handleNextQuestion = useCallback(() => {
    if (currentIndex + 1 >= questions.length) {
      setIsCompleted(true);
      return;
    }

    const nextIndex = currentIndex + 1;
    setCurrentIndex(nextIndex);
    setSelectedOptionIndex(null);
    setIsTimedOut(false);
    setTimeLeft(questions[nextIndex]?.timeLimitSeconds ?? 30);
  }, [currentIndex, questions]);

  const handleRestart = useCallback(() => {
    if (!deck) return;
    const prepared = prepareQuestions(
      deck.flashcards ?? [],
      deck.defaultTimeLimitSeconds,
    );
    setQuestions(prepared);
    setCurrentIndex(0);
    setSelectedOptionIndex(null);
    setIsTimedOut(false);
    setScore(0);
    setIsCompleted(prepared.length === 0);
    setTimeLeft(prepared[0]?.timeLimitSeconds ?? deck.defaultTimeLimitSeconds ?? 30);
  }, [deck]);

  // Skróty klawiszowe: 1-4 / A-D (wybór odpowiedzi), Enter / Spacja (kolejne pytanie)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === "input" || targetTag === "textarea") return;
      if (loading || error || isCompleted || !currentQuestion) return;

      if (isAnswered) {
        if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          handleNextQuestion();
        }
        return;
      }

      const key = e.key.toLowerCase();
      const indexMap: Record<string, number> = {
        "1": 0,
        a: 0,
        "2": 1,
        b: 1,
        "3": 2,
        c: 2,
        "4": 3,
        d: 3,
      };
      if (key in indexMap) {
        const idx = indexMap[key];
        if (idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    loading,
    error,
    isCompleted,
    currentQuestion,
    isAnswered,
    handleSelectOption,
    handleNextQuestion,
  ]);

  const tags = useMemo(() => {
    if (!deck?.description) return [];
    return deck.description
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }, [deck?.description]);

  if (loading) {
    return (
      <div className={styles.loadingWrapper}>
        <div className={styles.spinner}></div>
        <p>Wczytywanie quizu z bazy danych...</p>
      </div>
    );
  }

  if (error || !deck) {
    return (
      <div className={styles.errorWrapper}>
        <h3 className={styles.errorTitle}>Błąd wczytywania quizu</h3>
        <p className={styles.errorMessage}>
          {error ?? "Nie znaleziono żądanego quizu."}
        </p>
        <div className={styles.completedActions}>
          <button
            type="button"
            className={styles.restartBtn}
            onClick={() => setReloadKey((prev) => prev + 1)}
          >
            Spróbuj ponownie
          </button>
          <Link to="/quiz" className={styles.backBtn}>
            Wróć do listy quizów
          </Link>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className={styles.emptyWrapper}>
        <h2 className={styles.emptyTitle}>Quiz „{deck.title}” jest pusty</h2>
        <p className={styles.emptySubtitle}>
          Ten quiz nie zawiera jeszcze żadnych pytań.
        </p>
        <div className={styles.completedActions}>
          <Link to="/stworz-quiz" className={styles.restartBtn}>
            Stwórz nowy quiz
          </Link>
          <Link to="/quiz" className={styles.backBtn}>
            Wróć do listy quizów
          </Link>
        </div>
      </div>
    );
  }

  if (isCompleted || !currentQuestion) {
    const percent = Math.round((score / questions.length) * 100);
    return (
      <div className={styles.completedWrapper}>
        <div className={styles.completedIcon}>🎉</div>
        <h2 className={styles.completedTitle}>Quiz zakończony!</h2>
        <p className={styles.completedDesc}>
          Twój wynik w quizie <strong>„{deck.title}”</strong>:{" "}
          <strong>
            {score} / {questions.length}
          </strong>{" "}
          ({percent}%)
        </p>
        <div className={styles.completedActions}>
          <button
            type="button"
            className={styles.restartBtn}
            onClick={handleRestart}
          >
            Zagraj ponownie
          </button>
          <Link to="/quiz" className={styles.backBtn}>
            Wróć do listy quizów
          </Link>
        </div>
      </div>
    );
  }

  const totalCount = questions.length;
  const progressPercent =
    ((currentIndex + (isAnswered ? 1 : 0)) / totalCount) * 100;
  const selectedIsCorrect =
    selectedOptionIndex !== null
      ? currentQuestion.options[selectedOptionIndex]?.isCorrect
      : false;

  const optionColorClasses = [styles.a, styles.b, styles.c, styles.d];

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.top}>
        <h3>{deck.title}</h3>
        <p className={styles.questionCounter}>
          Pytanie {currentIndex + 1}/{totalCount} · Wynik: {score}
        </p>
      </div>

      <div className={styles.progressBarContainer}>
        <div
          className={styles.progressBarFill}
          style={{ width: `${progressPercent}%` }}
        ></div>
      </div>

      <div className={styles.questionWrapper}>
        <hr className={styles.bar}></hr>
        {tags.length > 0 && <p className={styles.tags}>{tags.join(", ")}</p>}
        <h2>{currentQuestion.frontText}</h2>
      </div>

      <div className={styles.timeCounter}>
        <div
          className={`${styles.time} ${!isAnswered && timeLeft <= 5 ? styles.timeUrgent : ""}`}
        >
          <h3>{timeLeft}</h3>
        </div>
        {isAnswered && (
          <div className={styles.feedbackBar}>
            <span
              className={
                selectedIsCorrect
                  ? styles.feedbackCorrect
                  : styles.feedbackWrong
              }
            >
              {isTimedOut
                ? "Czas minął!"
                : selectedIsCorrect
                  ? "Poprawna odpowiedź!"
                  : "Błędna odpowiedź!"}
            </span>
            <button
              type="button"
              className={styles.nextBtn}
              onClick={handleNextQuestion}
            >
              {currentIndex + 1 >= totalCount
                ? "Zobacz wynik"
                : "Następne pytanie →"}
            </button>
          </div>
        )}
      </div>

      <div className={styles.answersWrapper}>
        {currentQuestion.options.map((option, index) => {
          const letter = OPTION_LETTERS[index] ?? String(index + 1);
          const colorClass = optionColorClasses[index] ?? styles.a;
          const isSelected = selectedOptionIndex === index;

          const stateClasses = [
            isAnswered && option.isCorrect ? styles.answerCorrect : "",
            isAnswered && isSelected && !option.isCorrect
              ? styles.answerWrong
              : "",
            isAnswered && !option.isCorrect && !isSelected
              ? styles.answerDimmed
              : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={`${currentQuestion.id}-${index}`}
              type="button"
              className={`${styles.answer} ${colorClass} ${stateClasses}`}
              onClick={() => handleSelectOption(index)}
              disabled={isAnswered}
            >
              <div className={styles.letter}>
                <h1>{letter}</h1>
              </div>
              <div className={styles.answerText}>
                <h3>{option.text}</h3>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default QuizLearn;
