// Styles
import Styles from "./styles.module.scss";

// 5x5 pixel glyphs, drawn as paths (never text characters)
const ICONS = {
  close: "M0 0h1v1H0zM4 0h1v1H4zM1 1h1v1H1zM3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM3 3h1v1H3zM0 4h1v1H0zM4 4h1v1H4z",
  minimize: "M0 4h5v1H0z",
  pin: "M1 0h3v2H1zM0 2h5v1H0zM2 3h1v2H2z",
  terminal: "M0 0h1v1H0zM1 1h1v1H1zM0 2h1v1H0zM2 4h3v1H2z",
  splitRight: "M0 0h5v1H0zM0 4h5v1H0zM0 1h1v3H0zM4 1h1v3H4zM2 1h1v3H2z",
  splitDown: "M0 0h5v1H0zM0 4h5v1H0zM0 1h1v3H0zM4 1h1v3H4zM1 2h3v1H1z",
};

const IconButton = ({ icon, label, onClick, className, pressed }) => (
  <button type="button" className={className || Styles.button} onClick={onClick} aria-label={label} aria-pressed={pressed}>
    <svg viewBox="0 0 5 5" width="10" height="10" shapeRendering="crispEdges">
      <path d={ICONS[icon]} />
    </svg>
  </button>
);

export default IconButton;
