// Tells the app what Electron can't see, one word per line:
//   space                  the active Space changed (a swipe to another full-screen app or desktop)
//   fullscreen / desktop   what kind of Space it is; Electron's workArea does not change in full-screen Spaces, so the
//                          buddies' floor is decided here
//   wake                   the computer or its screen woke up
//   mousedown / mouseup    the left button, anywhere on screen
import AppKit

func report(_ line: String) {
  print(line)
  fflush(stdout)
}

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
  report(state)
}

// windows settle a moment after the Space animation, sometimes a long one
func checkSoon() {
  for delay in [0.4, 1.5] { DispatchQueue.main.asyncAfter(deadline: .now() + delay) { check() } }
}

func on(_ name: NSNotification.Name, _ word: String?) {
  NSWorkspace.shared.notificationCenter.addObserver(forName: name, object: nil, queue: .main) { _ in
    if let word = word { report(word) }
    checkSoon()
  }
}
on(NSWorkspace.activeSpaceDidChangeNotification, "space")
on(NSWorkspace.didActivateApplicationNotification, nil)
on(NSWorkspace.didWakeNotification, "wake")
on(NSWorkspace.screensDidWakeNotification, "wake")
on(NSWorkspace.sessionDidBecomeActiveNotification, "wake")

// A global event monitor gets nothing on macOS 27 without a permission prompt, so poll the system's click counters
// (no permission needed). Counters, not the button's state: a quick tap can start and end between two polls
func clicks(_ type: CGEventType) -> UInt32 { CGEventSource.counterForEventType(.combinedSessionState, eventType: type) }
var downs = clicks(.leftMouseDown)
var ups = clicks(.leftMouseUp)
Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
  let (d, u) = (clicks(.leftMouseDown), clicks(.leftMouseUp))
  if d != downs { report("mousedown") }
  if u != ups { report("mouseup") }
  (downs, ups) = (d, u)
}

// macOS sends Space, app and wake notifications only to real apps, so run as one, without a Dock icon or windows.
// The activity keeps App Nap from slowing the click polling down after hours in the background
let awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "watching clicks and Spaces")
NSApplication.shared.setActivationPolicy(.prohibited)
check()
NSApplication.shared.run()
