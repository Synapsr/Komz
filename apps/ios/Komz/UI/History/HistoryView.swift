import KomzCore
import SwiftUI
import UIKit

struct HistoryView: View {
    @Environment(AppState.self) private var appState
    let onStartFirstRecording: () -> Void
    @State private var confirmDeleteAll = false

    var body: some View {
        NavigationStack {
            VStack(spacing: KomzTheme.Spacing.space0) {
                KomzBrandHeader()

                if appState.historyRecords.isEmpty {
                    emptyStateView
                } else {
                    historyListView
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(KomzTheme.Colors.background)
            .toolbar(.hidden, for: .navigationBar)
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

    private var emptyStateView: some View {
        VStack(spacing: KomzTheme.Spacing.space5) {
            Spacer()

            ZStack {
                Circle()
                    .fill(KomzTheme.Colors.surfaceVariant)
                    .frame(width: 60, height: 60)
                KomzIcon(.clockCounterClockwise, size: 26)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }
            .accessibilityHidden(true)

            VStack(spacing: KomzTheme.Spacing.space2) {
                Text(KomzStrings.text("history.empty.title"))
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .multilineTextAlignment(.center)

                Text(KomzStrings.text("history.empty.body"))
                    .font(KomzTheme.Typography.body)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .multilineTextAlignment(.center)
            }

            Button {
                onStartFirstRecording()
            } label: {
                Text(KomzStrings.text("history.empty.cta"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .padding(.horizontal, KomzTheme.Spacing.space6)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .background(KomzTheme.Colors.accent, in: Capsule())
            }
            .buttonStyle(KomzPressButtonStyle())
            .padding(.top, KomzTheme.Spacing.space2)

            Spacer()
        }
        .padding(.horizontal, KomzTheme.Spacing.space6)
    }

    private var historyListView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                HStack(alignment: .firstTextBaseline, spacing: KomzTheme.Spacing.space3) {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                        Text(KomzStrings.text("history.title"))
                            .font(KomzTheme.Typography.title)
                            .tracking(KomzTheme.Tracking.title)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        Text(KomzStrings.count("history.count", appState.historyRecords.count))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }

                    Spacer()

                    Button(role: .destructive) {
                        confirmDeleteAll = true
                    } label: {
                        Text(KomzStrings.text("history.delete_all"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.danger)
                            .frame(minHeight: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("history_delete_all_button")
                }

                LazyVStack(spacing: KomzTheme.Spacing.space3) {
                    ForEach(appState.historyRecords) { record in
                        HistoryRowCard(record: record)
                    }
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space2)
            .padding(.bottom, KomzTheme.Spacing.space6)
        }
    }
}

private struct HistoryRowCard: View {
    @Environment(AppState.self) private var appState
    @Environment(\.colorScheme) private var colorScheme
    let record: TranscriptionRecord

    var body: some View {
        let dateLabel = KomzFormatters.relativeDateHeader(record.createdAt)
        let timeLabel = KomzFormatters.timeString(record.createdAt)
        let durationLabel = KomzFormatters.duration(seconds: Double(record.durationMs) / 1000.0)
        let sourceLabel = record.source == .mic
            ? KomzStrings.text("history.source.mic")
            : KomzStrings.text("history.source.import")

        HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
            NavigationLink(destination: HistoryDetailView(record: record)) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Text("\(dateLabel) · \(timeLabel) · \(durationLabel) · \(sourceLabel)")
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .monospacedDigit()
                            .lineLimit(1)

                        Spacer(minLength: 0)
                    }

                    Text(record.transcript)
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)

                    if record.feedbackState == .queued {
                        Text(KomzStrings.text("history.pending_feedback"))
                            .font(KomzTheme.Typography.caption)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.textOnWarningSubtle)
                            .padding(.horizontal, KomzTheme.Spacing.space2 + 2)
                            .padding(.vertical, KomzTheme.Spacing.space1)
                            .background(KomzTheme.Colors.warningSubtle, in: Capsule())
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            Button {
                UIPasteboard.general.string = record.transcript
                appState.showToast(KomzStrings.text("result.copied_toast"))
            } label: {
                KomzIcon(.copy, size: KomzTheme.Sizes.iconSm)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                    .background(KomzTheme.Colors.background, in: Circle())
                    .shadow(
                        color: Color.black.opacity(colorScheme == .dark ? 0.25 : 0.06),
                        radius: 6,
                        x: 0,
                        y: 2
                    )
            }
            .buttonStyle(KomzPressButtonStyle())
            .accessibilityLabel(KomzStrings.text("a11y.copy_transcript"))
        }
        .padding(KomzTheme.Spacing.space4)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }
}
