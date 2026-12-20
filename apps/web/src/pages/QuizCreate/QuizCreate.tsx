import styles from "./QuizCreate.module.css";
import { useState } from "react";
import { SetTittle } from "../../components/QuizComponents/Create/SetTittle";
import {
  AddQuestion,
  type QuestionData,
} from "../../components/QuizComponents/Create/AddQuestion";
import { getStoredToken } from "../../api/auth";

export const QuizCreate = () => {
  const [title, setTitle] = useState<string>("");
  const [tags, setTags] = useState<string[]>([]);
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);

  const [questions, setQuestions] = useState<QuestionData[]>([
    {
      id: 1,
      question: "",
      rightAnswer: "",
      wrongAnswer1: "",
      wrongAnswer2: "",
      wrongAnswer3: "",
    },
  ]);

  const handleRemoveQuestion = (id: string | number) => {
    if (questions.length <= 1) {
      setQuestions([
        {
          id: Date.now(),
          question: "",
          rightAnswer: "",
          wrongAnswer1: "",
          wrongAnswer2: "",
          wrongAnswer3: "",
        },
      ]);
      return;
    }
    setQuestions((prev) => prev.filter((question) => question.id !== id));
  };

  const handleQuestionChange = (
    id: string | number,
    field:
      | "question"
      | "rightAnswer"
      | "wrongAnswer1"
      | "wrongAnswer2"
      | "wrongAnswer3"
      | "customAnswerTime",
    value: string,
  ) => {
    setQuestions((prev) =>
      prev.map((question) =>
        question.id === id ? { ...question, [field]: value } : question,
      ),
    );
  };

  // Stan komunikacji z API
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleAddQuestion = () => {
    const newQuestion: QuestionData = {
      id: Date.now(),
      question: "",
      rightAnswer: "",
      wrongAnswer1: "",
      wrongAnswer2: "",
      wrongAnswer3: "",
    };
    setQuestions((prev) => [...prev, newQuestion]);
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);

    // 1. Sprawdzenie uwierzytelnienia użytkownika
    const token = getStoredToken();
    if (!token) {
      setError(
        "Musisz być zalogowany, aby móc zapisać talię fiszek w bazie danych.",
      );
      return;
    }

    // 2. Walidacja tytułu talii
    if (!title.trim()) {
      setError("Podaj tytuł talii przed zapisaniem.");
      return;
    }

    // 3. Walidacja fiszek
    const validCards = questions.filter(
      (f) =>
        f.question.trim() &&
        f.rightAnswer.trim() &&
        f.wrongAnswer1.trim() &&
        f.wrongAnswer2.trim() &&
        f.wrongAnswer3.trim(),
    );

    if (validCards.length === 0) {
      setError(
        "Dodaj co najmniej jedną fiszkę z uzupełnionym pytaniem i odpowiedzią.",
      );
      return;
    }

    // Sprawdzenie, czy użytkownik nie zostawił częściowo wypełnionej fiszki
    const hasIncompleteCard = questions.some(
      (f) =>
        (!f.question.trim() &&
          f.rightAnswer.trim() &&
          f.wrongAnswer1.trim() &&
          f.wrongAnswer2.trim() &&
          f.wrongAnswer3.trim()) ||
        (f.question.trim() &&
          !f.rightAnswer.trim() &&
          f.wrongAnswer1.trim() &&
          f.wrongAnswer2.trim() &&
          f.wrongAnswer3.trim()) ||
        (f.question.trim() &&
          f.rightAnswer.trim() &&
          !f.wrongAnswer1.trim() &&
          f.wrongAnswer2.trim() &&
          f.wrongAnswer3.trim()) ||
        (f.question.trim() &&
          f.rightAnswer.trim() &&
          f.wrongAnswer1.trim() &&
          !f.wrongAnswer2.trim() &&
          f.wrongAnswer3.trim()) ||
        (f.question.trim() &&
          f.rightAnswer.trim() &&
          f.wrongAnswer1.trim() &&
          f.wrongAnswer2.trim() &&
          !f.wrongAnswer3.trim()),
    );

    if (hasIncompleteCard) {
      setError(
        "Upewnij się, że każda rozpoczęta fiszka ma uzupełnione zarówno pytanie, jak i odpowiedź.",
      );
      return;
    }

    setLoading(true);

    // wysyłanie do API dodać kiedy baza będzie gotowa!!!!!!!!!!!!!!!
    //   try {
    //     const createdDeck = await createDeck({
    //       title: title.trim(),
    //       description: tags.length > 0 ? tags.join(", ") : undefined,
    //       isPublic: isPublic,
    //       flashcards: validCards.map((c) => ({
    //         frontText: c.frontText.trim(),
    //         backText: c.backText.trim(),
    //         hint: c.hint?.trim() || undefined,
    //       })),
    //     });

    //     setSuccess(
    //       `Talia "${createdDeck.title}" z ${validCards.length} fiszkami została pomyślnie zapisana w bazie danych!`,
    //     );

    //     // Po krótkiej chwili przekieruj na stronę główną lub do profilu
    //     setTimeout(() => {
    //       navigate("/");
    //     }, 2000);
    //   } catch (err: unknown) {
    //     setError(
    //       err instanceof Error
    //         ? err.message
    //         : "Wystąpił nieoczekiwany błąd podczas zapisywania talii.",
    //     );
    //   } finally {
    //     setLoading(false);
    //   }
  };

  return (
    <div className={styles.pageWrapper}>
      <h1>Stwórz swój quiz</h1>
      <SetTittle
        questionsCount={questions.length}
        title={title}
        tags={tags}
        isPublic={isPublic}
        thumbnailUrl={thumbnailUrl}
        onTitleChange={setTitle}
        onTagsChange={setTags}
        onVisibilityChange={setIsPublic}
        onThumbnailChange={setThumbnailUrl}
      />

      {questions.map((question, index) => (
        <AddQuestion
          key={question.id}
          id={index + 1}
          question={question}
          onChange={(field, value) =>
            handleQuestionChange(question.id, field, value)
          }
          onDelete={() => handleRemoveQuestion(question.id)}
        />
      ))}

      <div className={styles.buttonRow}>
        <button
          type="button"
          className={styles.addFlashcard}
          onClick={handleAddQuestion}
          disabled={loading}
        >
          + Dodaj pytanie
        </button>

        <button
          type="button"
          className={styles.createDeck}
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? "⏳ Zapisywanie w bazie danych..." : "✔ Zatwierdź quiz"}
        </button>
      </div>
    </div>
  );
};

export default QuizCreate;
