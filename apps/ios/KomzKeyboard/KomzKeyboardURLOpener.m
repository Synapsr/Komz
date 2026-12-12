#import "KomzKeyboardURLOpener.h"

/// Private protocol mirroring UIApplication's `openURL:options:completionHandler:`
/// signature (`NSDictionary *` options) so Clang emits a standard `objc_msgSend`
/// call while staying 100% compatible with `APPLICATION_EXTENSION_API_ONLY = YES`
/// and ARM64e Pointer Authentication (PAC).
@protocol KomzURLOpeningApplication <NSObject>
- (void)openURL:(NSURL *)url
        options:(NSDictionary<NSString *, id> *)options
completionHandler:(void (^ _Nullable)(BOOL success))completion;
@end

/// Private protocol mirroring UIScene's `openURL:options:completionHandler:`
/// signature (`UISceneOpenExternalURLOptions * _Nullable` options). Typing
/// `options` as `id _Nullable` and always passing `nil` avoids referencing
/// scene option classes directly and guarantees an `NSDictionary` is never
/// passed to `UIWindowScene`.
@protocol KomzURLOpeningScene <NSObject>
- (void)openURL:(NSURL *)url
        options:(id _Nullable)options
completionHandler:(void (^ _Nullable)(BOOL success))completion;
@end

/// Private protocol mirroring `NSExtensionContext`'s `openURL:completionHandler:`
/// so both real `NSExtensionContext` instances and unit-test mocks work uniformly.
@protocol KomzExtensionContextURLOpening <NSObject>
- (void)openURL:(NSURL *)url
completionHandler:(void (^ _Nullable)(BOOL success))completionHandler;
@end

static const NSUInteger kKomzMaxResponderChainDepth = 64;

@implementation KomzKeyboardURLOpener

+ (UIResponder * _Nullable)findResponderOfClass:(Class _Nullable)targetClass
                                  fromResponder:(UIResponder * _Nullable)responder
                                       selector:(SEL)selector {
    if (targetClass == Nil || responder == nil) {
        return nil;
    }

    UIResponder * _Nullable current = responder;
    NSUInteger depth = 0;

    while (current != nil && depth < kKomzMaxResponderChainDepth) {
        if ([current isKindOfClass:targetClass] && [current respondsToSelector:selector]) {
            return current;
        }
        current = current.nextResponder;
        depth += 1;
    }

    return nil;
}

+ (BOOL)openURLViaExtensionContext:(NSObject * _Nullable)extensionContext
                               url:(NSURL *)url {
    @try {
        if (extensionContext == nil) {
            return NO;
        }

        SEL extensionOpenSelector = @selector(openURL:completionHandler:);
        if (![extensionContext respondsToSelector:extensionOpenSelector]) {
            return NO;
        }

        NSURL *targetURL = [url copy];
        if ([NSThread isMainThread]) {
            id<KomzExtensionContextURLOpening> context =
                (id<KomzExtensionContextURLOpening>)extensionContext;
            [context openURL:targetURL completionHandler:nil];
            return YES;
        }

        dispatch_async(dispatch_get_main_queue(), ^{
            @try {
                id<KomzExtensionContextURLOpening> context =
                    (id<KomzExtensionContextURLOpening>)extensionContext;
                [context openURL:targetURL completionHandler:nil];
            } @catch (NSException *exception) {
                (void)exception;
            }
        });
        return YES;
    } @catch (NSException *exception) {
        (void)exception;
        return NO;
    }
}

+ (BOOL)invokeSceneResponder:(UIResponder *)sceneResponder
                     withURL:(NSURL *)url
            extensionContext:(NSObject * _Nullable)extensionContext {
    @try {
        id<KomzURLOpeningScene> opener = (id<KomzURLOpeningScene>)sceneResponder;
        NSURL *targetURL = [url copy];
        [opener openURL:targetURL options:nil completionHandler:^(BOOL success) {
            if (success) {
                return;
            }
            dispatch_async(dispatch_get_main_queue(), ^{
                [self openURLViaExtensionContext:extensionContext url:targetURL];
            });
        }];
        return YES;
    } @catch (NSException *exception) {
        (void)exception;
        return NO;
    }
}

+ (BOOL)openURL:(NSURL *)url
  fromResponder:(UIResponder *)responder
extensionContext:(NSExtensionContext * _Nullable)extensionContext {
    return [self openURL:url
           fromResponder:responder
        extensionContext:extensionContext
        applicationClass:NSClassFromString(@"UIApplication")
              sceneClass:NSClassFromString(@"UIScene")];
}

+ (BOOL)openURL:(NSURL *)url
  fromResponder:(UIResponder *)responder
extensionContext:(NSObject * _Nullable)extensionContext
applicationClass:(Class _Nullable)applicationClass
     sceneClass:(Class _Nullable)sceneClass {
    @try {
        SEL openSelector = @selector(openURL:options:completionHandler:);
        NSURL *targetURL = [url copy];

        UIResponder * _Nullable appResponder =
            [self findResponderOfClass:applicationClass
                         fromResponder:responder
                              selector:openSelector];
        UIResponder * _Nullable sceneResponder =
            [self findResponderOfClass:sceneClass
                         fromResponder:responder
                              selector:openSelector];

        // Pass 1: UIApplication only (expects NSDictionary options).
        if (appResponder != nil) {
            @try {
                id<KomzURLOpeningApplication> opener =
                    (id<KomzURLOpeningApplication>)appResponder;
                [opener openURL:targetURL options:@{} completionHandler:^(BOOL success) {
                    if (success) {
                        return;
                    }
                    dispatch_async(dispatch_get_main_queue(), ^{
                        @try {
                            if (sceneResponder != nil &&
                                [self invokeSceneResponder:sceneResponder
                                                   withURL:targetURL
                                          extensionContext:extensionContext]) {
                                return;
                            }
                            [self openURLViaExtensionContext:extensionContext url:targetURL];
                        } @catch (NSException *exception) {
                            (void)exception;
                        }
                    });
                }];
                return YES;
            } @catch (NSException *exception) {
                (void)exception;
            }
        }

        // Pass 2: UIScene only (expects UISceneOpenExternalURLOptions * or nil, NEVER @{}).
        if (sceneResponder != nil &&
            [self invokeSceneResponder:sceneResponder
                               withURL:targetURL
                      extensionContext:extensionContext]) {
            return YES;
        }

        // Pass 3: Final fallback via NSExtensionContext on the main thread.
        return [self openURLViaExtensionContext:extensionContext url:targetURL];
    } @catch (NSException *exception) {
        (void)exception;
        return NO;
    }
}

@end
