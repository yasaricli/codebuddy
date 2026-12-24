import { useEffect, useRef } from "react";

// Styles
import Styles from "../styles.module.scss";

// seeded random, so every render of the README images is the same picture
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const mix = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};

// a night desktop in pixels: stepped sky bands, stars, a moon, two ridges and lit windows down in the valley
const paint = (c, w, h, { horizon, moon }) => {
  const P = 4; // one "pixel" of the scene
  for (let y = 0; y < horizon; y += P * 2) {
    const t = y / horizon;
    c.fillStyle = t < 0.6 ? mix("#121228", "#1e1a3c", t / 0.6) : mix("#1e1a3c", "#2e2448", (t - 0.6) / 0.4);
    c.fillRect(0, y, w, P * 2);
  }
  c.fillStyle = "#2e2448";
  c.fillRect(0, horizon, w, h - horizon);

  const r = rng(7);
  for (let i = 0; i < (w * horizon) / 7000; i++) {
    const x = Math.floor((r() * w) / P) * P, y = Math.floor((r() * horizon * 0.85) / P) * P;
    c.fillStyle = `rgba(242,242,242,${0.25 + r() * 0.55})`;
    c.fillRect(x, y, r() < 0.15 ? P * 2 : P, r() < 0.15 ? P * 2 : P);
  }

  if (moon) {
    const [mx, my, R] = moon;
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++) {
        if (i * i + j * j > R * R + R) continue;
        const crater = (i === -2 && j === -1) || (i === 2 && j === 2) || (i === 3 && j === -3) || (i === -3 && j === 3);
        c.fillStyle = crater ? "#d9cdb8" : "#f4ead8";
        c.fillRect(mx + i * P, my + j * P, P, P);
      }
  }

  // ridges: sums of slow waves, snapped to the pixel grid
  const ridge = (base, amp, step, color, k) => {
    c.fillStyle = color;
    for (let x = 0; x < w; x += step) {
      const v = Math.sin(x * 0.004 * k + 1.3) * 0.6 + Math.sin(x * 0.011 * k + 4.1) * 0.3 + Math.sin(x * 0.027 * k) * 0.1;
      const y = Math.round((base - amp * (0.5 + v / 2)) / step) * step;
      c.fillRect(x, y, step, h - y);
    }
  };
  ridge(horizon - 10, Math.min(170, horizon * 0.4), P * 3, "#3a2f5e", 1);
  ridge(horizon + 4, Math.min(70, horizon * 0.2), P * 2, "#241e3a", 1.6);

  const rw = rng(21);
  for (let i = 0; i < w / 60; i++) {
    c.fillStyle = i % 3 ? "#f0c37a" : "#e58c66";
    c.fillRect(Math.floor((rw() * w) / P) * P, horizon - 8 + Math.floor((rw() * 14) / P) * P, P, P);
  }
};

const PixelSky = ({ width, height, horizon, moon }) => {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const c = canvas.getContext("2d");
    c.scale(dpr, dpr);
    paint(c, width, height, { horizon, moon });
  }, [width, height, horizon, moon]);

  return <canvas ref={ref} className={Styles.sky} style={{ width, height }} aria-hidden="true" />;
};

export default PixelSky;
