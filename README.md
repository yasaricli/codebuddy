<p align="center">
  <img src="assets/banner.png" alt="CodeBuddy — pixel buddies for your Claude Code sessions" width="100%">
</p>

<p align="center">
  <b>Your Claude Code sessions, alive on your desktop.</b><br>
  Every session gets its own little pixel buddy that walks, hops and types along the bottom of your screen.<br>
  Click one to chat, close it and it keeps working, and it taps you on the shoulder when it's done.
</p>

<p align="center">
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Apple%20Silicon-1c1c22?style=flat-square&logo=apple&logoColor=white">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-45-1c1c22?style=flat-square&logo=electron&logoColor=9FEAF9">
  <img alt="Claude Code" src="https://img.shields.io/badge/Claude%20Code-required-D97757?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-4CBF7A?style=flat-square">
</p>

---

## Why

Running three or four Claude Code sessions at once means a pile of terminal tabs and constantly checking
which one is done. CodeBuddy turns each session into a character on your desktop, so you can see at a glance who's
busy, who's waiting for you and who's finished, without leaving what you're doing.

## Meet the buddies

<p align="center">
  <img src="assets/moods.png" alt="Buddy moods: idle, walking, working, waiting, grabbed, dizzy" width="100%">
</p>

| Mood | When |
|---|---|
| **Idle** | Nothing to do. Wanders around, hops, hums a tune or shows some love now and then. |
| **Walking** | Strolling to a random spot along the floor. |
| **Working** | Claude is busy. The buddy stops and hammers away at its laptop. |
| **Waiting** | Claude needs your permission or input. Yellow `?` bubble and a blinking yellow dot. |
| **Grabbed** | You picked it up. Eyes wide open, legs kicking. |
| **Dizzy** | You threw it from too high. `Ouch!` |

## Features

- **One buddy per session.** Each buddy runs a real `claude` in the folder you pick. Open as many as you like, each in its own color.
- **Chat right above the buddy.** Click a buddy and a pixel-framed chat panel pops up over its head, a full Claude Code terminal inside. Drag its top or side edges to make it taller or wider; each buddy remembers its size.
- **A terminal next to the chat.** The terminal tab on the panel's corner opens the buddy's own shell in its folder. Chat and terminal split the screen (half and half, or drag the edge between them to move the split), Claude on the left and the terminal on the right, and the terminal hides and comes back with the chat.
- **Minimize it, it keeps working.** The minimize button only hides the panel, and clicking another app tucks it away on its own; the session carries on in the background.
- **Types while Claude works.** Claude Code hooks tell each buddy when it's working, waiting or done.
- **Context as an HP bar.** A pixel bar over each buddy drains in its color as the conversation fills Claude's context window, turning yellow and then red when it runs low. Your own status line keeps working in the buddy's terminal.
- **Tells you when it's done.** A pixel speech bubble (`All done!`, `Waiting for you`) plus a macOS notification if you're looking elsewhere. Click the notification to jump into that buddy's chat. Turn on **Keep bubbles until opened** in the menu and the bubble stays until you open that buddy's chat, so you can tell who finished even with a crowd of buddies.
- **Drag and throw.** Grab a buddy, toss it across the screen, watch it bounce off the edges and land. Picking one up tucks the open chat away, and a buddy stops walking while your cursor is on it.
- **Everywhere you are.** Visible on every Space and over full-screen apps; the floor drops to the screen edge when the Dock is hidden.
- **Comes back after a restart.** Quit CodeBuddy and open it again: every buddy returns and picks up its own conversation. Ending a buddy's session is what removes it.
- **Continue last session.** Tick one box and the buddy picks up the folder's latest conversation with `claude --continue`.
- **Drop files in.** Drag files or screenshots onto a buddy or its chat panel. Images come in as `[Image #N]`, just like in a regular terminal.
- **Updates itself.** New releases download in the background; pick **Restart to update** in the menu bar (or just quit) to install.
- **Buddies say hi.** Two idle buddies that walk into each other stop, turn to face each other and say hello.
- **Sleeps when you're away.** A buddy left alone for five minutes lies down and dozes (`z`), and wakes the moment Claude starts working, you hover it or open its chat.
- **Gets tired near a full context.** At 85% context the buddy's eyes droop and it suggests `/compact?`.
- **Calls you when it's waiting.** A buddy waiting for an answer keeps hopping, and walks in from the screen edge where it's easy to miss.
- **Shows its git branch.** The name tag carries the branch checked out in the buddy's folder.
- **Its own sound.** Pick a macOS sound (or none) for each buddy in Settings, which also shows how long the session has been up, when it last finished and how full its context is.

## Install

### Download

Grab the latest `CodeBuddy-<version>-arm64.dmg` from [Releases](https://github.com/yasaricli/codebuddy/releases/latest), open it and drag **CodeBuddy** into Applications.

> Since 0.0.11 the app is signed with a Developer ID and notarized by Apple, so it opens without a security prompt.

### Build from source

You need macOS, Node.js 20+, the Xcode command line tools (for the small Swift helper) and
[Claude Code](https://docs.claude.com/en/docs/claude-code) on your `PATH`.

```bash
git clone <this repo> codebuddy
cd codebuddy
npm install        # also builds the Swift helper
npm start          # run in development
npm run dist       # build dist/CodeBuddy-<version>-arm64.dmg
```

## Usage

CodeBuddy lives in your menu bar. The number next to the icon is how many buddies are running, and its menu lists
every buddy with what it's doing (idle, working, waiting); pick one to open its chat. **Stop buddy movement** keeps every
buddy where it stands (you can still drag them around), and the choice is remembered across restarts.

### Create a buddy

Click the menu bar icon and choose **New buddy…** (or <kbd>Cmd</kbd> <kbd>N</kbd>), then:

1. **Name** it, e.g. `API`.
2. **Choose** the working folder. The name fills in from the folder if you leave it empty.
3. Pick a **color**, one of the presets or any color from the rainbow swatch.
4. Optionally tick **Continue last session**.
5. **Create.** The buddy drops onto your desktop and its chat opens right away.

### Talk to it

| Do this | To |
|---|---|
| **Click** a buddy | Open its chat. Click again to hide it. Opening one chat hides the others. |
| <kbd>Enter</kbd> | Send the prompt. |
| <kbd>Shift</kbd> <kbd>Enter</kbd> | Start a new line. |
| **Drop files** on the chat | Paste their paths. Images become attachments. |
| **Terminal tab** on the panel's edge | Open the buddy's terminal next to the chat. |
| **Minimize** in the panel | Hide the chat and its terminal. Everything keeps running. |
| **Close** on the terminal | Hide the terminal. The shell keeps running and comes back as it was; type `exit` to end it. |
| **Right-click** a buddy | **Settings** (name, color, size) or **Bye buddy** to end its session (asks twice). |
| **Drag** a buddy | Move it. Let go while moving to throw it. |

### Examples

**Three projects at once.** Create `API`, `WEB` and `MOBILE` buddies, give each a task, minimize the panels and go
back to your editor. Watch the buddies type; when one stops and says `All done!`, click it to review. When a buddy's
HP bar turns red, its conversation is nearly out of context.

**Pick up where you left off.** Create a buddy in yesterday's folder with **Continue last session** ticked and
you're straight back in that conversation.

**Chat and run side by side.** Ask the `WEB` buddy to add a feature, open its terminal tab and keep
`npm run dev` running next to the chat while Claude edits the code.

**Show, don't tell.** Take a screenshot (<kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>4</kbd>), drag the thumbnail onto the chat
panel and ask *"why does this layout break on mobile?"*

## How it works

```mermaid
flowchart LR
  subgraph Electron main process
    S[hook server<br>127.0.0.1:random] --> B[buddy state<br>idle · working · waiting]
    B --> W[buddy window<br>pixel sprite]
    P[node-pty] <--> C[chat panel<br>xterm.js]
    SH[node-pty] <--> T[terminal window<br>xterm.js]
  end
  P -- spawns --> CC[claude --settings hooks.json]
  SH -- spawns --> LS[your login shell]
  CC -- "UserPromptSubmit / PostToolUse / Notification / Stop<br>curl POST /id/event" --> S
  CC -- "status line JSON<br>context used" --> SL[statusline.sh] --> S
  SW[spacewatch<br>Swift helper] -- "fullscreen | desktop" --> B
```

- Each buddy runs `claude` inside a real pseudo-terminal (`node-pty`), rendered by `xterm.js` in its chat panel.
- CodeBuddy passes a small settings file with **Claude Code hooks**. Each hook `curl`s a local server with the
  buddy's id and the event, which drives the buddy's mood, bubbles and notifications. Your own settings and hooks still apply.
- Claude Code only reports context usage to the status line, so each buddy's status line runs through a small
  wrapper (`statusline.sh`) that posts it to the local server for the HP bar, then runs your own status line unchanged.
- The terminal tab starts your login shell in the buddy's folder, in its own pty and window.
- A tiny Swift helper (`native/spacewatch`) watches Space switches. Electron can't tell when a full-screen app hides
  the Dock, so the helper reports it and the buddies' floor moves down.
- The sprite, the app icon and the README images are all drawn by the same components, from the 14x7 pixel grid in `src/utils/sprite.js`.

## Project structure

The UI is a Next.js app (React, SCSS modules, zustand) exported to static HTML/CSS/JS and loaded by Electron
over an `app://` protocol. Everything runs locally; there is no server.

```
main.js                   Electron main: buddies, physics, hooks and status line server, menu bar, windows
preload.cjs               IPC bridge for the pages
lib/protocol.js           serves the exported UI (out/) over app://
app/                      Next.js routes, one per window
  character/              the buddy: sprite, HP bar, name tag, speech bubble, right-click menu
  chat/                   the chat panel: header, Claude's terminal, the terminal tab
  shell/                  the buddy's terminal window
  new/                    the "New buddy" form
  assets/                 app icon and README images, captured by scripts/render-assets.mjs
src/
  components/             shared pixel UI: PixelFrame, Sprite, Bubble, NameTag, HpBar, StatusDot, PixelIcon, IconButton, Terminal
  hooks/                  IPC-to-store sync, animation frames, window query params
  store/                  zustand stores, one per window
  utils/                  sprite drawing, palette, IPC bridge, small helpers
  styles/                 design tokens and pixel mixins (stepped corners, hard shadows)
native/spacewatch.swift   full-screen Space detector
build/icon.png            app icon (generated)
assets/                   README images (generated)
```

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Build the UI and run CodeBuddy. |
| `npm run build:ui` | Export the UI to `out/`. |
| `npm run dist` | Build the macOS app, `.dmg` and `.zip` into `dist/` (ad-hoc signed). |
| `npm run dist:signed` | Same, signed with the Frontekip Developer ID certificate (must be in your keychain). |
| `npm run assets` | Re-render `build/icon.png` and the README images from the app's own components. |
| `npm run build:native` | Rebuild the Swift Space helper. |

## Known limitations

- **macOS only.**
- **Full-screen detection is a heuristic.** A window manually stretched down over the Dock counts as full-screen.
- **Only your user-level status line is chained.** A status line set in a project's `.claude/settings.json` is replaced by your user-level one in that buddy's terminal.

## License

[MIT](LICENSE)
