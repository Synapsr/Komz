#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/// Opens a URL from inside an app extension by walking the `UIResponder` chain
/// and invoking `openURL:options:completionHandler:` via native Objective-C
/// message dispatch (`objc_msgSend`) rather than casting an `IMP`.
///
/// Using `objc_msgSend` instead of `method(for:)` + `unsafeBitCast` is required
/// on ARM64e devices with Pointer Authentication (PAC), where calling a
/// bit-cast `IMP` as a C function pointer crashes with `EXC_BAD_ACCESS`.
NS_SWIFT_UI_ACTOR
@interface KomzKeyboardURLOpener : NSObject

/// Walks `responder` and its `nextResponder` chain until it finds a responder
/// implementing `openURL:options:completionHandler:` and invokes it.
///
/// @param url        The URL to open (e.g. `komz://keyboard/dictate`).
/// @param responder  The starting `UIResponder` (typically the keyboard's `UIInputViewController`).
/// @param completion Optional Objective-C completion block forwarded directly to
///                   `openURL:options:completionHandler:`.
/// @return `YES` if a responder in the chain accepted the message, `NO` otherwise.
+ (BOOL)openURL:(NSURL *)url
  fromResponder:(UIResponder *)responder
     completion:(void (^ _Nullable)(BOOL success))completion
    NS_SWIFT_NAME(openURL(_:from:completion:));

@end

NS_ASSUME_NONNULL_END
