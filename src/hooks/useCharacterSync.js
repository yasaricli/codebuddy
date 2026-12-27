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
  const setBranch = useCharacterStore((state) => state.setBranch);
  const closeMenu = useCharacterStore((state) => state.closeMenu);

  useEffect(() => {
    const offPose = on("pose", setPose);
    const offBubble = on("bubble", showBubble);
    const offBubbleClear = on("bubble-clear", hideBubble);
    const offContext = on("context", setContext);
    const offBranch = on("branch", setBranch);
    const offMenuClose = on("menu-close", closeMenu);
    return () => {
      offPose();
      offBubble();
      offBubbleClear();
      offContext();
      offBranch();
      offMenuClose();
    };
  }, [setPose, showBubble, hideBubble, setContext, setBranch, closeMenu]);
};

export default useCharacterSync;
