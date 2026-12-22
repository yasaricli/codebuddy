// a santa hat on the buddy's head, in sprite cells: row 0 sits right above the body
const PARTS = [
  ["#c8323c", 4, -1, 8, 1],
  ["#c8323c", 5, -2, 6, 1],
  ["#c8323c", 7, -3, 4, 1],
  ["#c8323c", 10, -4, 2, 1],
  ["#a8222c", 9, -3, 1, 1],
  ["#f4f6fb", 2, 0, 12, 1],
  ["#f4f6fb", 12, -5, 2, 2],
];

const SantaHat = ({ px, className }) => (
  <svg className={className} style={{ marginBottom: -px }} viewBox="0 -5 16 6" width={16 * px} height={6 * px} shapeRendering="crispEdges" aria-hidden="true">
    {PARTS.map(([fill, x, y, w, h], i) => (
      <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
    ))}
  </svg>
);

export default SantaHat;
