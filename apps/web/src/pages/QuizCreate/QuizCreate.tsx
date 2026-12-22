import styles from "./QuizCreate.module.css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SetTittle } from "../../components/QuizComponents/Create/SetTittle";
import {
  AddQuestion,
  type QuestionData,
} from "../../components/QuizComponents/Create/AddQuestion";
import { getStoredToken } from "../../api/auth";
import { createDeck } from "../../api/decks";

export const QuizCreate = () => {
  const navigate = useNavigate(); 

  const [title, setTitle] = useState<string>(""); 
  const [tags, setTags] = useState<string[]>([]); 
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null); 
  const [defaultTimeLimit, setDefaultTimeLimit] = useState<number>(30);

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

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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

    const token = getStoredToken();
    if (!token) {
      setError("Musisz być zalogowany, aby zapisać quiz w bazie danych.");
      return;
    }

    if (!title.trim()) {
      setError("Podaj tytuł quizu przed zapisaniem.");
      return;
    }

    if (
      !Number.isInteger(defaultTimeLimit) ||
      defaultTimeLimit < 5 ||
      defaultTimeLimit > 120
    ) {
      setError(
        "Domyślny czas na odpowiedź musi być liczbą całkowitą w przedziale 5–120 sekund.",
      );
      return;
    }

    const validQuestions = questions.filter(
      (q) =>
        q.question.trim() &&
        q.rightAnswer.trim() &&
        q.wrongAnswer1.trim() &&
        q.wrongAnswer2.trim() &&
        q.wrongAnswer3.trim(),
    );

    const hasIncompleteQuestion = questions.some((q) => {
      const fields = [
        q.question.trim(),
        q.rightAnswer.trim(),
        q.wrongAnswer1.trim(),
        q.wrongAnswer2.trim(),
        q.wrongAnswer3.trim(),
      ];
      const filledCount = fields.filter(Boolean).length;
      return filledCount > 0 && filledCount < fields.length;
    });

    if (hasIncompleteQuestion) {
      setError(
        "Upewnij się, że każde rozpoczęte pytanie ma uzupełnioną treść, poprawną odpowiedź oraz wszystkie 3 błędne odpowiedzi.",
      );
      return;
    }

    if (validQuestions.length === 0) {
      setError(
        "Dodaj co najmniej jedno kompletne pytanie przed zapisaniem quizu.",
      );
      return;
    }

    const invalidCustomTime = validQuestions.some((q) => {
      if (!q.customAnswerTime || q.customAnswerTime.trim() === "") {
        return false;
      }
      const parsed = Number(q.customAnswerTime);
      return (
        Number.isNaN(parsed) ||
        !Number.isInteger(parsed) ||
        parsed < 5 ||
        parsed > 120
      );
    });

    if (invalidCustomTime) {
      setError(
        "Indywidualny czas na pytanie musi być liczbą całkowitą w przedziale 5–120 sekund.",
      );
      return;
    }

    setLoading(true);

    try {
      const createdQuiz = await createDeck({
        title: title.trim(),
        description: tags.length > 0 ? tags.join(", ") : undefined,
        isPublic,
        defaultMode: "QUIZ",
        defaultTimeLimitSeconds: defaultTimeLimit,
        flashcards: validQuestions.map((q) => {
          const parsedTime =
            q.customAnswerTime && q.customAnswerTime.trim() !== ""
              ? Number(q.customAnswerTime)
              : undefined; 

          return {
            frontText: q.question.trim(),
            backText: q.rightAnswer.trim(),
            distractors: [
              q.wrongAnswer1.trim(),
              q.wrongAnswer2.trim(),
              q.wrongAnswer3.trim(),
            ],
            timeLimitSeconds: parsedTime,
          };
        }),
      }); 

      setSuccess(
        `Quiz "${createdQuiz.title}" z ${validQuestions.length} pytaniami został pomyślnie zapisany.`,
      );

      setTimeout(() => {
        navigate("/quiz");
      }, 1500);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Wystąpił nieoczekiwany błąd podczas zapisywania quizu.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.pageWrapper}>
      <h1>Stwórz swój quiz</h1>

      {error && (
        <div className={styles.alertError}>
          <span>{error}</span>
          {!getStoredToken() && (
            <Link to="/profile">Zaloguj się tutaj →</Link>
          )}
        </div>
      )}

      {success && <div className={styles.alertSuccess}>{success}</div>}

      <SetTittle
        questionsCount={questions.length}
        title={title}
        tags={tags}
        isPublic={isPublic}
        thumbnailUrl={thumbnailUrl}
        answerTime={defaultTimeLimit}
        onTitleChange={setTitle}
        onTagsChange={setTags}
        onVisibilityChange={setIsPublic}
        onThumbnailChange={setThumbnailUrl}
        onAnswerTimeChange={setDefaultTimeLimit}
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
          {loading ? "Zapisywanie w bazie danych..." : "Zatwierdź quiz"}
        </button>
      </div>
    </div>
  );
};

export default QuizCreate;
