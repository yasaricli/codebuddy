// Components
import Sprite from "@/components/Sprite";
import Bubble from "@/components/Bubble";
import HpBar from "@/components/HpBar";

// Partials
import { MOODS } from "./moods";
import PixelSky from "./PixelSky";

// Styles
import Styles from "../styles.module.scss";

const MoodsView = () => (
  <div className={Styles.moods}>
    <PixelSky width={1280} height={300} horizon={252} />
    <div className={Styles.moodsFloor} />
    {MOODS.map(({ label, color, pose, say }, i) => (
      <div key={label} className={Styles.mood} style={{ "--buddy": color }}>
        <div className={Styles.moodBubble}>{say && <Bubble kind={say[0]} text={say[1]} />}</div>
        <HpBar used={10 + i * 16} />
        <Sprite color={color} pose={pose} px={8} />
        <span className={Styles.moodLabel}>{label}</span>
      </div>
    ))}
  </div>
);

export default MoodsView;
