// Components
import StatusDot from "@/components/StatusDot";

// Partials
import { DOWNLOAD } from "./links";

// Styles
import Styles from "../styles.module.scss";

const STATE_LABEL = { idle: "Idle", working: "Working", waiting: "Waiting for you" };

// the app's real menu-bar menu: every buddy and its state, then the menu's own options
const TrayMenu = ({ buddies, openChat }) => (
  <div className={Styles.trayMenu} role="menu">
    <a href={DOWNLOAD} role="menuitem">
      New buddy... <kbd>Cmd N</kbd>
    </a>
    <hr />
    {buddies.map((b) => (
      <button type="button" key={b.name} role="menuitem" onClick={() => openChat(b.name)}>
        <StatusDot state={b.state} size={7} />
        {b.name} &middot; {STATE_LABEL[b.state]}
      </button>
    ))}
    <hr />
    <span className={Styles.check}>Stop buddy movement</span>
    <span className={Styles.check}>Keep bubbles until opened</span>
    <hr />
    <span>Quit</span>
  </div>
);

export default TrayMenu;
