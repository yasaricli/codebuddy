import { useEffect, useState } from "react";

// Partials
import MenuBar from "./MenuBar";
import Readme from "./Readme";
import Playground from "./Playground";
import Snow from "./Snow";
import useHoliday from "./season";
import { CAST } from "./cast";

// Styles
import Styles from "../styles.module.scss";

// the whole page is one screen: a Mac desktop with a menu bar, one window, and live buddies on its floor
const Hero = () => {
  const [open, setOpen] = useState("");
  const [trayOpen, setTrayOpen] = useState(false);
  const holiday = useHoliday();

  // the menu-bar menu starts open where there is room for it
  useEffect(() => setTrayOpen(window.innerWidth >= 1100 && window.innerHeight >= 700), []);

  const openChat = (name) => {
    setOpen(name);
    setTrayOpen(false);
  };

  return (
    <main className={Styles.hero}>
      {holiday && <Snow />}
      <MenuBar buddies={CAST} trayOpen={trayOpen} setTrayOpen={setTrayOpen} openChat={openChat} />
      <div className={Styles.desk}>
        <Readme />
      </div>
      <Playground open={open} setOpen={setOpen} holiday={holiday} />
    </main>
  );
};

export default Hero;
