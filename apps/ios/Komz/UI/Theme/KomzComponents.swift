import SwiftUI

public struct KomzPressButtonStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    public init() {}

    public func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(!reduceMotion && configuration.isPressed ? 0.97 : 1.0)
            .animation(
                reduceMotion ? nil : .timingCurve(0.16, 1, 0.3, 1, duration: KomzTheme.Motion.fast),
                value: configuration.isPressed
            )
    }
}

public struct KomzBrandHeader: View {
    public init() {}

    public var body: some View {
        HStack(spacing: KomzTheme.Spacing.space2 + 2) {
            Image("KomzAppMark")
                .resizable()
                .scaledToFit()
                .frame(width: 28, height: 28)
                .clipShape(RoundedRectangle(cornerRadius: KomzTheme.Radius.xs, style: .continuous))
                .accessibilityHidden(true)

            Text(KomzStrings.text("main.app_name"))
                .font(KomzTheme.Typography.allo(22, weight: .semibold, display: true, relativeTo: .title3))
                .tracking(KomzTheme.Tracking.title)
                .foregroundStyle(KomzTheme.Colors.textPrimary)

            Spacer()
        }
        .padding(.horizontal, KomzTheme.Spacing.space6)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space2)
    }
}

/// Crisp 5-bar waveform mark centered over the Komz Sky onboarding hero.
public struct KomzWaveformMark: View {
    private let barHeights: [CGFloat] = [26, 52, 76, 52, 26]

    public init() {}

    public var body: some View {
        HStack(spacing: 11) {
            ForEach(Array(barHeights.enumerated()), id: \.offset) { _, height in
                Capsule()
                    .fill(Color.white)
                    .frame(width: 11, height: height)
            }
        }
        .accessibilityHidden(true)
    }
}

/// Thin 6pt signature sea-glass progress bar.
public struct KomzProgressBar: View {
    public let value: Double

    public init(value: Double) {
        self.value = max(0, min(1, value))
    }

    public var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule()
                    .fill(KomzTheme.Colors.surfaceVariant)
                    .frame(height: KomzTheme.Sizes.progressBarHeight)

                Capsule()
                    .fill(KomzTheme.Colors.signature)
                    .frame(
                        width: max(KomzTheme.Sizes.progressBarHeight, geo.size.width * value),
                        height: KomzTheme.Sizes.progressBarHeight
                    )
            }
        }
        .frame(height: KomzTheme.Sizes.progressBarHeight)
    }
}

/// Monochrome pill segmented control (e.g., Appearance and Language in Settings).
public struct KomzSegmentedPill<Option: Identifiable & Hashable>: View {
    let options: [Option]
    @Binding var selection: Option
    let title: (Option) -> String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    public init(
        options: [Option],
        selection: Binding<Option>,
        title: @escaping (Option) -> String
    ) {
        self.options = options
        self._selection = selection
        self.title = title
    }

    public var body: some View {
        HStack(spacing: KomzTheme.Spacing.space1) {
            ForEach(options) { option in
                let isSelected = option == selection
                Button {
                    if reduceMotion {
                        selection = option
                    } else {
                        withAnimation(.timingCurve(0.16, 1, 0.3, 1, duration: KomzTheme.Motion.fast)) {
                            selection = option
                        }
                    }
                } label: {
                    Text(title(option))
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(isSelected ? .semibold : .medium)
                        .foregroundStyle(isSelected ? KomzTheme.Colors.textPrimary : KomzTheme.Colors.textSecondary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.78)
                        .padding(.horizontal, KomzTheme.Spacing.space2)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 40)
                        .background(
                            isSelected ? KomzTheme.Colors.background : Color.clear,
                            in: Capsule()
                        )
                        .shadow(
                            color: isSelected ? Color.black.opacity(0.06) : Color.clear,
                            radius: 3,
                            x: 0,
                            y: 1
                        )
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isSelected ? [.isSelected] : [])
            }
        }
        .padding(KomzTheme.Spacing.space1)
        .background(KomzTheme.Colors.surfacePressed, in: Capsule())
    }
}

/// WCAG 1.4.11 compliant checkbox using `controlBorder` (unchecked) / monochrome `accent` (checked).
public struct KomzCheckboxView: View {
    let isChecked: Bool

    public init(isChecked: Bool) {
        self.isChecked = isChecked
    }

    public var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 6, style: .continuous)
                .fill(isChecked ? KomzTheme.Colors.accent : Color.clear)
                .frame(width: 22, height: 22)
                .overlay(
                    RoundedRectangle(cornerRadius: 6, style: .continuous)
                        .stroke(
                            isChecked ? KomzTheme.Colors.accent : KomzTheme.Colors.controlBorder,
                            lineWidth: 1.5
                        )
                )

            if isChecked {
                KomzIcon(.check, size: 14)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
            }
        }
        .frame(width: 24, height: 24)
    }
}

/// Quiet 3-tab phone bar matching design v2 (`Enregistrer`, `Historique`, `Réglages`).
public struct KomzBottomTabBar<Tab: Hashable>: View {
    public struct Item: Identifiable {
        public let id: Tab
        public let title: String
        public let icon: KomzGlyph
        public let activeIcon: KomzGlyph
        public let accessibilityIdentifier: String

        public init(
            id: Tab,
            title: String,
            icon: KomzGlyph,
            activeIcon: KomzGlyph,
            accessibilityIdentifier: String
        ) {
            self.id = id
            self.title = title
            self.icon = icon
            self.activeIcon = activeIcon
            self.accessibilityIdentifier = accessibilityIdentifier
        }
    }

    let items: [Item]
    @Binding var selection: Tab

    public init(items: [Item], selection: Binding<Tab>) {
        self.items = items
        self._selection = selection
    }

    public var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            Rectangle()
                .fill(KomzTheme.Colors.border)
                .frame(height: 1)

            HStack(spacing: KomzTheme.Spacing.space0) {
                ForEach(items) { item in
                    let isSelected = selection == item.id
                    Button {
                        selection = item.id
                    } label: {
                        VStack(spacing: KomzTheme.Spacing.space1) {
                            KomzIcon(isSelected ? item.activeIcon : item.icon, size: KomzTheme.Sizes.iconMd)
                            Text(item.title)
                                .font(KomzTheme.Typography.caption)
                                .fontWeight(isSelected ? .semibold : .regular)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                                .padding(.horizontal, 2)
                        }
                        .foregroundStyle(isSelected ? KomzTheme.Colors.textPrimary : KomzTheme.Colors.textSecondary)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 54)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(isSelected ? [.isSelected] : [])
                    .accessibilityIdentifier(item.accessibilityIdentifier)
                }
            }
            .padding(.top, KomzTheme.Spacing.space1)
            .padding(.bottom, KomzTheme.Spacing.space2)
        }
        .background(KomzTheme.Colors.background)
    }
}
