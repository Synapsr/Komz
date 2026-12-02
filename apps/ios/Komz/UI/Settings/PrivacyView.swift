import SwiftUI

struct PrivacyView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                sectionCard(
                    icon: "wifi.slash",
                    title: String(localized: "privacy.offline.title"),
                    body: String(localized: "privacy.offline.body")
                )

                sectionCard(
                    icon: "chart.bar.xaxis",
                    title: String(localized: "privacy.no_tracking.title"),
                    body: String(localized: "privacy.no_tracking.body")
                )

                sectionCard(
                    icon: "checkmark.shield.fill",
                    title: String(localized: "privacy.feedback.title"),
                    body: String(localized: "privacy.feedback.body")
                )

                sectionCard(
                    icon: "iphone",
                    title: String(localized: "privacy.storage.title"),
                    body: String(localized: "privacy.storage.body")
                )
            }
            .padding(KomzTheme.standardPadding)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle(String(localized: "settings.privacy"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func sectionCard(icon: String, title: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Label(title, systemImage: icon)
                .font(.headline)
                .foregroundStyle(KomzTheme.accent)
            Text(body)
                .font(.body)
                .foregroundStyle(.primary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))
    }
}
