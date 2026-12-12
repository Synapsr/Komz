import KomzCore
import SwiftUI

/// Localized copy for the native model download confirmation prompt required by
/// App Store Review Guideline 4.2.3(ii): discloses the model name, download size,
/// one-time offline nature, and gives the user an explicit Download vs Cancel choice.
public struct ModelDownloadConfirmationCopy: Equatable, Sendable {
    public let title: String
    public let message: String
    public let confirmLabel: String
    public let cancelLabel: String
    public let sizeLabel: String

    public init(pack: ModelPackDescriptor, language: AppLanguage = KomzStrings.activeLanguage) {
        let packName = PackDisplayHelper.displayName(for: pack, locale: language.locale)
        let sizeText = KomzFormatters.approximateSize(pack.downloadSize, locale: language.locale)
        self.sizeLabel = sizeText
        self.title = KomzStrings.format("packs.download.confirm_title", packName, language: language)
        self.message = KomzStrings.format("packs.download.confirm_body", packName, sizeText, language: language)
        self.confirmLabel = KomzStrings.format("packs.download.confirm_cta", sizeText, language: language)
        self.cancelLabel = KomzStrings.text("packs.action.cancel", language: language)
    }
}

private struct ModelDownloadConfirmationModifier: ViewModifier {
    @Binding var pack: ModelPackDescriptor?
    let onConfirm: (ModelPackDescriptor) -> Void

    func body(content: Content) -> some View {
        content.alert(
            pack.map { ModelDownloadConfirmationCopy(pack: $0).title } ?? "",
            isPresented: Binding(
                get: { pack != nil },
                set: { if !$0 { pack = nil } }
            ),
            presenting: pack
        ) { targetPack in
            let copy = ModelDownloadConfirmationCopy(pack: targetPack)
            Button(copy.confirmLabel) {
                pack = nil
                onConfirm(targetPack)
            }
            Button(copy.cancelLabel, role: .cancel) {
                pack = nil
            }
        } message: { targetPack in
            Text(ModelDownloadConfirmationCopy(pack: targetPack).message)
        }
    }
}

extension View {
    /// Presents a native confirmation alert disclosing the exact download size
    /// before starting a model pack download on iPhone and iPad.
    func komzDownloadConfirmationAlert(
        pack: Binding<ModelPackDescriptor?>,
        onConfirm: @escaping (ModelPackDescriptor) -> Void
    ) -> some View {
        modifier(ModelDownloadConfirmationModifier(pack: pack, onConfirm: onConfirm))
    }
}
