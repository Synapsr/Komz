import SwiftUI

struct PrivacyView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                sectionCard(
                    icon: "wifi.slash",
                    title: KomzStrings.text("privacy.point_offline.title"),
                    body: KomzStrings.text("privacy.point_offline.body")
                )

                sectionCard(
                    icon: "chart.bar.xaxis",
                    title: KomzStrings.text("privacy.point_no_tracking.title"),
                    body: KomzStrings.text("privacy.point_no_tracking.body")
                )

                sectionCard(
                    icon: "network",
                    title: KomzStrings.text("privacy.point_network.title"),
                    body: KomzStrings.text("privacy.point_network.body")
                )

                sectionCard(
                    icon: "checkmark.shield.fill",
                    title: KomzStrings.text("privacy.point_dataset.title"),
                    body: KomzStrings.text("privacy.point_dataset.body")
                )
            }
            .padding(KomzTheme.Sizes.cardPadding)
        }
        .background(KomzTheme.Colors.background)
        .navigationTitle(KomzStrings.text("privacy.title"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func sectionCard(icon: String, title: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
            HStack(spacing: KomzTheme.Spacing.space2) {
                Image(systemName: icon)
                    .foregroundStyle(KomzTheme.Colors.accent)
                Text(title)
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(KomzTheme.Colors.accent)
            }
            Text(body)
                .font(KomzTheme.Typography.body)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(KomzTheme.Sizes.cardPadding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                .stroke(KomzTheme.Colors.border, lineWidth: 1)
        )
    }
}
