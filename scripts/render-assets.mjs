// Renders the app icon and README images from the app's own components (app/assets).
// Usage: npm run assets   (writes build/icon.png and assets/*.png)
import { app, BrowserWindow } from "electron";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { registerAppScheme, serveApp, appUrl } from "../lib/protocol.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
app.commandLine.appendSwitch("force-device-scale-factor", "2");
registerAppScheme();

const JOBS = [
  // holiday icon for the season; switch back to view "icon" in January
  { view: "iconXmas", width: 512, height: 512, out: "build/icon.png" },
  { view: "banner", width: 1280, height: 640, out: "assets/banner.png" },
  { view: "moods", width: 1280, height: 300, out: "assets/moods.png" },
];

const render = async ({ view, width, height, out }) => {
  const win = new BrowserWindow({ width, height, show: false, frame: false, transparent: true, useContentSize: true });
  await win.loadURL(appUrl("assets", { view }));
  for (let i = 0; i < 50; i++) {
    if (await win.webContents.executeJavaScript("window.assetsReady === true")) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const image = await win.webContents.capturePage({ x: 0, y: 0, width, height });
  fs.writeFileSync(path.join(root, out), image.toPNG());
  console.log(`${out}  ${image.getSize().width}x${image.getSize().height}`);
  win.destroy();
};

app.on("window-all-closed", () => {}); // keep going between renders

app.whenReady().then(async () => {
  serveApp(path.join(root, "out"));
  for (const job of JOBS) await render(job);
  app.quit();
});
