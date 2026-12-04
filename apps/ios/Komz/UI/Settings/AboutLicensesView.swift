import SwiftUI

struct AboutLicensesView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss

    private let licenses: [(name: String, license: String, url: String)] = [
        ("Komz", "Apache-2.0 — Synapsr & Lumy", "https://github.com/Synapsr/Komz"),
        ("Allo Typeface", "SIL Open Font License 1.1 — Google Fonts / Allo", "https://github.com/googlefonts"),
        ("Phosphor Icons", "MIT License — Phosphor Icons", "https://phosphoricons.com"),
        ("sherpa-onnx (v2.0.3)", "Apache-2.0 — Next-gen Kaldi / k2-fsa", "https://github.com/k2-fsa/sherpa-onnx"),
        ("ONNX Runtime", "MIT License — Microsoft", "https://github.com/microsoft/onnxruntime"),
        ("Silero VAD", "MIT License — Silero Team", "https://github.com/snakers4/silero-vad"),
        ("SWCompression", "MIT License — Timofey Solomko", "https://github.com/tsolomko/SWCompression"),
    ]

    var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(spacing: KomzTheme.Spacing.space3) {
                Button {
                    dismiss()
                } label: {
                    KomzIcon(.arrowLeft, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.back"))

                Text(KomzStrings.text("settings.licenses.link"))
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .lineLimit(2)
                    .minimumScaleFactor(0.85)

                Spacer()
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space3)
            .padding(.bottom, KomzTheme.Spacing.space3)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                        HStack(spacing: KomzTheme.Spacing.space3) {
                            Image("KomzAppMark")
                                .resizable()
                                .scaledToFit()
                                .frame(width: 40, height: 40)
                                .clipShape(RoundedRectangle(cornerRadius: KomzTheme.Radius.xs, style: .continuous))
                                .accessibilityHidden(true)

                            VStack(alignment: .leading, spacing: 2) {
                                Text(KomzStrings.text("settings.about.title"))
                                    .font(KomzTheme.Typography.headline)
                                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                                Text(KomzStrings.format("settings.about.version", appState.configuration.appVersion))
                                    .font(KomzTheme.Typography.caption)
                                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                            }
                        }

                        Text(KomzStrings.override("settings.about.body"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(KomzTheme.Spacing.space4)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(
                        KomzTheme.Colors.surfaceVariant,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                    )

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                        Text(KomzStrings.text("settings.licenses.link"))
                            .font(KomzTheme.Typography.caption)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .padding(.horizontal, KomzTheme.Spacing.space1)

                        VStack(spacing: KomzTheme.Spacing.space0) {
                            ForEach(Array(licenses.enumerated()), id: \.element.name) { idx, item in
                                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                                    Text(item.name)
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.semibold)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                                    Text(item.license)
                                        .font(KomzTheme.Typography.caption)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                    Text(verbatim: item.url)
                                        .font(KomzTheme.Typography.caption)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        .textSelection(.enabled)
                                }
                                .padding(KomzTheme.Spacing.space4)
                                .frame(maxWidth: .infinity, alignment: .leading)

                                if idx < licenses.count - 1 {
                                    Rectangle()
                                        .fill(KomzTheme.Colors.border)
                                        .frame(height: 1)
                                        .padding(.leading, KomzTheme.Spacing.space4)
                                }
                            }
                        }
                        .background(
                            KomzTheme.Colors.surfaceVariant,
                            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                        )
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space8)
            }
        }
        .background(KomzTheme.Colors.background)
        .toolbar(.hidden, for: .navigationBar)
    }
}
