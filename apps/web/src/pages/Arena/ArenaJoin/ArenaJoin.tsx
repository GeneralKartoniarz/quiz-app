import styles from "./ArenaJoin.module.css";
import { Hero } from "./../../../components/Hero/Hero";
import { ArenaCreate } from "./../../../components/Arena/ArenaCreate/ArenaCreate";

export const ArenaJoin = () => {
  return (
    <div className={styles.pageWrapper}>
      <Hero />
      <div className={styles.banner}></div>
      <ArenaCreate />
    </div>
  );
};

export default ArenaJoin;
