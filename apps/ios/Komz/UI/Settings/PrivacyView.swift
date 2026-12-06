import SwiftUI

struct PrivacyView: View {
    @Environment(\.dismiss) private var dismiss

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

                Text(KomzStrings.text("privacy.title"))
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
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    sectionBlock(
                        icon: .cloudSlash,
                        title: KomzStrings.text("privacy.point_offline.title"),
                        body: KomzStrings.text("privacy.point_offline.body")
                    )

                    sectionBlock(
                        icon: .shieldCheck,
                        title: KomzStrings.text("privacy.point_no_tracking.title"),
                        body: KomzStrings.override("privacy.point_no_tracking.body")
                    )

                    sectionBlock(
                        icon: .wifiHigh,
                        title: KomzStrings.override("privacy.point_network.title"),
                        body: KomzStrings.override("privacy.point_network.body")
                    )

                    sectionBlock(
                        icon: .info,
                        title: KomzStrings.text("privacy.point_dataset.title"),
                        body: KomzStrings.text("privacy.point_dataset.body")
                    )

                    sectionBlock(
                        icon: .shieldCheck,
                        title: KomzStrings.override("privacy.point_keyboard.title"),
                        body: KomzStrings.override("privacy.point_keyboard.body")
                    )

                    sectionBlock(
                        icon: .shieldCheck,
                        title: KomzStrings.override("settings.telemetry.toggle"),
                        body: KomzStrings.override("settings.telemetry.helper")
                    )
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space8)
            }
        }
        .background(KomzTheme.Colors.background)
        .toolbar(.hidden, for: .navigationBar)
    }

    private func sectionBlock(icon: KomzGlyph, title: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
            HStack(spacing: KomzTheme.Spacing.space2) {
                KomzIcon(icon, size: KomzTheme.Sizes.iconSm)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                Text(title)
                    .font(KomzTheme.Typography.headline)
                    .tracking(KomzTheme.Tracking.headline)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
            }

            Text(body)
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
    }
}
