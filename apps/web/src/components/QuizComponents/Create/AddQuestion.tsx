import styles from "./AddQuestion.module.css";
import { useState, type ChangeEvent } from "react";

export interface QuestionData {
  id: string | number;
  question: string;
  rightAnswer: string;
  wrongAnswer1: string;
  wrongAnswer2: string;
  wrongAnswer3: string;
  customAnswerTimeBool?: boolean;
  customAnswerTime?: string;
}

export interface AddQuestionProps {
  id: number;
  question?: QuestionData;
  onChange?: (
    field:
      | "question"
      | "rightAnswer"
      | "wrongAnswer1"
      | "wrongAnswer2"
      | "wrongAnswer3"
      | "customAnswerTime",
    value: string,
  ) => void;
  onDelete: () => void;
}

export const AddQuestion = ({
  id,
  question,
  onChange,
  onDelete,
}: AddQuestionProps) => {
  const [showCustomAnswerTime, setShowCustomAnswerTime] = useState<boolean>(
    Boolean(question?.customAnswerTimeBool || question?.customAnswerTime),
  );

  const handleCustomAnswerTimeToggle = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const checked = event.target.checked;
    setShowCustomAnswerTime(checked);
    if (!checked) {
      onChange?.("customAnswerTime", "");
    }
  };

  return (
    <div className={styles.wrapper}>
      <h3>Pytanie {id}</h3>
      <div className={styles.inputsWrapper}>
        <div className={styles.box}>
          <p>Pytanie</p>
          <input
            type="text"
            className={styles.input}
            placeholder="Wpisz treść pytania"
            value={question?.question ?? ""}
            onChange={(e) => onChange?.("question", e.target.value)}
          />
        </div>
        <div className={styles.box}>
          <p>Poprawna odpowiedź</p>
          <input
            type="text"
            className={styles.input}
            placeholder="Wpisz odpowiedź"
            value={question?.rightAnswer ?? ""}
            onChange={(e) => onChange?.("rightAnswer", e.target.value)}
          />
        </div>
      </div>
      <div className={styles.wrongAnswersWrapper}>
        <div>
          <p>1. Błędna odpowiedź</p>
          <input
            type="text"
            className={styles.input}
            placeholder="Wpisz błędną odpowiedź"
            value={question?.wrongAnswer1 ?? ""}
            onChange={(e) => onChange?.("wrongAnswer1", e.target.value)}
          />
        </div>
        <div>
          <p>2. Błędna odpowiedź</p>
          <input
            type="text"
            className={styles.input}
            placeholder="Wpisz błędną odpowiedź"
            value={question?.wrongAnswer2 ?? ""}
            onChange={(e) => onChange?.("wrongAnswer2", e.target.value)}
          />
        </div>
        <div>
          <p>3. Błędna odpowiedź</p>
          <input
            type="text"
            className={styles.input}
            placeholder="Wpisz błędną odpowiedź"
            value={question?.wrongAnswer3 ?? ""}
            onChange={(e) => onChange?.("wrongAnswer3", e.target.value)}
          />
        </div>
      </div>
      <div className={styles.bottom}>
        <div className={styles.customAnswerTime}>
          <p>Niestandardowa ilość sekund na odpowiedź</p>
          <input
            type="checkbox"
            checked={showCustomAnswerTime}
            onChange={handleCustomAnswerTimeToggle}
          />
        </div>
        {showCustomAnswerTime && (
          <input
            type="number"
            min={5}
            max={120}
            step={1}
            className={styles.input}
            placeholder="Podaj czas w sekundach"
            value={question?.customAnswerTime ?? ""}
            onChange={(e) => onChange?.("customAnswerTime", e.target.value)}
          />
        )}
        <button type="button" className={styles.submitBtn} onClick={onDelete}>
          X Usuń pytanie
        </button>
      </div>
    </div>
  );
};

export default AddQuestion;
