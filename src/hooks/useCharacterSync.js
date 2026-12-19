import { useEffect } from "react";

// Store
import useCharacterStore from "@/store/useCharacterStore";

// Utils
import { on } from "@/utils/bridge";

// the one place where main-process events reach the buddy window's store
const useCharacterSync = () => {
  const setPose = useCharacterStore((state) => state.setPose);
  const showBubble = useCharacterStore((state) => state.showBubble);
  const hideBubble = useCharacterStore((state) => state.hideBubble);
  const setContext = useCharacterStore((state) => state.setContext);

  useEffect(() => {
    const offPose = on("pose", setPose);
    const offBubble = on("bubble", showBubble);
    const offBubbleClear = on("bubble-clear", hideBubble);
    const offContext = on("context", setContext);
    return () => {
      offPose();
      offBubble();
      offBubbleClear();
      offContext();
    };
  }, [setPose, showBubble, hideBubble, setContext]);
};

export default useCharacterSync;
