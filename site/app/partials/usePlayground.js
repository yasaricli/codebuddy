import { useEffect, useRef, useState } from "react";

// Partials
import { CAST } from "./cast";

// the same physics the app runs for buddies on your desktop: walk, hop, get grabbed, get tossed, land dizzy
const FPS = 30;
const GRAVITY = 0.9;
const TOP_ROOM = 120; // a tossed buddy stops this far below the top of the scene

const PHONE_W = 720;

// a phone-wide floor only fits three, spread evenly
const spawn = (width, bw) => {
  const phone = width < PHONE_W;
  const cast = phone ? CAST.filter((c) => c.phone) : CAST;
  return cast.map((c, i) => {
    const x = (width - bw) * (phone ? (i + 0.5) / cast.length : c.at);
    return { ...c, x, alt: 0, vx: 0, vy: 0, dir: "right", target: x, pauseUntil: 0, mood: "normal", moodUntil: 0, bubble: undefined };
  });
};

const land = (b, now) => {
  b.alt = 0;
  if (b.vy < -18) {
    b.mood = "dizzy";
    b.moodUntil = now + 1800;
    b.pauseUntil = now + 2500;
    b.bubble = { kind: "dizzy", text: "Ouch!", until: now + 1800 };
  }
  b.vy = b.vy < -6 ? -b.vy * 0.35 : 0; // small bounce, then settle
  b.vx *= 0.8;
  if (Math.abs(b.vx) < 0.5) b.vx = 0;
};

const fall = (b, maxX, now) => {
  b.vy -= GRAVITY;
  b.alt += b.vy;
  b.x += b.vx;
  if (b.x <= 0 || b.x >= maxX) b.vx = -b.vx * 0.6; // bounce off the scene's sides
  b.x = Math.max(0, Math.min(b.x, maxX));
  if (b.alt <= 0) land(b, now);
};

const walk = (b, maxX, now) => {
  if (Math.abs(b.target - b.x) < 3) {
    b.target = Math.random() * maxX;
    b.pauseUntil = now + 1000 + Math.random() * 4000;
    return;
  }
  b.dir = b.target > b.x ? "right" : "left";
  b.x += b.dir === "right" ? 1.6 : -1.6;
  if (Math.random() < 0.004) b.vy = 11;
};

// open/setOpen live in the page, so the menu-bar menu can open a chat too
const usePlayground = (scene, px, open, setOpen) => {
  const bodies = useRef([]);
  const drag = useRef();
  const [tick, setTick] = useState(0);
  const openRef = useRef(open);
  openRef.current = open;
  const bw = 16 * px;

  useEffect(() => {
    const el = scene.current;
    bodies.current = spawn(el.clientWidth, bw);
    const timer = setInterval(() => {
      const now = Date.now();
      const maxX = el.clientWidth - bw;
      const maxAlt = el.clientHeight - TOP_ROOM;
      bodies.current.forEach((b) => {
        if (b.bubble && now > b.bubble.until) b.bubble = undefined;
        if (b.mood !== "normal" && now > b.moodUntil) b.mood = "normal";
        b.grabbed = drag.current?.name === b.name;
        if (b.grabbed) return follow(b, drag.current, maxX, maxAlt);
        if (b.alt > 0 || b.vy || b.vx) fall(b, maxX, now);
        b.moving = b.state === "idle" && !b.alt && !b.vx && b.mood === "normal" && now > b.pauseUntil && openRef.current !== b.name;
        if (b.moving) walk(b, maxX, now);
      });
      setTick((t) => t + 1);
    }, 1000 / FPS);
    return () => clearInterval(timer);
  }, [scene, bw]);

  // scene coordinates: x from the left, alt above the floor
  const point = (e) => {
    const r = scene.current.getBoundingClientRect();
    return { x: e.clientX - r.left, alt: r.bottom - e.clientY - FLOOR_H };
  };

  const grab = (name) => (e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const b = bodies.current.find((x) => x.name === name);
    const p = point(e);
    drag.current = { name, offX: p.x - b.x, offAlt: p.alt - b.alt, p, start: p, moved: false };
  };

  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    d.p = point(e);
    if (d.moved || Math.hypot(d.p.x - d.start.x, d.p.alt - d.start.alt) <= 4) return;
    d.moved = true;
    setOpen(""); // a real drag clears the stage, like in the app
    bodies.current.find((x) => x.name === d.name).bubble = { kind: "note", text: "Wheee!", until: Infinity };
  };

  // a release without movement is a click: toggle that buddy's chat; otherwise the last frame's motion is the throw
  const release = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = undefined;
    const b = bodies.current.find((x) => x.name === d.name);
    b.bubble = undefined;
    b.target = b.x;
    if (d.moved) return;
    setOpen((current) => (current === d.name ? "" : d.name));
  };

  return { bodies: bodies.current, tick, open, setOpen, grab, move, release };
};

const follow = (b, d, maxX, maxAlt) => {
  const x = Math.max(0, Math.min(d.p.x - d.offX, maxX));
  const alt = Math.max(0, Math.min(d.p.alt - d.offAlt, maxAlt));
  b.vx = x - b.x;
  b.vy = alt - b.alt;
  b.x = x;
  b.alt = alt;
};

export const FLOOR_H = 64;

export default usePlayground;
