// Components
import HpBar from "@/components/HpBar";
import NameTag from "@/components/NameTag";
import Sprite from "@/components/Sprite";

// Hooks
import useFrame from "@/hooks/useFrame";

// Store
import useCharacterStore from "@/store/useCharacterStore";

// Styles
import Styles from "../styles.module.scss";

// the grabbable part: name tag + sprite. Press, drag, release = throw; release in place = click (main decides)
const BuddyBody = ({ name, color, px }) => {
  const frame = useFrame();
  const pose = useCharacterStore((state) => state.pose);
  const context = useCharacterStore((state) => state.context);
  const branch = useCharacterStore((state) => state.branch);
  const { hoverEnter, hoverLeave, startDrag, endDrag, openMenu } = useCharacterStore.getState();

  const pointerDown = (e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startDrag();
  };

  const pointerUp = (e) => {
    if (e.button !== 0) return;
    endDrag();
  };

  const contextMenu = (e) => {
    e.preventDefault();
    openMenu();
  };

  return (
    <div
      className={Styles.body}
      onMouseEnter={hoverEnter}
      onMouseLeave={hoverLeave}
      onPointerDown={pointerDown}
      onPointerUp={pointerUp}
      onLostPointerCapture={endDrag}
      onContextMenu={contextMenu}
    >
      {context.known && <HpBar used={context.used} />}
      <NameTag name={name} state={pose.state} branch={branch} />
      <Sprite color={color} pose={pose} frame={frame} px={px} />
    </div>
  );
};

export default BuddyBody;
