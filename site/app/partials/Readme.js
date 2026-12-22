// Components
import PixelFrame from "@/components/PixelFrame";
import PixelIcon from "@/components/PixelIcon";

// Partials
import { REPO, DOWNLOAD } from "./links";
import pkg from "../../../package.json";

// Styles
import Styles from "../styles.module.scss";

// what a buddy does, written the way Claude Code lists finished steps
const FEATURES = [
  ["One buddy per session", "a real claude, running in the folder you pick"],
  ["Types while Claude works", "and calls you when Claude needs an answer"],
  ["Click it for the chat", "a full Claude Code terminal, its own shell beside it"],
  ["Drop files on it", "screenshots arrive in Claude as [Image #1]"],
  ["HP bar", "how much context is left in the conversation"],
];

// the page's one window: a README you can read at a glance
const Readme = () => (
  <PixelFrame className={Styles.readme} innerClassName={Styles.readmeInner}>
    <header className={Styles.readmeBar}>
      <b>README.md</b>
      <small>~/codebuddy</small>
    </header>
    <div className={Styles.readmeBody}>
      <h1 className={Styles.title}>
        CODE<span>BUDDY</span>
      </h1>
      <p className={Styles.tagline}>Pixel buddies for your Claude Code sessions. They live on your Mac&apos;s desktop.</p>
      <ul className={Styles.features}>
        {FEATURES.map(([what, more]) => (
          <li key={what}>
            <i />
            <b>{what}</b> <span>{more}</span>
          </li>
        ))}
      </ul>
      <div className={Styles.actions}>
        <a className={Styles.download} href={DOWNLOAD}>
          Download v{pkg.version}
        </a>
        <a className={Styles.ghost} href={REPO}>
          <PixelIcon kind="github" size={14} />
          Source
        </a>
      </div>
      <p className={Styles.meta}>Free and MIT &middot; Apple Silicon &middot; needs Claude Code &middot; notarized &middot; updates itself</p>
    </div>
  </PixelFrame>
);

export default Readme;
