// Components
import StatusDot from "@/components/StatusDot";

// Styles
import Styles from "./styles.module.scss";

const NameTag = ({ name, state, branch }) => (
  <div className={Styles.shadow}>
    <div className={Styles.tag}>
      <StatusDot state={state} />
      {name}
      {branch && <span className={Styles.branch}>{branch}</span>}
    </div>
  </div>
);

export default NameTag;
