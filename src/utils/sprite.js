// The buddy sprite and bubble icons, drawn from small pixel grids.

// 7x7 bubble icons
export const ICONS = {
  done: { fill: "var(--done)", rows: ["......#", ".....##", "#...##.", "##.##..", ".###...", "..#....", "......."] },
  waiting: { fill: "var(--wait)", rows: [".###...", "#...#..", "...#...", "..#....", "..#....", ".......", "..#...."] },
  note: { fill: "var(--buddy)", rows: ["..####.", "..#..#.", "..#..#.", "..#..#.", ".##.##.", "###.##.", ".#....."] },
  heart: { fill: "#e86fa8", rows: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#...", "......."] },
  github: { fill: "var(--text)", rows: [".#...#.", ".#####.", "#######", "##.#.##", "#######", ".#####.", "..#.#.."] },
  dizzy: { fill: "var(--wait)", rows: ["#.#.#.#", ".......", "#.....#", "...#...", "#.....#", ".......", "#.#.#.#"] },
};

export const SPRITE_COLS = 16;
export const SPRITE_ROWS = 9;

// 14x7 grid: body cols 2-11 rows 0-4, arms on the sides, 4 legs below.
// pose: { state, facing, moving, airborne, mood, asleep, tired }; frame drives walking, typing and blinking.
export const drawBuddy = (ctx, { color, pose, frame, px }) => {
  const cell = (x, y, fill) => {
    // rainbow: hue runs across the columns and drifts with the frame
    ctx.fillStyle = fill === "rainbow" ? `hsl(${(x * 22 + frame * 9) % 360} 80% 64%)` : fill;
    ctx.fillRect((x + 1) * px, y * px, px, px);
  };
  const rect = (x, y, w, h, fill) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cell(x + i, y + j, fill);
  };

  const { state, facing, moving, airborne, mood, asleep, tired } = pose;
  // legs kick while held in the air
  const step = (moving || mood === "grabbed") && frame % 2 === 1;
  // "shell": a command runs in the buddy's own terminal; it types the same way, at a terminal instead of the laptop
  const typing = state === "working" || state === "shell";
  // asleep: slumped a row lower, legs folded under
  const top = asleep ? 2 : 1 + (step ? 1 : 0);

  rect(2, top, 10, 5, color);

  // arms: typing alternates left/right, walking swings
  const leftArm = typing ? frame % 2 : step ? 1 : 0;
  const rightArm = typing ? (frame + 1) % 2 : moving && !step ? 1 : 0;
  rect(0, top + 2 + leftArm, 2, 2, color);
  rect(12, top + 2 + rightArm, 2, 2, color);

  drawEyes(cell, rect, { top, typing, facing, mood, frame, asleep, tired });

  // legs: tucked in the air, alternate while walking
  [3, 5, 8, 10].forEach((x, i) => {
    const short = airborne || asleep || (step && i % 2 === 0);
    rect(x, top + 5, 1, short ? 1 : 2, color);
  });

  if (state === "working") drawLaptop(cell, rect, top);
  if (state === "shell") drawTerminal(cell, rect, top, frame);
  // a little "z" floating up by the head, on and off
  if (asleep && frame % 10 < 7) ["###", "..#", ".#.", "###"].forEach((row, y) => [...row].forEach((c, x) => c === "#" && cell(12 + x, y, "#c8c8d0")));
};

const drawEyes = (cell, rect, { top, typing, facing, mood, frame, asleep, tired }) => {
  // asleep: closed, a flat line each
  if (asleep) {
    rect(3, top + 2, 2, 1, "#000");
    rect(9, top + 2, 2, 1, "#000");
    return;
  }
  // grabbed: wide surprised eyes
  if (mood === "grabbed") {
    rect(3, top + 1, 2, 2, "#000");
    rect(9, top + 1, 2, 2, "#000");
    return;
  }
  // dizzy: little x eyes
  if (mood === "dizzy") {
    [[3, top + 1], [10, top + 1]].forEach(([x, y]) => {
      [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]].forEach(([dx, dy]) => cell(x + dx, y + dy, "#000"));
    });
    return;
  }
  // eyes look where we're going (or dart left and right after a click); blink now and then
  const look = mood === "looking" ? (frame % 2 ? 1 : -1) : typing || facing === "front" ? 0 : facing === "right" ? 1 : -1;
  // tired (context nearly full): eyes stay half shut
  const blink = tired || frame % 40 === 0;
  const eyeY = top + 1 + (blink ? 1 : 0);
  rect(3 + look + (look < 0 ? 1 : 0), eyeY, 1, blink ? 1 : 2, "#000");
  rect(10 + look - (look > 0 ? 1 : 0), eyeY, 1, blink ? 1 : 2, "#000");
};

// a little terminal facing us: dark screen, green prompt, blinking cursor
const drawTerminal = (cell, rect, top, frame) => {
  rect(3, top + 3, 8, 3, "#3a3a46");
  rect(4, top + 3, 6, 2, "#141418");
  cell(4, top + 4, "#4cbf7a");
  if (frame % 4 < 2) cell(6, top + 4, "#f2f2f2");
  rect(2, top + 6, 10, 1, "#7d8087");
};

// back of a laptop in front of the buddy, lit screen glow on top
const drawLaptop = (cell, rect, top) => {
  rect(3, top + 3, 8, 3, "#b9bcc2");
  rect(3, top + 3, 8, 1, "#d8dbe0");
  cell(6, top + 4, "#8a8d93");
  cell(7, top + 4, "#8a8d93");
  rect(2, top + 6, 10, 1, "#7d8087");
};
