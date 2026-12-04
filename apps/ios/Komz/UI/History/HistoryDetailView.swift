import KomzCore
import SwiftUI
import UIKit

struct HistoryDetailView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    let record: TranscriptionRecord
    @State private var confirmDelete = false

    var body: some View {
        let dateLabel = KomzFormatters.relativeDateHeader(record.createdAt)
        let timeLabel = KomzFormatters.timeString(record.createdAt)
        let durationStr = KomzFormatters.duration(seconds: Double(record.durationMs) / 1000.0)
        let packName = PackDisplayHelper.displayName(
            packID: record.modelId,
            config: appState.modelManager.installedPacks.first(where: { $0.id == record.modelId })?.config
        )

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

                VStack(alignment: .leading, spacing: 2) {
                    Text(KomzStrings.text("result.title"))
                        .font(KomzTheme.Typography.headline)
                        .tracking(KomzTheme.Tracking.headline)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                    Text("\(dateLabel) · \(timeLabel) · \(KomzStrings.format("result.meta", durationStr, packName))")
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .monospacedDigit()
                        .lineLimit(1)
                }

                Spacer()

                Button(role: .destructive) {
                    confirmDelete = true
                } label: {
                    KomzIcon(.trash, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.danger)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.dangerSubtle, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.delete_item"))
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space3)
            .padding(.bottom, KomzTheme.Spacing.space3)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    Text(record.transcript)
                        .font(KomzTheme.Typography.transcript)
                        .tracking(KomzTheme.Tracking.transcript)
                        .lineSpacing(7)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    if record.feedbackState == .queued {
                        Text(KomzStrings.text("history.pending_feedback"))
                            .font(KomzTheme.Typography.caption)
                            .fontWeight(.medium)
                            .lineLimit(1)
                            .foregroundStyle(KomzTheme.Colors.textOnWarningSubtle)
                            .padding(.horizontal, KomzTheme.Spacing.space3)
                            .padding(.vertical, KomzTheme.Spacing.space1)
                            .background(KomzTheme.Colors.warningSubtle, in: Capsule())
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space6)
                .padding(.top, KomzTheme.Spacing.space4)
                .padding(.bottom, KomzTheme.Spacing.space6)
            }

            HStack(spacing: KomzTheme.Spacing.space3) {
                Button {
                    UIPasteboard.general.string = record.transcript
                    appState.showToast(KomzStrings.text("result.copied_toast"))
                } label: {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        KomzIcon(.copy, size: KomzTheme.Sizes.iconSm)
                        Text(KomzStrings.text("history.action.copy"))
                    }
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .background(KomzTheme.Colors.accent, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.copy_transcript"))

                ShareLink(item: record.transcript) {
                    KomzIcon(.export, size: 20)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.buttonHeight, height: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.share_transcript"))
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space2)
            .padding(.bottom, KomzTheme.Spacing.space4)
            .background(KomzTheme.Colors.background)
        }
        .background(KomzTheme.Colors.background)
        .toolbar(.hidden, for: .navigationBar)
        .confirmationDialog(
            KomzStrings.text("history.delete_one.confirm_title"),
            isPresented: $confirmDelete,
            titleVisibility: .visible
        ) {
            Button(KomzStrings.text("history.action.delete"), role: .destructive) {
                Task {
                    await appState.deleteHistoryRecord(id: record.id)
                    dismiss()
                }
            }
            Button(KomzStrings.text("history.delete_all.cancel"), role: .cancel) {}
        } message: {
            Text(KomzStrings.text("history.delete_one.confirm_body"))
        }
    }
}
