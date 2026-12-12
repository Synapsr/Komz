import KomzCore
import SwiftUI

struct KomzKeyboardRootView: View {
    @Bindable var viewModel: KomzKeyboardViewModel
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            keyboardBackdrop

            Group {
                switch viewModel.mode {
                case .dictation:
                    dictationView
                case .azerty:
                    azertyView
                }
            }
            .padding(.horizontal, 6)
            .padding(.top, 8)
            .padding(.bottom, 6)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 274)
    }

    private var keyboardBackdrop: some View {
        (colorScheme == .dark ? KomzTheme.Colors.background : Color(uiColor: .systemGray6))
            .ignoresSafeArea()
    }

    private var keyFillColor: Color {
        colorScheme == .dark ? KomzTheme.Colors.surfaceVariant : Color.white
    }

    private var actionKeyFillColor: Color {
        colorScheme == .dark ? KomzTheme.Colors.surfacePressed : Color(uiColor: .systemGray4).opacity(0.65)
    }

    // MARK: - Mode 1: Breton Dictation Mode

    private var dictationView: some View {
        VStack(spacing: 8) {
            dictationHeader

            Spacer(minLength: 2)

            dictationCenterHero

            Spacer(minLength: 2)

            dictationBottomBar
        }
    }

    private var dictationHeader: some View {
        HStack(spacing: 8) {
            HStack(spacing: 6) {
                KeyboardMiniWaveformMark()
                Text("Komz")
                    .font(KomzTheme.Typography.allo(16, weight: .semibold, display: true, relativeTo: .headline))
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
            }

            statusPill

            Spacer(minLength: 4)

            Button {
                viewModel.switchToAzerty()
            } label: {
                Text("ABC")
                    .font(KomzTheme.Typography.allo(13, weight: .semibold, display: false, relativeTo: .footnote))
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .padding(.horizontal, 12)
                    .frame(height: 30)
                    .background(keyFillColor, in: Capsule())
                    .overlay(
                        Capsule()
                            .stroke(KomzTheme.Colors.border, lineWidth: 1)
                    )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(KeyboardCopy.switchToLettersA11y(viewModel.language))
        }
        .padding(.horizontal, 4)
    }

    private var statusPill: some View {
        let warmActive = viewModel.isWarmSessionActive
        let pillLabel = warmActive
            ? KeyboardCopy.warmMinutes(viewModel.warmRemainingMinutes, viewModel.language)
            : KeyboardCopy.offlineBadge(viewModel.language)

        return HStack(spacing: 5) {
            Circle()
                .fill(warmActive ? KomzTheme.Colors.signature : KomzTheme.Colors.textSecondary.opacity(0.6))
                .frame(width: 6, height: 6)

            Text(pillLabel)
                .font(KomzTheme.Typography.allo(12, weight: .medium, display: false, relativeTo: .caption))
                .foregroundStyle(warmActive ? KomzTheme.Colors.textOnRecordingSubtle : KomzTheme.Colors.textSecondary)
                .monospacedDigit()
                .lineLimit(1)
        }
        .padding(.horizontal, 9)
        .frame(height: 24)
        .background(
            warmActive ? KomzTheme.Colors.recordingSubtle : KomzTheme.Colors.surfaceVariant,
            in: Capsule()
        )
    }

    private var dictationCenterHero: some View {
        let isListening = viewModel.sessionState.status == .listening
        let isBusy = viewModel.sessionState.status == .starting || viewModel.sessionState.status == .transcribing

        return VStack(spacing: 10) {
            ZStack {
                if isListening {
                    ListeningWaveRings(
                        level: CGFloat(viewModel.sessionState.audioLevel),
                        reduceMotion: reduceMotion
                    )
                }

                HStack(spacing: 18) {
                    if viewModel.isDictationActive {
                        Button {
                            viewModel.handleCancelDictation()
                        } label: {
                            Image(systemName: "xmark")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .frame(width: 42, height: 42)
                                .background(keyFillColor, in: Circle())
                                .overlay(
                                    Circle()
                                        .stroke(KomzTheme.Colors.border, lineWidth: 1)
                                )
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(KeyboardCopy.cancelA11y(viewModel.language))
                    } else {
                        Color.clear
                            .frame(width: 42, height: 42)
                    }

                    Button {
                        viewModel.handleDictationMicTap()
                    } label: {
                        ZStack {
                            Circle()
                                .fill(isListening ? KomzTheme.Colors.signature : KomzTheme.Colors.accent)
                                .frame(width: 78, height: 78)
                                .shadow(
                                    color: (isListening ? KomzTheme.Colors.signature : Color.black)
                                        .opacity(colorScheme == .dark ? 0.32 : 0.16),
                                    radius: 12,
                                    x: 0,
                                    y: 5
                                )

                            if isBusy {
                                ProgressView()
                                    .tint(KomzTheme.Colors.textOnAccent)
                                    .controlSize(.regular)
                            } else if isListening {
                                RoundedRectangle(cornerRadius: 6, style: .continuous)
                                    .fill(KomzTheme.Colors.textOnSignature)
                                    .frame(width: 22, height: 22)
                            } else {
                                Image(systemName: "mic.fill")
                                    .font(.system(size: 28, weight: .semibold))
                                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                    .disabled(viewModel.sessionState.status == .transcribing)
                    .accessibilityLabel(viewModel.statusHeadline)

                    Color.clear
                        .frame(width: 42, height: 42)
                }
            }
            .frame(height: 108)

            Text(viewModel.statusHeadline)
                .font(KomzTheme.Typography.allo(14, weight: .medium, display: false, relativeTo: .subheadline))
                .foregroundStyle(
                    viewModel.sessionState.status == .error
                        ? KomzTheme.Colors.danger
                        : KomzTheme.Colors.textSecondary
                )
                .lineLimit(3)
                .minimumScaleFactor(0.85)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 16)
        }
    }

    private var dictationBottomBar: some View {
        HStack(spacing: 6) {
            if viewModel.needsInputModeSwitchKey {
                globeKeyButton(width: 46)
            }

            Button {
                viewModel.insertSpace()
            } label: {
                Text(KeyboardCopy.spaceKey(viewModel.language))
                    .font(KomzTheme.Typography.allo(15, weight: .medium, display: false, relativeTo: .callout))
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(maxWidth: .infinity)
                    .frame(height: 44)
                    .background(keyFillColor, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .shadow(color: Color.black.opacity(colorScheme == .dark ? 0.25 : 0.08), radius: 1, x: 0, y: 1)
            }
            .buttonStyle(.plain)

            RepeatingBackspaceKey(
                fillColor: actionKeyFillColor,
                accessibilityLabel: KeyboardCopy.deleteA11y(viewModel.language),
                onPressStart: { viewModel.startDeleteRepeat() },
                onPressEnd: { viewModel.stopDeleteRepeat() }
            )
            .frame(width: 52, height: 44)

            returnKeyButton(width: 82)
        }
        .padding(.horizontal, 2)
    }

    // MARK: - Mode 2: Breton AZERTY Compact Keyboard (100% usable without Full Access)

    private static let bretonQuickChars: [String] = ["c’h", "ñ", "ù", "é", "è", "ê", "’"]

    private static let letterRow1 = ["a", "z", "e", "r", "t", "y", "u", "i", "o", "p"]
    private static let letterRow2 = ["q", "s", "d", "f", "g", "h", "j", "k", "l", "m"]
    private static let letterRow3 = ["w", "x", "c", "v", "b", "n", "’"]

    private static let numberRow1 = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]
    private static let numberRow2 = ["-", "/", ":", ";", "(", ")", "€", "&", "@", "\""]
    private static let numberRow3 = [".", ",", "?", "!", "’", "«", "»"]

    private static let symbolRow1 = ["[", "]", "{", "}", "#", "%", "^", "*", "+", "="]
    private static let symbolRow2 = ["_", "\\", "|", "~", "<", ">", "$", "£", "¥", "·"]
    private static let symbolRow3 = [".", ",", "?", "!", "’", "ç", "œ"]

    private var azertyView: some View {
        VStack(spacing: 6) {
            if viewModel.fullAccessBannerVisible {
                fullAccessBannerBar
            } else {
                azertyTopBar
            }

            switch viewModel.azertyPage {
            case .letters:
                keyRow(Self.letterRow1, isLetters: true)
                keyRow(Self.letterRow2, isLetters: true)
                thirdLetterRow
            case .numbers:
                keyRow(Self.numberRow1, isLetters: false)
                keyRow(Self.numberRow2, isLetters: false)
                thirdSymbolRow(keys: Self.numberRow3, toggleLabel: "#+=")
            case .symbols:
                keyRow(Self.symbolRow1, isLetters: false)
                keyRow(Self.symbolRow2, isLetters: false)
                thirdSymbolRow(keys: Self.symbolRow3, toggleLabel: "123")
            }

            azertyBottomBar
        }
    }

    private var azertyTopBar: some View {
        HStack(spacing: 5) {
            ForEach(Self.bretonQuickChars, id: \.self) { token in
                let display = (viewModel.isShifted || viewModel.isCapsLocked)
                    ? token.prefix(1).uppercased() + token.dropFirst()
                    : token
                Button {
                    viewModel.insertBretonQuickCharacter(token)
                } label: {
                    Text(display)
                        .font(KomzTheme.Typography.allo(14, weight: .medium, display: false, relativeTo: .callout))
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(maxWidth: .infinity)
                        .frame(height: 36)
                        .background(keyFillColor.opacity(0.9), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
                .buttonStyle(.plain)
            }

            Button {
                viewModel.handleAzertyMicTap()
            } label: {
                Image(systemName: "mic.fill")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(
                        viewModel.hasFullAccess
                            ? KomzTheme.Colors.textOnSignature
                            : KomzTheme.Colors.textPrimary
                    )
                    .frame(width: 44, height: 36)
                    .background(
                        viewModel.hasFullAccess ? KomzTheme.Colors.signature : actionKeyFillColor,
                        in: RoundedRectangle(cornerRadius: 8, style: .continuous)
                    )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(KeyboardCopy.switchToVoiceA11y(viewModel.language))
        }
        .frame(height: 38)
    }

    private var fullAccessBannerBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "mic.slash.fill")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(KomzTheme.Colors.signature)

            Text(KeyboardCopy.fullAccessBanner(viewModel.language))
                .font(KomzTheme.Typography.allo(11.5, weight: .medium, display: false, relativeTo: .caption2))
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .frame(maxWidth: .infinity, alignment: .leading)

            Button {
                viewModel.openKomzSetup()
            } label: {
                Text(KeyboardCopy.openKomz(viewModel.language))
                    .font(KomzTheme.Typography.allo(12, weight: .semibold, display: false, relativeTo: .caption))
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .padding(.horizontal, 10)
                    .frame(height: 28)
                    .background(KomzTheme.Colors.accent, in: Capsule())
                    .fixedSize(horizontal: true, vertical: false)
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 8)
        .frame(height: 38)
        .background(KomzTheme.Colors.recordingSubtle, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
    }

    private func keyRow(_ keys: [String], isLetters: Bool) -> some View {
        HStack(spacing: 5) {
            ForEach(keys, id: \.self) { key in
                let label = (isLetters && (viewModel.isShifted || viewModel.isCapsLocked))
                    ? key.uppercased()
                    : key
                Button {
                    viewModel.insertCharacter(key)
                } label: {
                    Text(label)
                        .font(.system(size: isLetters ? 20 : 18, weight: .regular))
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(keyFillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                        .shadow(color: Color.black.opacity(colorScheme == .dark ? 0.28 : 0.1), radius: 0.5, x: 0, y: 1)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var thirdLetterRow: some View {
        HStack(spacing: 5) {
            Button {
                viewModel.handleShiftTap()
            } label: {
                Image(systemName: viewModel.isCapsLocked ? "capslock.fill" : (viewModel.isShifted ? "shift.fill" : "shift"))
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(
                        (viewModel.isShifted || viewModel.isCapsLocked)
                            ? KomzTheme.Colors.textOnAccent
                            : KomzTheme.Colors.textPrimary
                    )
                    .frame(width: 44, height: 46)
                    .background(
                        (viewModel.isShifted || viewModel.isCapsLocked)
                            ? KomzTheme.Colors.accent
                            : actionKeyFillColor,
                        in: RoundedRectangle(cornerRadius: 7, style: .continuous)
                    )
            }
            .buttonStyle(.plain)

            ForEach(Self.letterRow3, id: \.self) { key in
                let label = (viewModel.isShifted || viewModel.isCapsLocked) ? key.uppercased() : key
                Button {
                    viewModel.insertCharacter(key)
                } label: {
                    Text(label)
                        .font(.system(size: 20, weight: .regular))
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(keyFillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                        .shadow(color: Color.black.opacity(colorScheme == .dark ? 0.28 : 0.1), radius: 0.5, x: 0, y: 1)
                }
                .buttonStyle(.plain)
            }

            RepeatingBackspaceKey(
                fillColor: actionKeyFillColor,
                accessibilityLabel: KeyboardCopy.deleteA11y(viewModel.language),
                onPressStart: { viewModel.startDeleteRepeat() },
                onPressEnd: { viewModel.stopDeleteRepeat() }
            )
            .frame(width: 44, height: 46)
        }
    }

    private func thirdSymbolRow(keys: [String], toggleLabel: String) -> some View {
        HStack(spacing: 5) {
            Button {
                viewModel.toggleSymbolsPage()
            } label: {
                Text(toggleLabel)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(width: 44, height: 46)
                    .background(actionKeyFillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
            }
            .buttonStyle(.plain)

            ForEach(keys, id: \.self) { key in
                Button {
                    viewModel.insertCharacter(key)
                } label: {
                    Text(key)
                        .font(.system(size: 19, weight: .regular))
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(keyFillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                        .shadow(color: Color.black.opacity(colorScheme == .dark ? 0.28 : 0.1), radius: 0.5, x: 0, y: 1)
                }
                .buttonStyle(.plain)
            }

            RepeatingBackspaceKey(
                fillColor: actionKeyFillColor,
                accessibilityLabel: KeyboardCopy.deleteA11y(viewModel.language),
                onPressStart: { viewModel.startDeleteRepeat() },
                onPressEnd: { viewModel.stopDeleteRepeat() }
            )
            .frame(width: 44, height: 46)
        }
    }

    private var azertyBottomBar: some View {
        HStack(spacing: 5) {
            Button {
                viewModel.toggleNumbersPage()
            } label: {
                Text(viewModel.azertyPage == .letters ? "123" : "ABC")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(width: 50, height: 44)
                    .background(actionKeyFillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
            }
            .buttonStyle(.plain)

            if viewModel.needsInputModeSwitchKey {
                globeKeyButton(width: 44)
            }

            Button {
                viewModel.insertSpace()
            } label: {
                Text(KeyboardCopy.spaceKey(viewModel.language))
                    .font(KomzTheme.Typography.allo(15, weight: .medium, display: false, relativeTo: .callout))
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(maxWidth: .infinity)
                    .frame(height: 44)
                    .background(keyFillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                    .shadow(color: Color.black.opacity(colorScheme == .dark ? 0.28 : 0.1), radius: 0.5, x: 0, y: 1)
            }
            .buttonStyle(.plain)

            returnKeyButton(width: 82)
        }
    }

    // MARK: - Shared Keys

    private func globeKeyButton(width: CGFloat) -> some View {
        Button {
            viewModel.advanceToNextInputMode()
        } label: {
            Image(systemName: "globe")
                .font(.system(size: 18, weight: .medium))
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .frame(width: width, height: 44)
                .background(actionKeyFillColor, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(KeyboardCopy.nextKeyboardA11y(viewModel.language))
    }

    private func returnKeyButton(width: CGFloat) -> some View {
        let isEmphasized = viewModel.returnKeyType == .send || viewModel.returnKeyType == .search || viewModel.returnKeyType == .go
        return Button {
            viewModel.insertReturn()
        } label: {
            Text(viewModel.returnKeyLabel)
                .font(KomzTheme.Typography.allo(14, weight: .semibold, display: false, relativeTo: .footnote))
                .foregroundStyle(isEmphasized ? KomzTheme.Colors.textOnSignature : KomzTheme.Colors.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(width: width, height: 44)
                .background(
                    isEmphasized ? KomzTheme.Colors.signature : actionKeyFillColor,
                    in: RoundedRectangle(cornerRadius: 8, style: .continuous)
                )
        }
        .buttonStyle(.plain)
    }
}

private struct KeyboardMiniWaveformMark: View {
    private let heights: [CGFloat] = [7, 13, 18, 13, 7]

    var body: some View {
        HStack(spacing: 2.5) {
            ForEach(Array(heights.enumerated()), id: \.offset) { _, height in
                Capsule()
                    .fill(KomzTheme.Colors.signature)
                    .frame(width: 2.5, height: height)
            }
        }
        .accessibilityHidden(true)
    }
}

private struct ListeningWaveRings: View {
    let level: CGFloat
    let reduceMotion: Bool

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { context in
            let phase = reduceMotion ? 0.5 : (0.5 + 0.5 * sin(context.date.timeIntervalSinceReferenceDate * 4.0))
            let boost = min(1.0, max(0.0, level)) * 0.14
            ZStack {
                Circle()
                    .fill(KomzTheme.Colors.signature.opacity(0.14))
                    .frame(width: 106, height: 106)
                    .scaleEffect(1.0 + 0.08 * phase + boost)

                Circle()
                    .fill(KomzTheme.Colors.signature.opacity(0.22))
                    .frame(width: 92, height: 92)
                    .scaleEffect(1.0 + 0.05 * (1.0 - phase) + boost * 0.6)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

private struct RepeatingBackspaceKey: View {
    let fillColor: Color
    let accessibilityLabel: String
    let onPressStart: () -> Void
    let onPressEnd: () -> Void

    @State private var isPressed = false

    var body: some View {
        Image(systemName: "delete.left")
            .font(.system(size: 17, weight: .medium))
            .foregroundStyle(KomzTheme.Colors.textPrimary)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(
                fillColor.opacity(isPressed ? 0.7 : 1.0),
                in: RoundedRectangle(cornerRadius: 8, style: .continuous)
            )
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { _ in
                        if !isPressed {
                            isPressed = true
                            onPressStart()
                        }
                    }
                    .onEnded { _ in
                        if isPressed {
                            isPressed = false
                            onPressEnd()
                        }
                    }
            )
            .accessibilityElement()
            .accessibilityAddTraits(.isButton)
            .accessibilityLabel(accessibilityLabel)
            .accessibilityAction {
                onPressStart()
                onPressEnd()
            }
    }
}
