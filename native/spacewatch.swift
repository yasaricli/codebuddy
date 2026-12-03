// Prints "fullscreen" or "desktop" whenever the active Space (or front app) changes, "mouseup" on every
// left mouse release anywhere on screen, and "drag"/"dragend" around a drag started in another app.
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
// a buddy dropped outside our windows (e.g. over the menu bar) never sees its mouse-up; report every release
// so the app can end a drag that would otherwise stick to the cursor (mouse monitors need no permission)
NSEvent.addGlobalMonitorForEvents(matching: .leftMouseUp) { _ in
  print("mouseup")
  fflush(stdout)
}

// a drag that starts in another app (files from Finder) reports "drag" once and "dragend" when the button lifts,
// so the app can let a buddy catch the drop; the drag session can swallow the mouse-up, so poll the button instead
var dragging = false
NSEvent.addGlobalMonitorForEvents(matching: .leftMouseDragged) { _ in
  if dragging { return }
  dragging = true
  print("drag")
  fflush(stdout)
  Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { timer in
    if NSEvent.pressedMouseButtons & 1 != 0 { return }
    timer.invalidate()
    dragging = false
    print("dragend")
    fflush(stdout)
  }
}

check()
RunLoop.main.run()
