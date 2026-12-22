// Styles
import Styles from "../styles.module.scss";

// pixel flakes falling over the desktop; fixed spots so every visit looks the same
const FLAKES = Array.from({ length: 42 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: -((i * 1.7) % 12),
  duration: 9 + ((i * 3) % 7),
  size: i % 3 === 0 ? 6 : 4,
}));

const Snow = () => (
  <div className={Styles.snow} aria-hidden="true">
    {FLAKES.map((f, i) => (
      <i
        key={i}
        style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s` }}
      />
    ))}
  </div>
);

export default Snow;
