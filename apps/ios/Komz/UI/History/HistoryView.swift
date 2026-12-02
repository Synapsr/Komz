import KomzCore
import SwiftUI

struct HistoryView: View {
    @Environment(AppState.self) private var appState
    let onStartFirstRecording: () -> Void
    @State private var confirmDeleteAll = false

    var body: some View {
        NavigationStack {
            Group {
                if appState.historyRecords.isEmpty {
                    ContentUnavailableView {
                        Label(KomzStrings.text("history.empty.title"), systemImage: "text.bubble")
                    } description: {
                        Text(KomzStrings.text("history.empty.body"))
                    } actions: {
                        Button(KomzStrings.text("history.empty.cta")) {
                            onStartFirstRecording()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(KomzTheme.Colors.accent)
                    }
                } else {
                    List {
                        Section(header: Text(KomzStrings.count("history.count", appState.historyRecords.count))) {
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
                    }
                    .listStyle(.insetGrouped)
                    .scrollContentBackground(.hidden)
                    .background(KomzTheme.Colors.background)
                }
            }
            .navigationTitle(KomzStrings.text("history.title"))
            .toolbar {
                if !appState.historyRecords.isEmpty {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button(KomzStrings.text("history.delete_all"), role: .destructive) {
                            confirmDeleteAll = true
                        }
                        .accessibilityIdentifier("history_delete_all_button")
                    }
                }
            }
            .confirmationDialog(
                KomzStrings.text("history.delete_all.confirm_title"),
                isPresented: $confirmDeleteAll,
                titleVisibility: .visible
            ) {
                Button(KomzStrings.text("history.delete_all.confirm_cta"), role: .destructive) {
                    Task {
                        await appState.deleteAllHistory()
                    }
                }
                Button(KomzStrings.text("history.delete_all.cancel"), role: .cancel) {}
            } message: {
                Text(KomzStrings.text("history.delete_all.confirm_body"))
            }
        }
    }
}

private struct HistoryRowView: View {
    let record: TranscriptionRecord

    var body: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
            Text(record.transcript)
                .font(KomzTheme.Typography.body)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .lineLimit(3)

            HStack(spacing: KomzTheme.Spacing.space2) {
                Image(systemName: record.source == .mic ? "mic.fill" : "doc.badge.waveform")
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.accent)
                    .accessibilityHidden(true)

                Text(record.createdAt, format: .dateTime.day().month().hour().minute())
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)

                Text("·")
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)

                Text(KomzFormatters.duration(seconds: Double(record.durationMs) / 1000.0))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)

                Spacer()

                if let rating = record.localRating {
                    Image(systemName: rating == .good ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.accent)
                }

                if record.feedbackState == .queued {
                    Text(KomzStrings.text("history.pending_feedback"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textOnWarningSubtle)
                        .padding(.horizontal, KomzTheme.Spacing.space2)
                        .padding(.vertical, KomzTheme.Spacing.space1)
                        .background(KomzTheme.Colors.warningSubtle, in: Capsule())
                }
            }
        }
        .padding(.vertical, KomzTheme.Spacing.space1)
    }
}
