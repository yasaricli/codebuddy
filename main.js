import { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, screen, nativeImage, shell } from "electron";
import http from "node:http";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import pty from "node-pty";
import updater from "electron-updater";

import { registerAppScheme, serveApp, appUrl } from "./lib/protocol.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
const preload = path.join(dir, "preload.cjs");

// has to load before the first window: keeps clicks on our panels from activating the app on macOS 27
try {
  createRequire(import.meta.url)("./native/panelfix.node");
} catch (err) {
  console.error("panelfix unavailable, clicking a buddy may leave full screen:", err.message);
}

const CHAR_W = 160;
const CHAR_H = 200;
// buddy size = sprite pixel scale; the window grows with the 16x9 sprite so the menu above it keeps its room
const SIZE_MIN = 3;
const SIZE_MAX = 8;
const SIZE_BASE = 5;
const clampSize = (size) => Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round(Number(size) || SIZE_BASE)));
const charBox = (size) => ({ w: Math.max(CHAR_W, 16 * size + 80), h: CHAR_H + (size - SIZE_BASE) * 9 });
const CHAT_W = 760;
const TAB_W = 40; // the "+" tab hangs off the chat panel's right edge, inside the chat window
const SHELL_MIN_W = 380; // a terminal column's narrowest when the split moves
const WIN_GAP = 6;
const CHAT_H = 520;
const CHAT_MIN_W = 420;
const CHAT_MIN_H = 280;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const FPS = 30;
// an idle buddy nobody has touched for this long lies down and sleeps until something happens
const SLEEP_AFTER = 5 * 60 * 1000;
// context use at which the buddy looks tired and suggests /compact
const TIRED_AT = 85;
// macOS system sounds (/System/Library/Sounds) a buddy can play when it's done or waiting
const SOUNDS = ["Basso", "Blow", "Bottle", "Frog", "Funk", "Glass", "Hero", "Morse", "Ping", "Pop", "Purr", "Sosumi", "Submarine", "Tink"];
const soundOf = (value) => (value === "none" || SOUNDS.includes(value) ? value : "default");
const GRAVITY = 0.9;
// throws, in px per frame: below THROW_MIN the buddy is just dropped, THROW_MAX caps a wild flick
const THROW_MIN = 6;
const THROW_MAX = 60;

const buddies = new Map();
let tray;
let newWin;
let settingsWin;
let hookPort;
let settingsFile;
let quitting = false;
let savedFile;
let prefsFile;
let still = false; // menu's "Stop buddy movement": buddies stay where they stand, dragging still works
let stickyBubbles = false; // menu's "Keep bubbles until opened": done/waiting bubbles stay until their chat opens

// session ids end up in a shell command, so only plain uuid-like ids are accepted
const SESSION_ID = /^[0-9a-f-]{8,64}$/i;

// buddies survive a restart: name, folder, color and Claude session, so each one resumes its conversation
const saveBuddies = () => {
  const list = [...buddies.values()].map(({ name, cwd, color, size, sound, sessionId, admin, panel }) => ({ name, cwd, color, size, sound, sessionId, admin, panel }));
  fs.writeFileSync(savedFile, JSON.stringify(list, null, 2));
};

// the admin buddy: always there, lives in ~, picks up its last conversation, can't be sent away
const ADMIN = { name: "Buddy", color: "rainbow", resume: true, admin: true };
const ensureAdmin = () => {
  if ([...buddies.values()].some((b) => b.admin)) return;
  createBuddy({ ...ADMIN, cwd: app.getPath("home"), restoring: true });
};

const restoreBuddies = () => {
  let list = [];
  try {
    list = JSON.parse(fs.readFileSync(savedFile, "utf8"));
  } catch {
    return;
  }
  list.filter((b) => b?.name && b.cwd && fs.existsSync(b.cwd)).forEach((b) => createBuddy({ ...b, restoring: true }));
};

// Claude Code hooks (and the status line wrapper) POST /<buddyId>/<event> to this server
const startHookServer = () =>
  new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const [, id, event] = req.url.split("/");
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        res.end("ok");
        const buddy = buddies.get(id);
        if (!buddy) return;
        if (event === "status") return onStatusLine(buddy, body);
        // only hooks: the status line already reports a session before any message, and Claude doesn't save those
        rememberSession(buddy, body);
        onHook(buddy, event, body);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });

const writeSettings = () => {
  const cmd = (event) => ({
    hooks: [{ type: "command", command: `curl -s -m 2 -X POST --data-binary @- "http://127.0.0.1:$CODEBUDDY_PORT/$CODEBUDDY_ID/${event}" >/dev/null 2>&1 || true` }],
  });
  const settings = {
    // only Claude Code's status line gets the real context usage, so it goes through statusline.sh
    statusLine: { type: "command", command: `sh '${writeStatusLineScript()}'`, padding: 0 },
    hooks: {
      UserPromptSubmit: [cmd("working")],
      PostToolUse: [{ matcher: "*", ...cmd("working") }],
      Notification: [cmd("waiting")],
      Stop: [cmd("done")],
    },
  };
  settingsFile = path.join(app.getPath("userData"), "hooks.json");
  fs.writeFileSync(settingsFile, JSON.stringify(settings));
};

// posts the status line JSON to the buddy (for its HP bar), then runs the user's own status line unchanged
const writeStatusLineScript = () => {
  const file = path.join(app.getPath("userData"), "statusline.sh");
  fs.writeFileSync(
    file,
    `input=$(cat)
printf '%s' "$input" | curl -s -m 1 -X POST --data-binary @- "http://127.0.0.1:$CODEBUDDY_PORT/$CODEBUDDY_ID/status" >/dev/null 2>&1 &
[ -n "$CODEBUDDY_STATUSLINE" ] && printf '%s' "$input" | sh -c "$CODEBUDDY_STATUSLINE"
exit 0
`
  );
  return file;
};

// shortcut: only the user-level ~/.claude/settings.json status line is chained; project-level ones are skipped
const userStatusLine = () => {
  try {
    const settings = JSON.parse(fs.readFileSync(path.join(app.getPath("home"), ".claude", "settings.json"), "utf8"));
    return settings.statusLine?.command || "";
  } catch {
    return "";
  }
};

// hook and status line payloads carry Claude's session id; saved so the buddy can resume it after a restart
const rememberSession = (buddy, body) => {
  let sessionId;
  try {
    sessionId = JSON.parse(body).session_id;
  } catch {
    return;
  }
  if (!SESSION_ID.test(sessionId || "") || sessionId === buddy.sessionId) return;
  buddy.sessionId = sessionId;
  saveBuddies();
};

// context used, as Claude Code reports it to the status line; drives the HP bar over the buddy
const onStatusLine = (buddy, body) => {
  let used;
  try {
    used = JSON.parse(body).context_window?.used_percentage;
  } catch {
    return;
  }
  if (typeof used !== "number" || used === buddy.context) return;
  const wasTired = buddy.context >= TIRED_AT;
  buddy.context = used;
  buddy.charWin.webContents.send("context", used);
  if (wasTired === used >= TIRED_AT) return;
  sendPose(buddy);
  if (!wasTired) say(buddy, "waiting", "/compact?", 6000);
};

// Claude also sends a Notification after sitting idle for a while ("Claude is waiting for your input");
// that one isn't a question for the user, so it must not flip a finished buddy to "waiting"
const isIdleReminder = (body) => {
  try {
    const { notification_type: type, message } = JSON.parse(body);
    return type === "idle_prompt" || /waiting for your input/i.test(message || "");
  } catch {
    return false;
  }
};

const onHook = (buddy, event, body) => {
  if (event === "working") return setState(buddy, "working");
  if (event === "waiting") {
    // sitting at its prompt: a turn that ended without "done" (an API error) must not look busy forever
    if (isIdleReminder(body)) return buddy.state === "working" && setState(buddy, "idle");
    setState(buddy, "waiting");
    return announce(buddy, "waiting", "Waiting for you");
  }
  if (event !== "done") return;
  buddy.lastDone = Date.now();
  setState(buddy, "idle");
  announce(buddy, "done", "All done!");
};

const setState = (buddy, state) => {
  // PostToolUse reports "working" after every tool; only a real change is worth a redraw and a new tray menu
  if (state === buddy.state) return;
  if (state === "working") clearBubble(buddy);
  buddy.state = state;
  sendPose(buddy);
  buddy.chatWin.webContents.send("status", state);
  refreshTray();
};

const announce = (buddy, kind, text) => {
  if (chatOpen(buddy)) return;
  buddy.charWin.webContents.send("bubble", { kind, text, sticky: stickyBubbles });
  const sound = buddy.sound === "default" || buddy.sound === "none" ? undefined : buddy.sound;
  const n = new Notification({ title: buddy.name, body: text, silent: buddy.sound === "none", sound });
  n.on("click", () => openChat(buddy));
  n.show();
};

// what the buddy looks busy with: Claude's state first; an idle Claude with a command running in the terminal is "shell"
const activity = (buddy) => (buddy.state === "idle" && buddy.shellBusy ? "shell" : buddy.state);

// a program other than the shell itself in the foreground of one of the buddy's terminals = a command is running
const shellBusy = (buddy) =>
  buddy.shells.some(({ proc }) => {
    try {
      return Boolean(proc) && proc.process !== path.basename(process.env.SHELL);
    } catch {
      return false;
    }
  });

const sendPose = (buddy) => {
  const { dir: facing, moving, airborne, asleep } = buddy;
  const mood = buddy.drag ? "grabbed" : buddy.mood;
  const tired = buddy.context >= TIRED_AT;
  buddy.charWin.webContents.send("pose", { state: activity(buddy), facing, moving, airborne, mood, asleep, tired });
};

// full-screen Spaces hide the Dock, so the floor drops to the screen's bottom edge there
let fullscreen = false;
// the cursor over the buddy itself (sprite + name tag, bottom-center of its window)
const underCursor = (buddy, p) => {
  const half = 8 * buddy.size;
  const center = buddy.x + buddy.w / 2;
  const bottom = buddy.y + buddy.h;
  return p.x >= center - half && p.x < center + half && p.y >= bottom - 9 * buddy.size - 24 && p.y < bottom;
};

// main checks the cursor itself so a click always lands: forwarded mouse events miss a buddy walking under a still
// cursor, and a drag from another app (files from Finder) never reaches a click-through window at all.
// Compared with what was last applied, not with the last hover event: those get lost when the Space changes
const catchCursor = (buddy, p) => {
  buddy.underCursor = underCursor(buddy, p);
  if (buddy.hovered && !inside(buddy.charWin, p)) buddy.hovered = false;
  const catching = Boolean(buddy.underCursor || buddy.hovered || buddy.menuOpen || buddy.drag);
  if (catching === buddy.catching) return;
  buddy.catching = catching;
  buddy.charWin.setIgnoreMouseEvents(!catching, { forward: true });
};

// two idle buddies that walk into each other stop, face each other and say hi
const GREET_GAP = 70;
const maybeGreet = (buddy, now) => {
  if (now < buddy.nextGreet) return;
  const calm = (b) => activity(b) === "idle" && !b.airborne && !b.drag && !b.menuOpen && !chatOpen(b) && now >= b.nextGreet;
  const center = (b) => b.x + b.w / 2;
  const friend = [...buddies.values()].find(
    (b) => b !== buddy && calm(b) && Math.abs(center(b) - center(buddy)) < GREET_GAP && displayOf(b).id === displayOf(buddy).id
  );
  if (!friend || !calm(buddy)) return;
  [buddy, friend].forEach((b) => {
    b.nextGreet = now + 60000 + Math.random() * 60000;
    b.pauseUntil = now + 2600;
    b.dir = center(b) < center(b === buddy ? friend : buddy) ? "right" : "left";
    b.vy = -7;
    sendPose(b);
  });
  say(buddy, "heart", ["hi!", "hey!", "yo!"][Math.floor(Math.random() * 3)], 1800);
  setTimeout(() => !friend.charWin.isDestroyed() && say(friend, "note", ["hello!", "sup?", "hi hi"][Math.floor(Math.random() * 3)], 1800), 700);
};

// what the spacewatch helper reports, one word per line
const onWatch = {
  fullscreen: () => { fullscreen = true; },
  desktop: () => { fullscreen = false; },
  // the chat belongs to the screen it was opened on; the buddies come along, the chat doesn't
  space: () => {
    leaveChat();
    refreshBuddies();
  },
  wake: () => refreshBuddies(),
  mousedown: () => clickedAway(),
  // a release outside our windows (e.g. over the menu bar) never reaches the buddy, so the helper reports it
  mouseup: () => buddies.forEach(endDrag),
};

// a Space change or a sleep can lose hover and menu events: close the menus and set every window's mouse mode again
const refreshBuddies = () =>
  buddies.forEach((buddy) => {
    buddy.catching = undefined;
    closeMenu(buddy);
  });
const closeMenu = (buddy) => buddy.menuOpen && buddy.charWin.webContents.send("menu-close");

let watcher;
const watchSpaces = () => {
  // executables can't run from inside app.asar; the packaged build unpacks this one next to it
  watcher = spawn(path.join(dir.replace("app.asar", "app.asar.unpacked"), "native", "spacewatch"));
  watcher.on("error", (err) => console.error("spacewatch unavailable, chats won't close by themselves:", err.message));
  readline.createInterface({ input: watcher.stdout }).on("line", (line) => !quitting && onWatch[line]?.());
  // without it no chat closes on an outside click or a Space change, so bring it back if it dies
  watcher.on("exit", () => !quitting && setTimeout(watchSpaces, 2000));
};
app.on("will-quit", () => watcher?.kill());

// a buddy lives on whichever display holds its center; drag it across to move it to another monitor
const displayOf = (buddy) => screen.getDisplayNearestPoint({ x: Math.round(buddy.x + buddy.w / 2), y: Math.round(buddy.y + buddy.h / 2) });

const ground = (buddy, box = buddy) => {
  const display = buddy ? displayOf(buddy) : screen.getPrimaryDisplay();
  const workArea = fullscreen ? display.bounds : display.workArea;
  return { left: workArea.x, right: workArea.x + workArea.width - box.w, floor: workArea.y + workArea.height - box.h, top: workArea.y };
};

const tick = (buddy) => {
  if (buddy.charWin.isDestroyed()) return;
  const { left, right, floor, top } = ground(buddy);
  const now = Date.now();
  if (now > buddy.shellCheck) {
    buddy.shellCheck = now + 1000;
    buddy.shellBusy = shellBusy(buddy);
  }
  if (now > buddy.branchCheck) {
    buddy.branchCheck = now + 5000;
    const branch = gitBranch(buddy.cwd);
    if (branch !== buddy.branch) buddy.charWin.webContents.send("branch", (buddy.branch = branch));
  }
  const before = `${activity(buddy)}${buddy.moving}${buddy.airborne}${buddy.mood}${buddy.asleep}`;

  if (buddy.drag) followCursor(buddy, top, floor);
  catchCursor(buddy, screen.getCursorScreenPoint());
  if (!buddy.drag) fall(buddy, left, right, floor, top, now);

  // stay put under an open chat so the popover keeps pointing at us
  buddy.moving = !still && activity(buddy) === "idle" && !buddy.drag && !buddy.menuOpen && !buddy.hovered && !buddy.underCursor && !buddy.airborne && !buddy.vx && now > buddy.pauseUntil && !chatOpen(buddy);
  if (activity(buddy) === "waiting" && !buddy.drag && !chatOpen(buddy)) buddy.moving = callForHelp(buddy, left, right, now);

  // anything going on with the buddy keeps it awake; a sleeping one stays put
  const busy = activity(buddy) !== "idle" || buddy.drag || buddy.hovered || buddy.underCursor || buddy.menuOpen || chatOpen(buddy);
  if (busy) buddy.lastActive = now;
  buddy.asleep = now - buddy.lastActive > SLEEP_AFTER;
  if (buddy.asleep) buddy.moving = false;

  if (buddy.moving && activity(buddy) === "idle") walk(buddy, left, right, now);
  if (buddy.moving && activity(buddy) === "idle") maybeGreet(buddy, now);
  if (!buddy.moving && !buddy.drag && !buddy.asleep) maybeEmote(buddy, now);

  // no clamp while dragging, or the buddy could never cross onto the next monitor
  if (!buddy.drag) buddy.x = clamp(buddy.x, left - spriteMargin(buddy), right + spriteMargin(buddy));
  // moving a window costs the WindowServer a redraw; a buddy standing still shouldn't pay it 30 times a second
  const x = Math.round(buddy.x);
  const y = Math.round(buddy.y);
  if (x !== buddy.shownX || y !== buddy.shownY) {
    buddy.shownX = x;
    buddy.shownY = y;
    buddy.charWin.setPosition(x, y);
    // also when only the floor moved: a pinned chat follows from a full-screen Space to a desktop with a Dock
    if (chatOpen(buddy)) layoutChat();
  }
  if (buddy.mood !== "normal" && now > buddy.moodUntil) buddy.mood = "normal";
  if (before !== `${activity(buddy)}${buddy.moving}${buddy.airborne}${buddy.mood}${buddy.asleep}`) sendPose(buddy);
};

// someone is at the buddy: it must not hop out from under a click, or shake its open chat
const attended = (buddy) => buddy.hovered || buddy.underCursor || buddy.menuOpen || chatOpen(buddy);

// a buddy waiting for an answer hops every few seconds, and walks in from the screen's edge where it's easy to miss;
// returns whether it walked this frame
const callForHelp = (buddy, left, right, now) => {
  if (attended(buddy)) return false;
  if (!buddy.airborne && now > buddy.nextHop) {
    buddy.nextHop = now + 2500;
    buddy.vy = -8;
  }
  const margin = (right - left) * 0.12;
  if (still || (buddy.x > left + margin && buddy.x < right - margin)) return false;
  const facing = buddy.x <= left + margin ? "right" : "left";
  if (facing !== buddy.dir) {
    buddy.dir = facing;
    sendPose(buddy);
  }
  buddy.x += facing === "right" ? 1.6 : -1.6;
  return true;
};

// the branch checked out in the buddy's folder, read from .git/HEAD (also for worktrees, where .git is a file)
const gitBranch = (cwd) => {
  for (let at = cwd; ; at = path.dirname(at)) {
    try {
      let git = path.join(at, ".git");
      if (fs.statSync(git).isFile()) git = path.resolve(at, fs.readFileSync(git, "utf8").replace(/^gitdir:\s*/, "").trim());
      const head = fs.readFileSync(path.join(git, "HEAD"), "utf8").trim();
      return head.startsWith("ref: refs/heads/") ? head.slice(16) : head.slice(0, 7);
    } catch {}
    if (at === path.dirname(at)) return "";
  }
};

const followCursor = (buddy, top, floor) => {
  const p = screen.getCursorScreenPoint();
  const x = p.x - buddy.drag.offX;
  const y = Math.max(top, Math.min(p.y - buddy.drag.offY, floor));
  // the last few frames' motion becomes the throw velocity on release
  buddy.drag.trail = [...(buddy.drag.trail || []).slice(-3), { x, y }];
  buddy.x = x;
  buddy.y = y;
  buddy.airborne = true;
  if (buddy.drag.moved || Math.hypot(p.x - buddy.drag.startX, p.y - buddy.drag.startY) <= 4) return;
  buddy.drag.moved = true;
  // a real drag clears the stage: every open chat closes (sessions keep running)
  const open = buddies.get(openId);
  if (open) hideChat(open);
};

// a hard knock against the floor, a wall or the top of the screen
const HARD_HIT = 18;
const ouch = (buddy, now) => {
  buddy.mood = "dizzy";
  buddy.moodUntil = now + 1800;
  buddy.pauseUntil = now + 2500;
  say(buddy, "dizzy", "Ouch!", 1800);
};

// how far the window may stick out past the screen so the sprite itself (centered, 16 cells wide) touches the edge
const spriteMargin = (buddy) => buddy.w / 2 - 8 * buddy.size;

const fall = (buddy, left, right, floor, top, now) => {
  buddy.vy += GRAVITY;
  buddy.y += buddy.vy;
  buddy.x += buddy.vx;
  // bounce off the screen's sides and its top, where the sprite meets the edge
  const lo = left - spriteMargin(buddy);
  const hi = right + spriteMargin(buddy);
  if (buddy.x < lo || buddy.x > hi) {
    buddy.x = clamp(buddy.x, lo, hi);
    if (Math.abs(buddy.vx) > HARD_HIT) ouch(buddy, now);
    buddy.vx = -buddy.vx * 0.6;
  }
  const ceiling = top - (buddy.h - 9 * buddy.size);
  if (buddy.y < ceiling) {
    buddy.y = ceiling;
    if (-buddy.vy > HARD_HIT) ouch(buddy, now);
    buddy.vy = -buddy.vy * 0.5;
  }
  buddy.airborne = buddy.y < floor;
  if (buddy.airborne) return;
  buddy.y = floor;
  if (buddy.vy > HARD_HIT) ouch(buddy, now);
  buddy.vy = buddy.vy > 6 ? -buddy.vy * 0.35 : 0; // small bounce, then settle
  buddy.airborne = buddy.vy < 0;
  buddy.vx *= 0.8;
  if (Math.abs(buddy.vx) < 0.5) buddy.vx = 0;
};

// every now and then an idle buddy hums or shows some love
const maybeEmote = (buddy, now) => {
  if (activity(buddy) !== "idle" || buddy.airborne || attended(buddy) || now < buddy.nextEmote) return;
  buddy.nextEmote = now + 20000 + Math.random() * 40000;
  const [kind, text] = [["note", "la la"], ["heart", ""], ["note", ""], ["heart", "hi!"]][Math.floor(Math.random() * 4)];
  say(buddy, kind, text, 2200);
  if (!still) buddy.vy = -7;
};

const say = (buddy, kind, text, ms) => buddy.charWin.webContents.send("bubble", { kind, text, ms });

// the sticky done/waiting bubble stays until the chat opens or the buddy starts working again
const clearBubble = (buddy) => buddy.charWin.webContents.send("bubble-clear");

const walk = (buddy, left, right, now) => {
  if (Math.abs(buddy.target - buddy.x) < 3) {
    buddy.target = left + Math.random() * (right - left);
    buddy.pauseUntil = now + 1000 + Math.random() * 4000;
    return;
  }
  const facing = buddy.target > buddy.x ? "right" : "left";
  if (facing !== buddy.dir) {
    buddy.dir = facing;
    sendPose(buddy);
  }
  buddy.x += facing === "right" ? 1.6 : -1.6;
  if (!buddy.airborne && Math.random() < 0.004) buddy.vy = -11;
};

// only one chat is open at a time: it pops up above its buddy, tail pointing at the buddy's head.
// openId alone says which one. Never ask the window: on macOS isVisible() and the show/hide events follow what is
// covered on the current Space, so they are wrong around every Space change
let openId;
const chatOpen = (buddy) => buddy.id === openId;

// chat alone: centered over the buddy, kept on screen
const soloRow = (center, left, right, w) => {
  const width = w + TAB_W;
  return { chatX: Math.round(Math.max(left, Math.min(center - w / 2, right - width))), chatW: width };
};

// chat + terminals: they share the screen width (half and half until an edge between them moves the split),
// Claude always on the left and the terminals on the right
// (when the buddy sits on the right half, the chat's tail stops at the panel's right edge)
const splitRow = (left, right, split) => {
  const row = right - left - WIN_GAP;
  const chatW = Math.round(row * split);
  return { chatX: left, chatW, shellX: left + chatW + WIN_GAP, shellW: row - chatW };
};

// a length cut in two with the gap between; the second half takes the rounding
const halves = (start, size) => {
  const first = Math.round((size - WIN_GAP) / 2);
  return [[start, first], [start + first + WIN_GAP, size - first - WIN_GAP]];
};

// the terminals fill the area right of the chat in up to two columns of up to two stacked terminals each
// (split right adds the second column, split down a second terminal in a column: four at most).
// Only edges on the group's outside resize it.
const shellGrid = (shells, { x, y, width, height }) => {
  const cols = shells.some((s) => s.col === 1) ? 2 : 1;
  const xs = cols === 1 ? [[x, width]] : halves(x, width);
  return shells.map((shell) => {
    const column = shells.filter((s) => s.col === shell.col);
    const r = column.indexOf(shell);
    const [cx, cw] = xs[shell.col];
    const [cy, ch] = column.length === 1 ? [y, height] : halves(y, height)[r];
    const edges = [r === 0 && "top", shell.col === 0 && "left", r === 0 && shell.col === 0 && "top-left"].filter(Boolean);
    return { shell, bounds: { x: cx, y: cy, width: cw, height: ch }, edges, right: cols < 2, down: column.length < 2 };
  });
};

const shellsOpen = (buddy) => buddy.shellsShown && buddy.shells.length > 0;
const shellCols = (buddy) => (buddy.shells.some((s) => s.col === 1) ? 2 : 1);

// where the open chat may go: between the screen edges, from the top down to its buddy's head
const chatRoom = (buddy) => {
  const { workArea } = displayOf(buddy);
  return { left: workArea.x + 8, right: workArea.x + workArea.width - 8, top: workArea.y, bottom: ground(buddy).floor + 122 };
};

// the size picked by dragging the edges, kept inside the room (it may have been picked on a bigger monitor);
// the split leaves every terminal column its narrowest
const fitPanel = ({ w, h, split }, { left, right, top, bottom }, cols = 1) => {
  const row = right - left - WIN_GAP;
  return {
    w: Math.round(clamp(w, CHAT_MIN_W, right - left - TAB_W)),
    h: Math.round(clamp(h, CHAT_MIN_H, bottom - top)),
    split: clamp(split, CHAT_MIN_W / row, 1 - (cols * SHELL_MIN_W + (cols - 1) * WIN_GAP) / row),
  };
};

const layoutChat = () => {
  const buddy = buddies.get(openId);
  if (!buddy) return;
  const room = chatRoom(buddy);
  const { left, right, bottom } = room;
  const { w, h, split } = fitPanel(buddy.panel, room, shellCols(buddy));
  const y = bottom - h;
  const center = buddy.x + buddy.w / 2;
  const shellOpen = shellsOpen(buddy);
  const row = shellOpen ? splitRow(left, right, split) : soloRow(center, left, right, w);
  buddy.chatWin.setBounds({ x: row.chatX, y, width: row.chatW, height: h });
  if (shellOpen) {
    shellGrid(buddy.shells, { x: row.shellX, y, width: row.shellW, height: h }).forEach(({ shell, bounds, ...layout }) => {
      shell.win.setBounds(bounds);
      shell.win.webContents.send("shell-layout", layout);
    });
  }
  // the panel is the chat window minus the tab strip on its right (the tab is gone while the terminals are open)
  const panelW = row.chatW - (shellOpen ? 0 : TAB_W);
  buddy.chatWin.webContents.send("anchor", Math.round(Math.max(24, Math.min(center - row.chatX, panelW - 32))));
  buddy.chatWin.webContents.send("shell-state", shellOpen);
};

const openChat = (buddy) => {
  const previous = buddies.get(openId);
  openId = buddy.id;
  if (previous && previous !== buddy) hideChat(previous);
  clearBubble(buddy);
  buddy.openedAt = Date.now();
  layoutChat();
  if (shellsOpen(buddy)) buddy.shells.forEach(({ win }) => win.showInactive());
  buddy.chatWin.show();
  buddy.chatWin.focus();
};

// the buddy's terminals: pixel windows right of the chat, shown and hidden together by the tab on the chat's edge.
// Hiding keeps every shell session alive; × ends one while others are open, and `exit` always ends its own.
// The tab opens a single terminal; split right / split down in a terminal's header add one more at a time.
const toggleShell = (buddy) => {
  if (!buddy.shells.length) return createShell(buddy);
  buddy.shellsShown = !buddy.shellsShown;
  layoutChat();
  buddy.shells.forEach(({ win }) => (buddy.shellsShown ? win.show() : win.hide()));
};

// col: 0 = the column next to the chat, 1 = the one right of it; a column holds two at most
const createShell = (buddy, col = 0) => {
  if (buddy.shells.filter((s) => s.col === col).length >= 2) return;
  const win = new BrowserWindow({
    type: "panel",
    width: SHELL_MIN_W,
    height: CHAT_H,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { preload },
  });
  win.setAlwaysOnTop(true, "floating");
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadURL(appUrl("shell", { name: buddy.name, cwd: buddy.cwd.replace(app.getPath("home"), "~"), color: buddy.color }));
  buddy.shells.push({ win, proc: undefined, col });
  buddy.shellsShown = true;
  layoutChat();
  win.show();
};

const closeShell = (buddy, shell) => {
  if (!buddy.shells.includes(shell)) return;
  buddy.shells = buddy.shells.filter((s) => s !== shell);
  // an emptied left column: the right one slides over next to the chat
  if (!buddy.shells.some((s) => s.col === 0)) buddy.shells.forEach((s) => { s.col = 0; });
  const focused = !shell.win.isDestroyed() && shell.win.isFocused();
  try { shell.proc?.kill(); } catch {}
  if (!shell.win.isDestroyed()) shell.win.destroy();
  if (!chatOpen(buddy) || !buddies.has(buddy.id)) return;
  layoutChat();
  // hand the keyboard to a sibling
  if (focused) (buddy.shells.at(-1)?.win || buddy.chatWin).focus();
};

const toggleChat = (buddy) => {
  if (!chatOpen(buddy)) return openChat(buddy);
  hideChat(buddy);
};

// the terminals hide with their chat and come back with it
const hideChat = (buddy) => {
  if (chatOpen(buddy)) openId = undefined;
  [buddy.chatWin, ...buddy.shells.map(({ win }) => win)].filter((win) => !win.isDestroyed()).forEach((win) => win.hide());
};

const inside = (win, p) => {
  const b = win.getBounds();
  return p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
};

// leaving the open chat (a click elsewhere, another Space) closes it, unless it's pinned
const leaveChat = () => {
  const buddy = buddies.get(openId);
  // the click that opened it (tray menu, notification) may be reported just after
  if (!buddy || quitting || buddy.pinned || Date.now() - buddy.openedAt < 400) return;
  hideChat(buddy);
};

// a press anywhere outside the chat, its terminals and the buddy itself (its window is much bigger than the buddy)
const clickedAway = () => {
  const p = screen.getCursorScreenPoint();
  buddies.forEach((b) => !inside(b.charWin, p) && closeMenu(b));
  const buddy = buddies.get(openId);
  if (!buddy || underCursor(buddy, p) || buddy.hovered || (buddy.menuOpen && inside(buddy.charWin, p))) return;
  const shells = shellsOpen(buddy) ? buddy.shells.map(({ win }) => win) : [];
  if ([buddy.chatWin, ...shells].some((win) => inside(win, p))) return;
  leaveChat();
};

// strip the parent Claude session's markers when the app itself is launched from inside Claude Code
const INHERITED = ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "CLAUDE_CODE_SESSION_ID", "CLAUDE_CODE_CHILD_SESSION", "CLAUDE_CODE_SESSION_ATTENDED", "CLAUDE_CODE_CHILD_NOTES_DIR", "CLAUDE_CODE_MESSAGING_SOCKET", "CLAUDE_CODE_MESSAGING_TOKEN", "CLAUDE_CODE_EXECPATH", "CLAUDE_PID"];
const childEnv = (id) => {
  const env = { ...process.env, CODEBUDDY_ID: id, CODEBUDDY_PORT: String(hookPort), CODEBUDDY_STATUSLINE: userStatusLine() };
  INHERITED.forEach((k) => delete env[k]);
  return env;
};

const createBuddy = ({ name, cwd, color, size: rawSize, sound, resume, sessionId, restoring, admin = false, panel }) => {
  const id = Math.random().toString(36).slice(2, 10);
  const size = clampSize(rawSize);
  const { w, h } = charBox(size);
  const { left, right, floor } = ground(undefined, { w, h });

  let proc;
  try {
    proc = pty.spawn(process.env.SHELL, ["-l", "-i", "-c", `exec claude --settings '${settingsFile}'${claudeResumeFlag({ resume: resume || admin, sessionId, cwd })}`], {
      name: "xterm-256color",
      cols: 100,
      rows: 30,
      cwd,
      env: childEnv(id),
    });
  } catch (err) {
    dialog.showErrorBox("Could not start buddy", err.message);
    return;
  }

  // a panel too: clicking a regular window activates the app, and macOS then leaves the full-screen Space
  const charWin = new BrowserWindow({
    type: "panel",
    width: w,
    height: h,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { preload },
  });
  charWin.setAlwaysOnTop(true, "floating");
  charWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  charWin.setIgnoreMouseEvents(true, { forward: true });
  charWin.loadURL(appUrl("character", { id, name, color, size, ...(admin && { admin: 1 }) }));

  // panel = NSPanel: opens over a full-screen app in the current Space instead of jumping to the desktop
  const chatWin = new BrowserWindow({
    type: "panel",
    width: CHAT_W,
    height: CHAT_H,
    title: name,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { preload },
  });
  chatWin.setAlwaysOnTop(true, "floating");
  chatWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  chatWin.loadURL(appUrl("chat", { id, name, cwd: cwd.replace(app.getPath("home"), "~"), color }));
  // X only hides the window; the session keeps working in the background
  chatWin.on("close", (e) => {
    if (quitting) return;
    e.preventDefault();
    hideChat(buddy);
  });

  const buddy = {
    id, name, cwd, color, size, w, h, admin, born: Date.now(), proc, charWin, chatWin, sound: soundOf(sound),
    lastActive: Date.now(), asleep: false, nextHop: 0, branch: "", branchCheck: 0, lastDone: 0,
    state: "idle", dir: "right", moving: false, airborne: true,
    x: left + Math.random() * (right - left), y: floor - 200, vy: 0,
    target: 0, pauseUntil: Date.now() + 1500, nextGreet: 0,
    shells: [], shellsShown: false, pinned: false, shellBusy: false, shellCheck: 0, sessionId,
    // the chat's size and its share of the row next to the terminal; read back from buddies.json
    panel: { w: Number(panel?.w) || CHAT_W, h: Number(panel?.h) || CHAT_H, split: Number(panel?.split) || 0.5 },
    resizing: undefined,
    vx: 0, drag: undefined, mood: "normal", moodUntil: 0, nextEmote: Date.now() + 15000,
    pending: [], ready: false,
  };
  buddy.target = buddy.x;
  buddies.set(id, buddy);

  proc.onData((data) => {
    if (chatWin.isDestroyed()) return; // late output while the app is quitting
    if (!buddy.ready) return buddy.pending.push(data);
    chatWin.webContents.send("pty-data", data);
  });
  proc.onExit(() => removeBuddy(buddy));

  buddy.timer = setInterval(() => tick(buddy), 1000 / FPS);
  charWin.webContents.once("did-finish-load", () => sendPose(buddy));
  if (!restoring) openChat(buddy);
  saveBuddies();
  refreshTray();
};

// Claude keeps each conversation at ~/.claude/projects/<folder>/<session id>.jsonl
const sessionSaved = (sessionId) => {
  const projects = path.join(app.getPath("home"), ".claude", "projects");
  try {
    return fs.readdirSync(projects).some((folder) => fs.existsSync(path.join(projects, folder, `${sessionId}.jsonl`)));
  } catch {
    return false;
  }
};

// claude names a folder's project dir after its path with every non-alphanumeric turned into "-"
// shortcut: very long paths get a hashed dir name we don't match; those just start fresh instead of continuing
const folderHasConversation = (cwd) => {
  const dir = path.join(app.getPath("home"), ".claude", "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"));
  try {
    return fs.readdirSync(dir).some((f) => f.endsWith(".jsonl"));
  } catch {
    return false;
  }
};

// restored buddies resume their own session (if Claude saved it); "Continue last session" picks the folder's latest,
// but only when there is one: `claude --continue` in a folder without history exits right away
const claudeResumeFlag = ({ resume, sessionId, cwd }) => {
  if (SESSION_ID.test(sessionId || "") && sessionSaved(sessionId)) return ` --resume ${sessionId}`;
  return resume && folderHasConversation(cwd) ? " --continue" : "";
};

const removeBuddy = (buddy) => {
  if (!buddies.delete(buddy.id)) return;
  clearInterval(buddy.timer);
  // quitting keeps the saved list so every buddy comes back next launch; ending a session forgets it
  if (quitting) return;
  saveBuddies();
  buddy.charWin.destroy();
  buddy.chatWin.destroy();
  try { buddy.proc.kill(); } catch {}
  buddy.shells.forEach((s) => closeShell(buddy, s));
  hideChat(buddy);
  refreshTray();
  // the admin comes back if its session ends, unless it dies right at start (claude missing) and would loop
  if (buddy.admin && Date.now() - buddy.born > 5000) ensureAdmin();
};

const byEvent = (e) => [...buddies.values()].find((b) => b.charWin.webContents === e.sender || b.chatWin.webContents === e.sender);

// the terminal behind a terminal window, and the buddy it belongs to
const shellOf = (e) => {
  for (const buddy of buddies.values()) {
    const shell = buddy.shells.find(({ win }) => win.webContents === e.sender);
    if (shell) return { buddy, shell };
  }
};

ipcMain.on("chat-ready", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  buddy.ready = true;
  e.sender.send("status", buddy.state);
  if (chatOpen(buddy)) layoutChat(); // the first anchor may have been sent before the page listened
  buddy.pending.forEach((d) => e.sender.send("pty-data", d));
  buddy.pending = [];
});
ipcMain.on("pty-input", (e, data) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  buddy.proc.write(data);
  // Esc or Ctrl+C stops Claude without a "done" hook; if it keeps going after all, its next tool says "working" again.
  // shortcut: Claude Code 2.1.335+ has an Interrupt hook, but older versions warn at start about a hook they don't know
  if (data === "\x1b" || data === "\x03") setState(buddy, "idle");
});
ipcMain.on("pty-resize", (e, { cols, rows }) => byEvent(e)?.proc.resize(cols, rows));
// the buddy window takes the mouse only while the cursor is over the buddy, which is also when it stops walking
ipcMain.on("mouse-through", (e, through) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  buddy.hovered = !through;
});
// files dropped on the buddy are pasted into its Claude session, like a drop onto the chat
ipcMain.on("drop-files", (e, text) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  buddy.proc.write(`\x1b[200~${text} \x1b[201~`);
  say(buddy, "heart", "Got it!", 1500);
  if (!chatOpen(buddy)) openChat(buddy);
});
ipcMain.on("toggle-chat", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  toggleChat(buddy);
});
ipcMain.on("close-chat", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  hideChat(buddy);
});
// pinned: clicking elsewhere or moving to another screen no longer tucks the chat and its terminals away
ipcMain.on("pin-chat", (e, pinned) => {
  const buddy = byEvent(e);
  if (buddy) buddy.pinned = pinned;
});

// resizing from a panel edge: the top makes it taller; alone, a side makes
// the chat wider on both sides around its buddy (twice the cursor's move); with the terminals open, the sides where
// the chat and the terminals meet move the split between them
ipcMain.on("panel-resize-start", (e, data) => {
  const fromShell = shellOf(e)?.buddy;
  const buddy = fromShell || byEvent(e);
  if (!buddy) return;
  const edge = String(data || "");
  const split = shellsOpen(buddy);
  buddy.resizing = {
    from: screen.getCursorScreenPoint(),
    ...fitPanel(buddy.panel, chatRoom(buddy), shellCols(buddy)),
    top: edge.includes("top"),
    sx: split ? 0 : edge.includes("right") ? 1 : edge.includes("left") ? -1 : 0,
    divider: split && edge.includes(fromShell ? "left" : "right"),
  };
});
ipcMain.on("panel-resize", (e) => {
  const buddy = shellOf(e)?.buddy || byEvent(e);
  const start = buddy?.resizing;
  if (!start) return;
  const p = screen.getCursorScreenPoint();
  const dx = p.x - start.from.x;
  const room = chatRoom(buddy);
  buddy.panel = fitPanel({
    w: start.w + 2 * start.sx * dx,
    h: start.top ? start.h - (p.y - start.from.y) : start.h,
    split: start.divider ? start.split + dx / (room.right - room.left - WIN_GAP) : start.split,
  }, room, shellCols(buddy));
  layoutChat();
});
ipcMain.on("panel-resize-end", (e) => {
  const buddy = shellOf(e)?.buddy || byEvent(e);
  if (!buddy?.resizing) return;
  buddy.resizing = undefined;
  saveBuddies();
});

ipcMain.on("toggle-shell", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  toggleShell(buddy);
});
// the terminal window reports its size once xterm is up; the shell starts at that size
ipcMain.on("shell-open", (e, { cols, rows }) => {
  const found = shellOf(e);
  if (!found) return;
  const { buddy, shell } = found;
  if (chatOpen(buddy)) layoutChat(); // its first edges and + may have been sent before the page listened
  if (shell.proc) return;
  try {
    shell.proc = pty.spawn(process.env.SHELL, ["-l"], { name: "xterm-256color", cols, rows, cwd: buddy.cwd, env: childEnv(buddy.id) });
  } catch (err) {
    dialog.showErrorBox("Could not open terminal", err.message);
    closeShell(buddy, shell);
    return;
  }
  shell.proc.onData((data) => {
    if (!shell.win.isDestroyed()) shell.win.webContents.send("shell-data", data);
  });
  shell.proc.onExit(() => {
    if (quitting) return;
    closeShell(buddy, shell);
  });
});
ipcMain.on("shell-input", (e, data) => shellOf(e)?.shell.proc?.write(data));
ipcMain.on("shell-resize", (e, { cols, rows }) => shellOf(e)?.shell.proc?.resize(cols, rows));
// × ends this terminal while others are open; the last one only hides, like the tab does
// (its shell, scrollback and anything running keep going; exit ends it)
ipcMain.on("shell-hide", (e) => {
  const found = shellOf(e);
  if (!found) return;
  const { buddy, shell } = found;
  if (buddy.shells.length > 1) return closeShell(buddy, shell);
  if (buddy.shellsShown) toggleShell(buddy);
});
// split right opens the second column; split down adds a terminal under this one in its column
ipcMain.on("shell-new", (e, dir) => {
  const found = shellOf(e);
  if (!found) return;
  const { buddy, shell } = found;
  if (dir === "right" && shellCols(buddy) === 1) createShell(buddy, 1);
  if (dir === "down") createShell(buddy, shell.col);
});
ipcMain.on("drag-start", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  const p = screen.getCursorScreenPoint();
  buddy.drag = { offX: p.x - buddy.x, offY: p.y - buddy.y, startX: p.x, startY: p.y, moved: false };
  sendPose(buddy);
});
// a release without movement is a click: hop and toggle the chat; otherwise it's a throw
ipcMain.on("drag-end", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  endDrag(buddy);
});

const endDrag = (buddy) => {
  if (!buddy.drag) return;
  const { moved, trail = [] } = buddy.drag;
  buddy.drag = undefined;
  buddy.target = buddy.x;
  sendPose(buddy);
  if (moved) {
    // px per frame over the last few frames; a slow release just drops, only a real flick throws
    const n = Math.max(1, trail.length - 1);
    const vx = trail.length > 1 ? (trail.at(-1).x - trail[0].x) / n : 0;
    const vy = trail.length > 1 ? (trail.at(-1).y - trail[0].y) / n : 0;
    const speed = Math.hypot(vx, vy);
    const k = speed < THROW_MIN ? 0 : Math.min(1, THROW_MAX / speed);
    buddy.vx = vx * k;
    buddy.vy = vy * k;
    if (speed * k > 15) say(buddy, "note", "Wheee!", 1500);
    return;
  }
  // a click: no hop, just a quick glance left and right
  buddy.vx = 0;
  buddy.mood = "looking";
  buddy.moodUntil = Date.now() + 700;
  sendPose(buddy);
  toggleChat(buddy);
};
ipcMain.on("menu", (e, open) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  buddy.menuOpen = open;
  // the menu pops up over the open chat, not under it
  if (open) buddy.charWin.moveTop();
});
ipcMain.on("open-settings", (e) => {
  const buddy = byEvent(e);
  if (!buddy) return;
  openSettings(buddy);
});
ipcMain.on("close-settings", () => settingsWin?.close());
// trying a sound in Settings; only names from the list reach afplay
ipcMain.on("preview-sound", (e, name) => {
  if (SOUNDS.includes(name)) spawn("afplay", [`/System/Library/Sounds/${name}.aiff`]).on("error", () => {});
});
ipcMain.on("update-buddy", (e, data) => {
  settingsWin?.close();
  const buddy = buddies.get(data?.id);
  if (!buddy) return;
  // the admin keeps its name and rainbow; only its size changes
  const name = buddy.admin ? buddy.name : String(data.name || "").trim().slice(0, 20);
  const color = buddy.admin ? buddy.color : data.color;
  if (!name || !/^(#[0-9a-f]{6}|rainbow)$/i.test(color)) return;
  buddy.name = name;
  buddy.color = color;
  buddy.sound = soundOf(data.sound);
  resizeBuddy(buddy, clampSize(data.size));
  buddy.chatWin.setTitle(name);
  if (chatOpen(buddy)) layoutChat();
  const look = { name, color: buddy.color, size: buddy.size };
  [buddy.charWin, buddy.chatWin, ...buddy.shells.map(({ win }) => win)].filter((w) => !w.isDestroyed()).forEach((w) => w.webContents.send("buddy", look));
  saveBuddies();
  refreshTray();
});

// grow or shrink around the buddy's feet, so it stays where it stands
const resizeBuddy = (buddy, size) => {
  const { w, h } = charBox(size);
  buddy.x += (buddy.w - w) / 2;
  buddy.y += buddy.h - h;
  Object.assign(buddy, { size, w, h });
  buddy.shownX = Math.round(buddy.x);
  buddy.shownY = Math.round(buddy.y);
  buddy.charWin.setBounds({ x: buddy.shownX, y: buddy.shownY, width: w, height: h });
};
ipcMain.on("end-session", (e) => {
  const buddy = byEvent(e);
  if (!buddy || buddy.admin) return;
  removeBuddy(buddy);
});

// starts at the folder already picked, else next to the newest buddy's project, else at home; without a start macOS
// opens wherever its last dialog was, usually Downloads
ipcMain.handle("pick-folder", async (e, picked) => {
  const newest = [...buddies.values()].filter((b) => !b.admin).at(-1);
  const defaultPath = picked || (newest ? path.dirname(newest.cwd) : app.getPath("home"));
  const res = await dialog.showOpenDialog(newWin, { defaultPath, properties: ["openDirectory", "createDirectory"] });
  return res.canceled ? "" : res.filePaths[0];
});
ipcMain.on("close-new", () => newWin?.close());
ipcMain.on("create-buddy", (e, data) => {
  newWin?.close();
  createBuddy(data);
});

const openNewWindow = () => {
  if (newWin) return newWin.focus();
  newWin = new BrowserWindow({
    type: "panel",
    width: 440,
    height: 420,
    title: "New Buddy",
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    alwaysOnTop: true,
    webPreferences: { preload },
  });
  newWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  newWin.loadURL(appUrl("new"));
  newWin.on("closed", () => (newWin = undefined));
};

// one settings window at a time, for the buddy that was right-clicked
const openSettings = (buddy) => {
  settingsWin?.close();
  const win = new BrowserWindow({
    type: "panel",
    width: 380,
    height: 580,
    title: `${buddy.name} Settings`,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    alwaysOnTop: true,
    webPreferences: { preload },
  });
  settingsWin = win;
  // a level above the chat and its terminals (all "floating"), or an open chat would cover it
  win.setAlwaysOnTop(true, "modal-panel");
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadURL(appUrl("settings", {
    id: buddy.id, name: buddy.name, color: buddy.color, size: buddy.size, min: SIZE_MIN, max: SIZE_MAX,
    sound: buddy.sound, born: buddy.born, lastDone: buddy.lastDone, context: buddy.context === undefined ? "" : Math.round(buddy.context),
    ...(buddy.admin && { admin: 1, version: app.getVersion() }),
  }));
  win.on("closed", () => {
    if (settingsWin === win) settingsWin = undefined;
  });
};

// menu bar icon drawn from the same pixel grid as the buddy (black = template mask)
const TRAY_GRID = ["..##########..", "..#.######.#..", "###.######.###", "##############", "..##########..", "...#.#..#.#...", "...#.#..#.#..."];
const trayIcon = () => {
  const w = 16, h = 16, top = 4;
  const buf = Buffer.alloc(w * h * 4);
  TRAY_GRID.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== "#") return;
    buf[((y + top) * w + x + 1) * 4 + 3] = 255;
  }));
  const img = nativeImage.createFromBitmap(buf, { width: w, height: h });
  img.setTemplateImage(true);
  return img;
};

const STATE_LABEL = { idle: "idle", working: "working", waiting: "waiting" };

// new releases come from GitHub Releases (latest-mac.yml); a downloaded one installs on restart or quit
const { autoUpdater } = updater;
let updateReady;
const watchUpdates = () => {
  if (!app.isPackaged) return;
  autoUpdater.on("update-downloaded", ({ version }) => {
    updateReady = version;
    refreshTray();
  });
  autoUpdater.on("error", (err) => console.error("update check failed:", err.message));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 4 * 60 * 60 * 1000);
};

// both menu options share one file, so each save writes them all
const savePrefs = () => fs.writeFileSync(prefsFile, JSON.stringify({ still, stickyBubbles }));

const refreshTray = () => {
  const list = [...buddies.values()].map((b) => ({
    label: `${b.name} · ${STATE_LABEL[b.state]}`,
    click: () => openChat(b),
  }));
  tray.setTitle(` ${buddies.size}`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...(updateReady ? [{ label: `Restart to update (${updateReady})`, click: () => autoUpdater.quitAndInstall() }, { type: "separator" }] : []),
      { label: "New buddy…", accelerator: "CommandOrControl+N", click: openNewWindow },
      ...(list.length ? [{ type: "separator" }, ...list] : []),
      { type: "separator" },
      {
        label: "Stop buddy movement",
        type: "checkbox",
        checked: still,
        click: (item) => {
          still = item.checked;
          savePrefs();
        },
      },
      {
        label: "Keep bubbles until opened",
        type: "checkbox",
        checked: stickyBubbles,
        click: (item) => {
          stickyBubbles = item.checked;
          savePrefs();
          // bubbles already on screen would otherwise stay stuck after turning this off
          if (!stickyBubbles) buddies.forEach(clearBubble);
        },
      },
      { label: "Quit", click: () => app.quit() },
    ])
  );
};

app.on("before-quit", () => {
  quitting = true;
  buddies.forEach((b) => {
    // the 30fps movement timer would otherwise touch windows Electron is destroying ("Object has been destroyed")
    clearInterval(b.timer);
    b.proc.kill();
    b.shells.forEach(({ proc }) => proc?.kill());
  });
});
app.on("window-all-closed", () => {}); // stay alive in the menu bar

// links clicked in a terminal go to the user's own browser, not a bare Electron window
app.on("web-contents-created", (_, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
});

registerAppScheme();

// `npm start` keeps its own buddies and settings, apart from the installed app
if (!app.isPackaged) app.setPath("userData", `${app.getPath("userData")} Dev`);

app.whenReady().then(async () => {
  serveApp(path.join(dir, "out"));
  app.dock.hide();
  hookPort = await startHookServer();
  watchSpaces();
  writeSettings();
  tray = new Tray(trayIcon());
  savedFile = path.join(app.getPath("userData"), "buddies.json");
  prefsFile = path.join(app.getPath("userData"), "prefs.json");
  try {
    const saved = JSON.parse(fs.readFileSync(prefsFile, "utf8"));
    still = saved.still === true;
    stickyBubbles = saved.stickyBubbles === true;
  } catch {}
  refreshTray();
  restoreBuddies();
  ensureAdmin();
  watchUpdates();
});
