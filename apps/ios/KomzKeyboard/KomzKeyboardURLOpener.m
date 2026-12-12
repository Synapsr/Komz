#import "KomzKeyboardURLOpener.h"

/// Private protocol mirroring UIApplication's `openURL:options:completionHandler:`
/// signature so Clang emits a standard `objc_msgSend` call instead of calling a
/// bit-cast `IMP`, keeping the target 100% compatible with
/// `APPLICATION_EXTENSION_API_ONLY = YES` and ARM64e Pointer Authentication (PAC).
@protocol KomzURLOpeningApplication <NSObject>
- (void)openURL:(NSURL *)url
        options:(NSDictionary<NSString *, id> *)options
completionHandler:(void (^ _Nullable)(BOOL success))completion;
@end

@implementation KomzKeyboardURLOpener

+ (BOOL)openURL:(NSURL *)url
  fromResponder:(UIResponder *)responder
     completion:(void (^ _Nullable)(BOOL success))completion {
    SEL openSelector = @selector(openURL:options:completionHandler:);
    UIResponder * _Nullable current = responder;

    while (current != nil) {
        if ([current respondsToSelector:openSelector]) {
            id<KomzURLOpeningApplication> opener = (id<KomzURLOpeningApplication>)current;
            [opener openURL:url options:@{} completionHandler:completion];
            return YES;
        }
        current = current.nextResponder;
    }

    return NO;
}

@end
