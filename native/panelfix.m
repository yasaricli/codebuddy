// macOS 27 activates the app when an Electron panel is clicked, which throws the user out of a full-screen Space.
// Loaded into the main process, this marks every panel as non-activating again.
// shortcut: private AppKit call, drop this file once Electron ships https://github.com/electron/electron/pull/54807
#import <AppKit/AppKit.h>
#import <objc/runtime.h>

@interface NSWindow (Private)
- (void)_setPreventsActivation:(BOOL)prevents;
@end

// Node looks this symbol up on load; there is nothing to export
__attribute__((visibility("default"))) void *napi_register_module_v1(void *env, void *exports) {
  // Electron's panel class overrides this setter, and setVisibleOnAllWorkspaces calls it on every panel we open
  SEL setter = @selector(setCollectionBehavior:);
  Method method = class_getInstanceMethod(NSClassFromString(@"ElectronNSPanel"), setter);
  if (!method || ![NSWindow instancesRespondToSelector:@selector(_setPreventsActivation:)]) {
    NSLog(@"panelfix: unsupported Electron or macOS, clicking a buddy may leave full screen");
    return exports;
  }
  void (*original)(id, SEL, NSWindowCollectionBehavior) = (void *)method_getImplementation(method);
  method_setImplementation(method, imp_implementationWithBlock(^(NSWindow *window, NSWindowCollectionBehavior behavior) {
    original(window, setter, behavior);
    [window _setPreventsActivation:YES];
    // NSPanel hides itself whenever the app deactivates (e.g. a swipe to a full-screen app) and gets stuck half-shown
    window.hidesOnDeactivate = NO;
  }));
  return exports;
}
