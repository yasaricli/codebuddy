import { useEffect, useState } from "react";

// Components
import Sprite from "@/components/Sprite";
import PixelIcon from "@/components/PixelIcon";

// Partials
import TrayMenu from "./TrayMenu";
import { REPO, DOWNLOAD } from "./links";

// Styles
import Styles from "../styles.module.scss";

// the clock on the right of the menu bar; empty until the browser knows the time
const useClock = () => {
  const [now, setNow] = useState("");
  useEffect(() => {
    const format = () =>
      setNow(new Date().toLocaleString("en-US", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).replace(/,/g, ""));
    format();
    const timer = setInterval(format, 15000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

// a Mac menu bar: the app's menus on the left, its tray item and the clock on the right
const MenuBar = ({ buddies, trayOpen, setTrayOpen, openChat }) => {
  const clock = useClock();

  return (
    <nav className={Styles.menuBar}>
      <span className={Styles.appName}>
        <Sprite color="#D97757" pose={{ facing: "front" }} px={2} />
        CodeBuddy
      </span>
      <a href={DOWNLOAD}>Download</a>
      <a href={`${REPO}/releases`}>Releases</a>
      <a href={REPO} className={Styles.withIcon}>
        <PixelIcon kind="github" size={12} />
        Source
      </a>
      <span className={Styles.spacer} />
      <div className={Styles.trayItem}>
        <button type="button" className={trayOpen ? Styles.trayOn : undefined} onClick={() => setTrayOpen(!trayOpen)} aria-expanded={trayOpen}>
          <Sprite color="#f2f2f2" pose={{ facing: "front" }} px={1} />
          {buddies.length}
        </button>
        {trayOpen && <TrayMenu buddies={buddies} openChat={openChat} />}
      </div>
      <span className={Styles.clock}>{clock}</span>
    </nav>
  );
};

export default MenuBar;
