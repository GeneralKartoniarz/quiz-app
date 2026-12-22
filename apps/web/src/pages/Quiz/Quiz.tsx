import styles from "./Quiz.module.css";
import { useState, useMemo, useEffect, useCallback } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { QuizGrid, type QuizItem } from "../../components/QuizGrid/QuizGrid";
import type { LayoutContextType } from "../../components/Layout/Layout";
import { getPublicDecks, getMyDecks } from "../../api/decks";
import { getStoredToken } from "../../api/auth";
import type { DeckListItemResponse } from "@quiz-app/shared-types";

export const Quiz = () => {
  const layoutContext = useOutletContext<LayoutContextType | undefined>();
  const [localSearchQuery] = useState("");
  const searchQuery = layoutContext?.searchQuery ?? localSearchQuery;
  const [sortBy, setSortBy] = useState("popular"); // 'popular' | 'title' | 'questions'

  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const publicDecks = await getPublicDecks();
      let allDecks: DeckListItemResponse[] = [...publicDecks];

      if (getStoredToken()) {
        try {
          const myDecks = await getMyDecks();
          const existingIds = new Set(allDecks.map((d) => d.id));
          for (const myDeck of myDecks) {
            if (!existingIds.has(myDeck.id)) {
              allDecks.push(myDeck);
            }
          }
        } catch {
          // Jeśli pobieranie moich talii się nie powiedzie, kontynuujemy z publicznymi
        }
      }

      const mappedQuizzes: QuizItem[] = allDecks
        .filter((deck) => deck.defaultMode === "QUIZ")
        .map((deck) => {
          const parsedTags = deck.description
            ? deck.description
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
            : [];

          return {
            id: deck.id,
            title: deck.title,
            questionsCount: deck._count?.flashcards ?? 0,
            tags: parsedTags.length > 0 ? parsedTags : ["Quiz"],
            author: deck.author?.username ?? "Użytkownik",
            linkTo: `/learn-quiz/${deck.id}`,
          };
        });

      setQuizzes(mappedQuizzes);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się pobrać quizów z bazy danych.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const filteredQuizzes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return quizzes
      .filter((quiz) => {
        if (!query) return true;
        return (
          quiz.title.toLowerCase().includes(query) ||
          quiz.tags.some((tag) => tag.toLowerCase().includes(query)) ||
          quiz.author.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (sortBy === "title") return a.title.localeCompare(b.title);
        if (sortBy === "questions") return b.questionsCount - a.questionsCount;
        return 0;
      });
  }, [quizzes, searchQuery, sortBy]);

  if (loading) {
    return (
      <div className={styles.loadingWrapper}>
        <div className={styles.spinner}></div>
        <p>Wczytywanie quizów z bazy danych...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorWrapper}>
        <h3 className={styles.errorTitle}>Błąd połączenia</h3>
        <p className={styles.errorMessage}>{error}</p>
        <button
          type="button"
          className={styles.retryBtn}
          onClick={() => fetchQuizzes()}
        >
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  if (quizzes.length === 0) {
    return (
      <div className={styles.emptyWrapper}>
        <h2 className={styles.emptyTitle}>Brak zapisanych quizów</h2>
        <p className={styles.emptySubtitle}>
          W bazie danych nie znaleziono jeszcze żadnych quizów. Bądź pierwszym i
          stwórz własny!
        </p>
        <Link to="/stworz-quiz" className={styles.createBtn}>
          + Stwórz pierwszy quiz
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.top}>
        <hr className={styles.hr} />
        <h1 className={styles.title}>Quizy - Próba twojej wiedzy</h1>
      </div>
      {filteredQuizzes.length === 0 ? (
        <div className={styles.emptyWrapper}>
          <h2 className={styles.emptyTitle}>Brak wyników wyszukiwania</h2>
          <p className={styles.emptySubtitle}>
            Nie znaleziono quizów pasujących do frazy „{searchQuery.trim()}”.
          </p>
        </div>
      ) : (
        <QuizGrid
          quizList={filteredQuizzes}
          sortBy={sortBy}
          setSortBy={setSortBy}
        />
      )}
    </div>
  );
};

export default Quiz;
