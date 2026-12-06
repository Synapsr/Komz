import KomzCore
import SwiftUI
import UIKit

@MainActor
final class KomzKeyboardViewController: UIInputViewController {
    private let viewModel = KomzKeyboardViewModel()
    private var hostingController: UIHostingController<KomzKeyboardRootView>?

    override func viewDidLoad() {
        super.viewDidLoad()
        _ = KomzTheme.Typography.registerFonts()

        wireCallbacks()

        let rootView = KomzKeyboardRootView(viewModel: viewModel)
        let hosting = UIHostingController(rootView: rootView)
        hosting.view.backgroundColor = .clear
        hosting.view.translatesAutoresizingMaskIntoConstraints = false

        addChild(hosting)
        view.addSubview(hosting.view)
        let heightConstraint = hosting.view.heightAnchor.constraint(equalToConstant: 274)
        heightConstraint.priority = UILayoutPriority(999)
        NSLayoutConstraint.activate([
            hosting.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            hosting.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            hosting.view.topAnchor.constraint(equalTo: view.topAnchor),
            hosting.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            heightConstraint,
        ])
        hosting.didMove(toParent: self)
        self.hostingController = hosting
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        viewModel.handleAppear(
            hasFullAccess: hasFullAccess,
            needsInputModeSwitchKey: needsInputModeSwitchKey,
            returnKeyType: textDocumentProxy.returnKeyType ?? .default
        )
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        viewModel.handleDisappear()
    }

    override func textDidChange(_ textInput: (any UITextInput)?) {
        super.textDidChange(textInput)
        viewModel.handleTextContextChanged(
            hasFullAccess: hasFullAccess,
            needsInputModeSwitchKey: needsInputModeSwitchKey,
            returnKeyType: textDocumentProxy.returnKeyType ?? .default
        )
    }

    private func wireCallbacks() {
        viewModel.onInsertText = { [weak self] text in
            self?.textDocumentProxy.insertText(text)
        }
        viewModel.onDeleteBackward = { [weak self] in
            self?.textDocumentProxy.deleteBackward()
        }
        viewModel.onAdvanceToNextInputMode = { [weak self] in
            self?.advanceToNextInputMode()
        }
        viewModel.onDocumentContextBeforeInput = { [weak self] in
            self?.textDocumentProxy.documentContextBeforeInput
        }
        viewModel.onOpenURL = { [weak self] url in
            self?.openContainerURL(url)
        }
    }

    /// Opens `komz://...` from inside a keyboard extension while remaining 100% compatible
    /// with `APPLICATION_EXTENSION_API_ONLY = YES` and iOS 17/18/26.
    private func openContainerURL(_ url: URL) {
        let openSelector = sel_registerName("openURL:options:completionHandler:")
        var responder: UIResponder? = self
        while let current = responder {
            if current.responds(to: openSelector) {
                typealias OpenURLFunc = @convention(c) (AnyObject, Selector, NSURL, NSDictionary, AnyObject?) -> Void
                let imp = current.method(for: openSelector)
                let fn = unsafeBitCast(imp, to: OpenURLFunc.self)
                fn(current, openSelector, url as NSURL, [:] as NSDictionary, nil)
                return
            }
            responder = current.next
        }
        extensionContext?.open(url, completionHandler: nil)
    }
}
