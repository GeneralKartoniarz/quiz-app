import { useId, useState, type ChangeEvent, type CSSProperties } from "react";
import styles from "./ArenaCreate.module.css";

const MIN_PLAYERS = 1;
const MAX_PLAYERS = 200;
const DEFAULT_PLAYERS = 10;

export const ArenaCreate = () => {
  const [playersCount, setPlayersCount] = useState<number>(DEFAULT_PLAYERS);
  const [playersInput, setPlayersInput] = useState<string>(
    String(DEFAULT_PLAYERS),
  );
  const playersRangeId = useId();
  const playersNumberId = useId();

  const handleRangeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value);
    setPlayersCount(value);
    setPlayersInput(String(value));
  };

  const handleNumberChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setPlayersInput(raw);

    if (raw.trim() === "") return;

    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return;

    const clamped = Math.min(
      MAX_PLAYERS,
      Math.max(MIN_PLAYERS, Math.round(parsed)),
    );
    setPlayersCount(clamped);

    if (parsed > MAX_PLAYERS) {
      setPlayersInput(String(MAX_PLAYERS));
    }
  };

  const handleNumberBlur = () => {
    if (playersInput.trim() === "") {
      setPlayersInput(String(playersCount));
      return;
    }

    const parsed = Number(playersInput);
    const clamped = Number.isNaN(parsed)
      ? playersCount
      : Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, Math.round(parsed)));

    setPlayersCount(clamped);
    setPlayersInput(String(clamped));
  };

  const progressPercent =
    ((playersCount - MIN_PLAYERS) / (MAX_PLAYERS - MIN_PLAYERS)) * 100;

  return (
    <div className={styles.mainContainer}>
      <div className={styles.sectionTitle}>
        Stwórz swoją własną arenę i zaproś innych do gry!
      </div>

      <div className={styles.arenaOptions}>
        <div className={styles.left}>
          <h2>Podaj nazwę swojej areny</h2>
          <input
            type="text"
            className={styles.input}
            placeholder="Nazwa areny"
          />

          <h2>Określ liczbę graczy</h2>
          <div className={styles.players}>
            <h4 className={styles.max}>Maksymalnie 200 graczy na arenie</h4>
            <input
              id={playersRangeId}
              type="range"
              min={MIN_PLAYERS}
              max={MAX_PLAYERS}
              step={1}
              value={playersCount}
              onChange={handleRangeChange}
              aria-label="Liczba graczy (suwak)"
              className={styles.range}
              style={
                {
                  "--slider-progress": `${progressPercent}%`,
                } as CSSProperties
              }
            />
            <input
              id={playersNumberId}
              type="number"
              min={MIN_PLAYERS}
              max={MAX_PLAYERS}
              value={playersInput}
              onChange={handleNumberChange}
              onBlur={handleNumberBlur}
              aria-label="Liczba graczy"
              className={styles.numberOfPlayers}
              placeholder="Liczba graczy"
            />
          </div>

          <h2>Ustawienia prywatności areny</h2>
          <select name="" id="" className={styles.select}>
            <option value="Private">Prywatna</option>
            <option value="Public">Publiczna</option>
          </select>
        </div>
      </div>
    </div>
  );
};

export default ArenaCreate;
