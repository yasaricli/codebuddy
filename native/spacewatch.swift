// Prints "fullscreen" or "desktop" whenever the active Space (or front app) changes, "mouseup" on every
// left mouse release anywhere on screen.
// Electron's workArea does not change in full-screen Spaces, so the buddies' floor is decided here.
import AppKit

var last = ""

func check() {
  guard let screen = NSScreen.screens.first else { return }
  let size = screen.frame.size
  let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
  // a normal-layer, screen-wide window reaching the very bottom edge (where the Dock would be) = full-screen app;
  // on notched displays full-screen windows start below the notch, so the top edge is not checked
  let full = windows.contains { w in
    guard (w[kCGWindowLayer as String] as? Int) == 0,
          let b = w[kCGWindowBounds as String] as? [String: CGFloat],
          let x = b["X"], let y = b["Y"], let width = b["Width"], let height = b["Height"] else { return false }
    return x == 0 && width == size.width && y + height == size.height && height > size.height / 2
  }
  let state = full ? "fullscreen" : "desktop"
  if state == last { return }
  last = state
  print(state)
  fflush(stdout)
}

let center = NSWorkspace.shared.notificationCenter
for name in [NSWorkspace.activeSpaceDidChangeNotification, NSWorkspace.didActivateApplicationNotification] {
  center.addObserver(forName: name, object: nil, queue: .main) { _ in
    // windows settle a moment after the Space animation
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { check() }
  }
}
// report every left-button release anywhere: a buddy dropped outside our windows (e.g. over the menu bar) never
// sees its mouse-up, and a click outside the chat closes it. A global event monitor gets nothing on macOS 27
// without a permission prompt, so poll the button state instead (cheap, no permission needed)
var pressed = false
Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
  let down = NSEvent.pressedMouseButtons & 1 != 0
  if pressed && !down {
    print("mouseup")
    fflush(stdout)
  }
  pressed = down
}

check()
RunLoop.main.run()
