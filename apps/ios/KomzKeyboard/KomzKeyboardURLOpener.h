#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/// Opens a URL from inside an app extension by walking the `UIResponder` chain
/// and invoking `openURL:options:completionHandler:` via native Objective-C
/// message dispatch (`objc_msgSend`) rather than casting an `IMP`.
///
/// Key safety invariants:
/// 1. Strict class separation (`UIApplication` vs `UIScene`): in an extension's
///    responder chain, `UIWindowScene` (`UIScene`) precedes `UIApplication` and
///    responds to the same selector `openURL:options:completionHandler:`, but
///    expects a `UISceneOpenExternalURLOptions *` (nullable) instead of an
///    `NSDictionary *`. Passing `@{}` to `UIWindowScene` throws
///    `NSInvalidArgumentException` (`-[__NSDictionary0 universalLinksOnly]`).
/// 2. No UI-actor annotation and no Swift closure parameters: LaunchServices /
///    FrontBoard may invoke the completion block on a background XPC queue.
///    All fallback hops stay in pure Objective-C and dispatch back to the main
///    queue with `dispatch_async(dispatch_get_main_queue(), ...)` so Swift 6
///    `@MainActor` executor assertions can never abort the keyboard extension.
/// 3. 100% compatible with `APPLICATION_EXTENSION_API_ONLY = YES` (uses
///    `NSClassFromString`, never references shared application APIs directly)
///    and ARM64e Pointer Authentication (PAC).
@interface KomzKeyboardURLOpener : NSObject

/// Attempts to open `url` from `responder` using a 3-pass strategy:
///   1. First `UIApplication` in the responder chain (`options:@{}`).
///   2. First `UIScene` in the responder chain (`options:nil`, never `@{}`).
///   3. Fallback to `[extensionContext openURL:url completionHandler:nil]` on the main thread.
///
/// @param url              The URL to open (e.g. `komz://keyboard/dictate`).
/// @param responder        The starting `UIResponder` (typically the keyboard's `UIInputViewController`).
/// @param extensionContext Optional `NSExtensionContext` used as the final fallback.
/// @return `YES` if an open attempt was dispatched, `NO` otherwise.
+ (BOOL)openURL:(NSURL *)url
  fromResponder:(UIResponder *)responder
extensionContext:(NSExtensionContext * _Nullable)extensionContext
    NS_SWIFT_NAME(openURL(_:from:extensionContext:));

/// Testable entry point allowing unit tests to inject mock `UIApplication` and
/// `UIScene` responder classes as well as a mock extension context object.
+ (BOOL)openURL:(NSURL *)url
  fromResponder:(UIResponder *)responder
extensionContext:(NSObject * _Nullable)extensionContext
applicationClass:(Class _Nullable)applicationClass
     sceneClass:(Class _Nullable)sceneClass
    NS_SWIFT_NAME(openURL(_:from:extensionContext:applicationClass:sceneClass:));

@end

NS_ASSUME_NONNULL_END
