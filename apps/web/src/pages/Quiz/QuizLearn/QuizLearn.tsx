import styles from "./QuizLearn.module.css";

const totalCount = 10;
const masteredCount = 1;
const currentCard = 1;

const progressPercent = totalCount > 0 ? (masteredCount / totalCount) * 100 : 0;

export const QuizLearn = () => {
  return (
    <div className={styles.pageWrapper}>
      <div className={styles.top}>
        <h3>Tytuł Quizu</h3>
        <p className={styles.questionCounter}>Pytanie 1/10</p>
      </div>

      <div className={styles.progressBarContainer}>
        <div
          className={styles.progressBarFill}
          style={{ width: `${progressPercent}%` }}
        ></div>
      </div>

      <div className={styles.questionWrapper}>
        <hr className={styles.bar}></hr>
        <p className={styles.tags}>TAGS</p>
        <h2>Przykładowe pytanie takie do podglądu na stronie 123???</h2>
      </div>

      <div className={styles.timeCounter}>
        <div className={styles.time}>
          <h3>20</h3>
        </div>
      </div>

      <div className={styles.answersWrapper}>
        <div className={`${styles.answer} ${styles.a}`}>
          <div className={styles.letter}>
            <h1>A</h1>
          </div>
          <div className={styles.answerText}>
            <h3>
              Odpowiedź A dłuższa testowa odpowiedź na pytanie w quizie dla
              testu odpowiedź
            </h3>
          </div>
        </div>
        <div className={`${styles.answer} ${styles.b}`}>
          <div className={styles.letter}>
            <h1>B</h1>
          </div>
          <div className={styles.answerText}>
            <h3>
              Odpowiedź B dłuższa testowa odpowiedź na pytanie w quizie dla
              testu odpowiedź
            </h3>
          </div>
        </div>
        <div className={`${styles.answer} ${styles.c}`}>
          <div className={styles.letter}>
            <h1>C</h1>
          </div>
          <div className={styles.answerText}>
            <h3>
              Odpowiedź C dłuższa testowa odpowiedź na pytanie w quizie dla
              testu odpowiedź
            </h3>
          </div>
        </div>
        <div className={`${styles.answer} ${styles.d}`}>
          <div className={styles.letter}>
            <h1>D</h1>
          </div>
          <div className={styles.answerText}>
            <h3>
              Odpowiedź D dłuższa testowa odpowiedź na pytanie w quizie dla
              testu odpowiedź
            </h3>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuizLearn;

// skończyłem na ustawianiu przycisków odpowiedzi
