// Components
import Sprite from "@/components/Sprite";
import Bubble from "@/components/Bubble";
import NameTag from "@/components/NameTag";
import HpBar from "@/components/HpBar";
import PixelFrame from "@/components/PixelFrame";
import StatusDot from "@/components/StatusDot";
import IconButton from "@/components/IconButton";

// Partials
import PixelSky from "./PixelSky";

// Styles
import Styles from "../styles.module.scss";

// used = share of context used, drives each buddy's HP bar
const CAST = [
  { x: 40, color: "#5B8DEF", name: "API", used: 72, say: ["done", "All done!"] },
  { x: 190, color: "#4CBF7A", name: "MOBILE", used: 20, pose: { moving: true, facing: "left" } },
  { x: 330, color: "#E8C547", name: "DOCS", used: 45, state: "waiting", say: ["waiting", "Waiting for you"] },
  { x: 674, color: "#D97757", name: "WEB", used: 34, state: "working", pose: { state: "working" } },
  { x: 1040, color: "#A174E8", name: "INFRA", used: 88, pose: { facing: "front" } },
];

// fake transcripts; line marks are drawn pixels, never text glyphs
const CHAT_LINES = [
  { mark: "prompt", text: "add a dark mode toggle to settings", path: "" },
  { mark: "ok", text: "Read", path: "src/app/settings/page.js" },
  { mark: "ok", text: "Update", path: "src/store/usePrefsStore.js" },
  { mark: "ok", text: "Update", path: "src/styles/main.scss" },
  { mark: "busy", text: "Wiring the toggle into the header", path: "" },
];

const SHELL_LINES = [
  { mark: "prompt", text: "git status -s", path: "" },
  { text: "M", path: "src/store/usePrefsStore.js" },
  { text: "M", path: "src/styles/main.scss" },
  { mark: "prompt", text: "npm run dev", path: "" },
  { text: "ready on", path: "localhost:3000" },
];

const Lines = ({ lines }) => (
  <div className={Styles.chatBody}>
    {lines.map(({ mark, text, path }) => (
      <p key={text + path} className={Styles.line}>
        <i className={Styles[mark] || Styles.blank} />
        {text} <span className={Styles.dim}>{path}</span>
      </p>
    ))}
  </div>
);

const ChatMock = () => (
  <div className={Styles.chat}>
    <PixelFrame className={Styles.window} innerClassName={Styles.windowInner}>
      <header className={Styles.chatHeader}>
        <StatusDot state="working" size={8} />
        <b>WEB</b>
        <small>~/projects/web</small>
        <em>working</em>
        <IconButton icon="minimize" label="Minimize" />
      </header>
      <Lines lines={CHAT_LINES} />
    </PixelFrame>
    <span className={Styles.chatTail} />
  </div>
);

const ShellMock = () => (
  <div className={Styles.shell}>
    <PixelFrame className={Styles.window} innerClassName={Styles.windowInner}>
      <header className={Styles.chatHeader}>
        <i className={Styles.prompt} />
        <b>WEB</b>
        <small>~/projects/web</small>
        <IconButton icon="close" label="Close terminal" />
      </header>
      <Lines lines={SHELL_LINES} />
    </PixelFrame>
  </div>
);

const BannerView = () => (
  <div className={Styles.banner}>
    <PixelSky width={1280} height={640} horizon={582} moon={[1196, 92, 7]} />
    <h1 className={Styles.title}>
      CODE<span>BUDDY</span>
    </h1>
    <p className={Styles.tagline}>
      Your Claude Code sessions, alive on your desktop.
      <br />
      One pixel buddy per session &mdash; click to chat, toss them around.
    </p>
    <div className={Styles.floor} />
    {CAST.map(({ x, color, name, used, state, pose, say }) => (
      <div key={name} className={Styles.actor} style={{ left: x, "--buddy": color }}>
        {say && <Bubble kind={say[0]} text={say[1]} className={Styles.actorBubble} />}
        <HpBar used={used} />
        <NameTag name={name} state={state} />
        <Sprite color={color} pose={pose} px={7} />
      </div>
    ))}
    <ChatMock />
    <ShellMock />
  </div>
);

export default BannerView;
