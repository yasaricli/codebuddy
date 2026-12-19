import { useEffect } from "react";

// Components
import Bubble from "@/components/Bubble";

// Store
import useCharacterStore from "@/store/useCharacterStore";

// Utils
import { cx } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

const SpeechBubble = () => {
  const bubble = useCharacterStore((state) => state.bubble);
  const menuOpen = useCharacterStore((state) => state.menuOpen);
  const hideBubble = useCharacterStore((state) => state.hideBubble);

  useEffect(() => {
    if (!bubble.visible || bubble.sticky) return;
    const timer = setTimeout(hideBubble, bubble.ms);
    return () => clearTimeout(timer);
  }, [bubble, hideBubble]);

  return <Bubble kind={bubble.kind} text={bubble.text} className={cx(Styles.bubble, bubble.visible && !menuOpen && Styles.show)} />;
};

export default SpeechBubble;
