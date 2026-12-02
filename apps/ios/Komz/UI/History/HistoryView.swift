import KomzCore
import SwiftUI

struct HistoryView: View {
    @Environment(AppState.self) private var appState
    @State private var confirmDeleteAll = false

    var body: some View {
        NavigationStack {
            Group {
                if appState.historyRecords.isEmpty {
                    ContentUnavailableView(
                        String(localized: "history.empty.title"),
                        systemImage: "text.bubble",
                        description: Text(String(localized: "history.empty.description"))
                    )
                } else {
                    List {
                        ForEach(appState.historyRecords) { record in
                            NavigationLink(destination: HistoryDetailView(record: record)) {
                                HistoryRowView(record: record)
                            }
                        }
                        .onDelete { offsets in
                            let targets = offsets.map { appState.historyRecords[$0].id }
                            Task {
                                for id in targets {
                                    await appState.deleteHistoryRecord(id: id)
                                }
                            }
                        }
                    }
                    .listStyle(.insetGrouped)
                }
            }
            .navigationTitle(String(localized: "tab.history"))
            .toolbar {
                if !appState.historyRecords.isEmpty {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button(String(localized: "history.delete_all"), role: .destructive) {
                            confirmDeleteAll = true
                        }
                        .accessibilityIdentifier("history_delete_all_button")
                    }
                }
            }
            .confirmationDialog(
                String(localized: "history.delete_all.confirm_title"),
                isPresented: $confirmDeleteAll,
                titleVisibility: .visible
            ) {
                Button(String(localized: "history.delete_all"), role: .destructive) {
                    Task {
                        await appState.deleteAllHistory()
                    }
                }
                Button(String(localized: "common.cancel"), role: .cancel) {}
            } message: {
                Text(String(localized: "history.delete_all.confirm_message"))
            }
        }
    }
}

private struct HistoryRowView: View {
    let record: TranscriptionRecord

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(record.transcript)
                .font(.body)
                .foregroundStyle(.primary)
                .lineLimit(3)

            HStack(spacing: 10) {
                Image(systemName: record.source == .mic ? "mic.fill" : "doc.badge.waveform")
                    .font(.caption)
                    .foregroundStyle(KomzTheme.accent)
                    .accessibilityHidden(true)

                Text(record.createdAt, format: .dateTime.day().month().hour().minute())
                    .font(.caption)
                    .foregroundStyle(.secondary)

                Text("•")
                    .font(.caption)
                    .foregroundStyle(.secondary)

                Text(KomzTheme.formatDuration(seconds: Double(record.durationMs) / 1000.0))
                    .font(.caption)
                    .foregroundStyle(.secondary)

                Spacer()

                if let rating = record.localRating {
                    Image(systemName: rating == .good ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                        .font(.caption)
                        .foregroundStyle(KomzTheme.accent)
                }

                if record.feedbackState == .queued {
                    Image(systemName: "clock.arrow.circlepath")
                        .font(.caption)
                        .foregroundStyle(.orange)
                }
            }
        }
        .padding(.vertical, 4)
    }
}
