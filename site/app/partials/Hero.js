import { useState } from "react";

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
  const holiday = useHoliday();

  return (
    <main className={Styles.hero}>
      {holiday && <Snow />}
      <MenuBar buddies={CAST} />
      <div className={Styles.desk}>
        <Readme />
      </div>
      <Playground open={open} setOpen={setOpen} holiday={holiday} />
    </main>
  );
};

export default Hero;
