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
                VStack(alignment: .leading, spacing: 8) {
                    Text("Komz")
                        .font(.title2.weight(.bold))
                    Text(String(localized: "about.tagline"))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    Text("Version \(appState.configuration.appVersion)")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 6)
            }

            Section(header: Text(String(localized: "about.licenses_section"))) {
                ForEach(licenses, id: \.name) { item in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(item.name)
                            .font(.headline)
                        Text(item.license)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                        Text(item.url)
                            .font(.caption)
                            .foregroundStyle(KomzTheme.accent)
                            .textSelection(.enabled)
                    }
                    .padding(.vertical, 4)
                }
            }
        }
        .listStyle(.insetGrouped)
        .navigationTitle(String(localized: "settings.about_licenses"))
        .navigationBarTitleDisplayMode(.inline)
    }
}
