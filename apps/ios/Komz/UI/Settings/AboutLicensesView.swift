import SwiftUI

struct AboutLicensesView: View {
    @Environment(AppState.self) private var appState

    private let licenses: [(name: String, license: String, url: String)] = [
        ("Komz", "Apache-2.0 — Synapsr (Brest)", "https://github.com/Synapsr/Komz"),
        ("sherpa-onnx (v2.0.3)", "Apache-2.0 — Next-gen Kaldi / k2-fsa", "https://github.com/k2-fsa/sherpa-onnx"),
        ("ONNX Runtime", "MIT License — Microsoft", "https://github.com/microsoft/onnxruntime"),
        ("Silero VAD", "MIT License — Silero Team", "https://github.com/snakers4/silero-vad"),
        ("SWCompression", "MIT License — Timofey Solomko", "https://github.com/tsolomko/SWCompression"),
    ]

    var body: some View {
        List {
            Section {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    Text(KomzStrings.text("settings.about.title"))
                        .font(KomzTheme.Typography.title)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                    Text(KomzStrings.text("settings.about.body"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                    Text(KomzStrings.format("settings.about.version", appState.configuration.appVersion))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }
                .padding(.vertical, KomzTheme.Spacing.space2)
            }

            Section(header: Text(KomzStrings.text("settings.licenses.link"))) {
                ForEach(licenses, id: \.name) { item in
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                        Text(item.name)
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                        Text(item.license)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                        Text(verbatim: item.url)
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.accent)
                            .textSelection(.enabled)
                    }
                    .padding(.vertical, KomzTheme.Spacing.space1)
                }
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background(KomzTheme.Colors.background)
        .navigationTitle(KomzStrings.text("settings.licenses.link"))
        .navigationBarTitleDisplayMode(.inline)
    }
}
