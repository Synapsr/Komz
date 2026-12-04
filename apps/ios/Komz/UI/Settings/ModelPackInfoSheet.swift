import KomzCore
import SwiftUI

struct ModelPackInfoSheet: View {
    @Environment(\.dismiss) private var dismiss
    let pack: ModelPackDescriptor

    var body: some View {
        let packName = PackDisplayHelper.displayName(for: pack)
        let generation = pack.generationLabel ?? "v3"
        let exactSize = KomzFormatters.exactMegabytes(pack.downloadSize)
        let languageLabel = PackDisplayHelper.languageLabel(for: pack)

        VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(packName)
                        .font(KomzTheme.Typography.title)
                        .tracking(KomzTheme.Tracking.title)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                    Text(KomzStrings.override("packs.info.title"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }

                Spacer()

                Button {
                    dismiss()
                } label: {
                    KomzIcon(.x, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.override("packs.info.close"))
                .accessibilityIdentifier("model_info_close_button")
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space3)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    VStack(spacing: KomzTheme.Spacing.space0) {
                        infoRow(
                            label: KomzStrings.override("packs.info.generation"),
                            value: generation,
                            monospaced: false
                        )
                        dividerLine
                        infoRow(
                            label: KomzStrings.override("packs.info.identifier"),
                            value: pack.id,
                            monospaced: true
                        )
                        dividerLine
                        infoRow(
                            label: KomzStrings.override("packs.info.exact_size"),
                            value: exactSize,
                            monospaced: false
                        )
                        dividerLine
                        infoRow(
                            label: KomzStrings.override("packs.info.language"),
                            value: languageLabel,
                            monospaced: false
                        )
                    }
                    .background(
                        KomzTheme.Colors.surfaceVariant,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                    )

                    VStack(spacing: KomzTheme.Spacing.space2) {
                        if let hfURL = pack.huggingfaceUrl {
                            Link(destination: hfURL) {
                                HStack(spacing: KomzTheme.Spacing.space2) {
                                    Text(KomzStrings.override("packs.info.huggingface_link"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.semibold)
                                    Spacer()
                                    KomzIcon(.export, size: 17)
                                }
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .padding(.horizontal, KomzTheme.Spacing.space4)
                                .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                                .background(
                                    KomzTheme.Colors.surfaceVariant,
                                    in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                                )
                            }
                            .accessibilityIdentifier("model_info_huggingface_link")
                        }

                        Link(destination: ModelCatalog.modelsPageURL) {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                Text(KomzStrings.override("packs.info.models_page_link"))
                                    .font(KomzTheme.Typography.callout)
                                    .fontWeight(.medium)
                                Spacer()
                                KomzIcon(.export, size: 17)
                            }
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .padding(.horizontal, KomzTheme.Spacing.space4)
                            .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                            .background(
                                KomzTheme.Colors.surfaceVariant,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                            )
                        }
                        .accessibilityIdentifier("model_info_models_page_link")
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.bottom, KomzTheme.Spacing.space6)
            }
        }
        .background(KomzTheme.Colors.surface.ignoresSafeArea())
    }

    private func infoRow(label: String, value: String, monospaced: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: KomzTheme.Spacing.space3) {
            Text(label)
                .font(KomzTheme.Typography.callout)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)

            Spacer(minLength: KomzTheme.Spacing.space2)

            Text(verbatim: value)
                .font(monospaced ? .system(.footnote, design: .monospaced) : KomzTheme.Typography.callout)
                .fontWeight(.medium)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .multilineTextAlignment(.trailing)
                .lineLimit(2)
                .textSelection(.enabled)
        }
        .padding(.horizontal, KomzTheme.Spacing.space4)
        .padding(.vertical, KomzTheme.Spacing.space3)
    }

    private var dividerLine: some View {
        Rectangle()
            .fill(KomzTheme.Colors.border)
            .frame(height: 1)
            .padding(.leading, KomzTheme.Spacing.space4)
    }
}
