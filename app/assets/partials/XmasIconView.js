// Components
import Sprite from "@/components/Sprite";

// Styles
import Styles from "../styles.module.scss";

const CELL = 20; // one sprite pixel at px=20

// santa hat over the buddy's head, in sprite cells (row 0 sits right above the body)
const HAT = [
  // red cone, drooping to the right
  ["#c8323c", 4, -1, 8, 1],
  ["#c8323c", 5, -2, 6, 1],
  ["#c8323c", 7, -3, 4, 1],
  ["#c8323c", 10, -4, 2, 1],
  ["#a8222c", 9, -3, 1, 1],
  // fluffy brim and pom-pom
  ["#f4f6fb", 2, 0, 12, 1],
  ["#f4f6fb", 12, -5, 2, 2],
];

// falling snow, in 6px flakes across the dark backdrop
const FLAKES = [
  [30, 40], [96, 22], [170, 60], [250, 30], [330, 52], [56, 110], [300, 120],
  [20, 190], [350, 200], [130, 150], [70, 250], 
];

// the orange buddy at its laptop on a snowy night, wearing a santa hat
const XmasIconView = () => (
  <div className={Styles.icon}>
    <div className={Styles.iconFrame}>
      <div className={Styles.iconInner} style={{ position: "relative" }}>
        <svg className={Styles.snow} viewBox="0 0 396 396" width="396" height="396" shapeRendering="crispEdges">
          {FLAKES.map(([x, y]) => (
            <g key={`${x}-${y}`} fill="#e8eef8" opacity="0.85">
              <rect x={x} y={y + 3} width="9" height="3" />
              <rect x={x + 3} y={y} width="3" height="9" />
            </g>
          ))}
          {/* snow piled on the ground */}
          <rect x="0" y="292" width="396" height="104" fill="#e8eef8" />
          <rect x="0" y="284" width="44" height="8" fill="#e8eef8" />
          <rect x="340" y="284" width="56" height="8" fill="#e8eef8" />
          <rect x="356" y="276" width="40" height="8" fill="#e8eef8" />
          <rect x="0" y="340" width="396" height="4" fill="#c9d4e6" />
          <rect x="0" y="372" width="396" height="4" fill="#c9d4e6" />
        </svg>
        <div className={Styles.desk} style={{ borderBottomColor: "#e8eef8", position: "relative" }}>
          <div style={{ position: "relative" }}>
            <Sprite color="#D97757" pose={{ state: "working", facing: "front" }} frame={0} px={CELL} />
            <svg
              viewBox={`0 -6 16 7`}
              width={16 * CELL}
              height={7 * CELL}
              style={{ position: "absolute", left: 0, top: -6 * CELL }}
              shapeRendering="crispEdges"
            >
              {HAT.map(([fill, x, y, w, h]) => (
                <rect key={`${x}${y}${fill}`} x={x} y={y} width={w} height={h} fill={fill} />
              ))}
            </svg>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default XmasIconView;
