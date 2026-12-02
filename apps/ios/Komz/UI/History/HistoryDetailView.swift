import KomzCore
import SwiftUI
import UIKit

struct HistoryDetailView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    let record: TranscriptionRecord

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        Label(
                            record.source == .mic
                                ? String(localized: "history.source.mic")
                                : String(localized: "history.source.import"),
                            systemImage: record.source == .mic ? "mic.fill" : "doc.badge.waveform"
                        )
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(KomzTheme.accent)

                        Spacer()

                        Text(record.createdAt, format: .dateTime.day().month().year().hour().minute())
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }

                    Text(record.transcript)
                        .font(.title3)
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    Divider()

                    HStack {
                        Text(record.modelId)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Spacer()
                        Text(KomzTheme.formatDuration(seconds: Double(record.durationMs) / 1000.0))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(20)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))

                VStack(spacing: 12) {
                    Button {
                        UIPasteboard.general.string = record.transcript
                        appState.showToast(String(localized: "transcribe.copied_toast"))
                    } label: {
                        Label(String(localized: "common.copy"), systemImage: "doc.on.doc.fill")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 50)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(KomzTheme.accent)

                    ShareLink(item: record.transcript) {
                        Label(String(localized: "common.share"), systemImage: "square.and.arrow.up")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 48)
                    }
                    .buttonStyle(.bordered)
                    .tint(KomzTheme.accent)
                }
            }
            .padding(KomzTheme.standardPadding)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle(String(localized: "history.detail_title"))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button(role: .destructive) {
                    Task {
                        await appState.deleteHistoryRecord(id: record.id)
                        dismiss()
                    }
                } label: {
                    Image(systemName: "trash")
                }
                .accessibilityLabel(String(localized: "common.delete"))
            }
        }
    }
}
