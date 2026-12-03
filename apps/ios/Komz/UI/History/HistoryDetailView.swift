import KomzCore
import SwiftUI
import UIKit

struct HistoryDetailView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    let record: TranscriptionRecord

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                    HStack {
                        HStack(spacing: KomzTheme.Spacing.space1) {
                            Image(systemName: record.source == .mic ? "mic.fill" : "doc.badge.waveform")
                            Text(
                                record.source == .mic
                                    ? KomzStrings.text("history.source.mic")
                                    : KomzStrings.text("history.source.import")
                            )
                        }
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.accent)

                        Spacer()

                        Text(record.createdAt, format: .dateTime.day().month().year().hour().minute())
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }

                    Text(record.transcript)
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    Divider()
                        .overlay(KomzTheme.Colors.border)

                    let durationStr = KomzFormatters.duration(seconds: Double(record.durationMs) / 1000.0)
                    let packName = PackDisplayHelper.displayName(
                        packID: record.modelId,
                        config: appState.modelManager.installedPacks.first(where: { $0.id == record.modelId })?.config
                    )
                    Text(KomzStrings.format("result.meta", durationStr, packName))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }
                .padding(KomzTheme.Sizes.cardPadding)
                .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
                .overlay(
                    RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                        .stroke(KomzTheme.Colors.border, lineWidth: 1)
                )

                VStack(spacing: KomzTheme.Spacing.space3) {
                    Button {
                        UIPasteboard.general.string = record.transcript
                        appState.showToast(KomzStrings.text("result.copied_toast"))
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            Image(systemName: "doc.on.doc.fill")
                            Text(KomzStrings.text("history.action.copy"))
                        }
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(KomzStrings.text("a11y.copy_transcript"))

                    ShareLink(item: record.transcript) {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            Image(systemName: "square.and.arrow.up")
                            Text(KomzStrings.text("result.share"))
                        }
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnAccentSubtle)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accentSubtle, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                    }
                    .accessibilityLabel(KomzStrings.text("a11y.share_transcript"))
                }
            }
            .padding(KomzTheme.Sizes.cardPadding)
        }
        .background(KomzTheme.Colors.background)
        .navigationTitle(KomzStrings.text("result.title"))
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
                .accessibilityLabel(KomzStrings.text("a11y.delete_item"))
            }
        }
    }
}
