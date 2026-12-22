import { useEffect, useRef, useState } from "react";

// Components
import Sprite from "@/components/Sprite";
import Bubble from "@/components/Bubble";
import NameTag from "@/components/NameTag";
import HpBar from "@/components/HpBar";

// Partials
import ChatMock from "./ChatMock";
import SantaHat from "./SantaHat";

// Hooks
import usePlayground, { FLOOR_H } from "./usePlayground";

// Utils
import { accent } from "@/utils/palette";
import { cx } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

const CHAT_W = 420;

// smaller buddies on phones so the whole crew still fits on the floor
const usePixelSize = () => {
  const [px, setPx] = useState(6);
  useEffect(() => {
    const pick = () => setPx(window.innerWidth < 720 ? 4 : 6);
    pick();
    window.addEventListener("resize", pick);
    return () => window.removeEventListener("resize", pick);
  }, []);
  return px;
};

const Actor = ({ b, px, frame, grab, move, release, holiday }) => {
  const pose = { state: b.state, facing: b.dir, moving: b.moving, airborne: b.alt > 0, mood: b.grabbed ? "grabbed" : b.mood };
  const say = b.bubble || (b.say && { kind: b.say[0], text: b.say[1] });

  return (
    <div
      className={cx(Styles.actor, b.grabbed && Styles.grabbed)}
      // as wide as the sprite, so x is the sprite's left edge; the tag and bubble overflow evenly around it
      style={{ width: 16 * px, transform: `translate(${Math.round(b.x)}px, ${-Math.round(b.alt)}px)`, "--buddy": accent(b.color) }}
      onPointerDown={grab(b.name)}
      onPointerMove={move}
      onPointerUp={release}
      onLostPointerCapture={release}
    >
      {say && <Bubble kind={say.kind} text={say.text} className={Styles.actorBubble} />}
      <HpBar used={b.used} />
      <NameTag name={b.name} state={b.state} />
      <div className={Styles.spriteBox} style={holiday ? { marginTop: 5 * px } : undefined}>
        {holiday && <SantaHat px={px} className={Styles.hat} />}
        <Sprite color={b.color} pose={pose} frame={frame} px={px} />
      </div>
    </div>
  );
};

// the hero's floor: live buddies you can click (chat) and toss around
const Playground = ({ open, setOpen, holiday }) => {
  const scene = useRef();
  const px = usePixelSize();
  const { bodies, tick, grab, move, release } = usePlayground(scene, px, open, setOpen);
  const frame = Math.floor(tick / 5);
  const opened = bodies.find((b) => b.name === open);
  const width = scene.current?.clientWidth || 0;
  const chatW = Math.min(CHAT_W, width - 32);
  const center = opened ? opened.x + 8 * px : 0;
  const chatLeft = Math.round(Math.max(16, Math.min(center - chatW / 2, width - chatW - 16)));

  return (
    <div ref={scene} className={Styles.scene}>
      <div className={cx(Styles.floor, holiday && Styles.snowFloor)} style={{ height: FLOOR_H }} />
      {opened && width > 0 && (
        <ChatMock
          buddy={opened}
          left={chatLeft}
          width={chatW}
          bottom={FLOOR_H + Math.round(opened.alt) + 9 * px + 92}
          tail={Math.round(Math.max(24, Math.min(center - chatLeft, chatW - 24)))}
          onClose={() => setOpen("")}
        />
      )}
      <div className={Styles.actors} style={{ bottom: FLOOR_H }}>
        {bodies.map((b) => (
          <Actor key={b.name} b={b} px={px} frame={frame} grab={grab} move={move} release={release} holiday={holiday} />
        ))}
      </div>
      <p className={Styles.credit}>
        MIT &middot; made by <a href="https://github.com/yasaricli">yasaricli</a> and contributors
      </p>
      <p className={Styles.hint}>
        <svg viewBox="0 0 7 7" width="12" height="12" shapeRendering="crispEdges" className={Styles.hintArrow}>
          <path d="M3 0h1v1H3zM2 1h3v1H2zM1 2h5v1H1zM0 3h7v1H0zM3 4h1v3H3z" />
        </svg>
        These are live. Grab one and toss it.
      </p>
    </div>
  );
};

export default Playground;
