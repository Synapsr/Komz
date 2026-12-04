#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const TOKENS_PATH = path.join(DESIGN_DIR, 'tokens.json');
const STRINGS_DIR = path.join(DESIGN_DIR, 'strings');
const GENERATED_DIR = path.join(DESIGN_DIR, 'generated');

const SOURCE_LANG = 'fr';
const INTEGER_PLACEHOLDERS = new Set(['count', 'percent']);
// CLDR required plural categories for locales whose Android Lint PluralsDetector
// expects explicit items beyond one/other (avoids MissingQuantity lint errors).
const ANDROID_PLURAL_QUANTITIES_BY_LANG = {
  br: ['one', 'two', 'few', 'many', 'other'],
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function toCamelCase(name) {
  return name.replace(/-([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

function toPascalCase(name) {
  const camel = toCamelCase(name);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

function parsePx(value) {
  if (typeof value === 'number') return value;
  const match = String(value).match(/^(-?\d+(?:\.\d+)?)px$/);
  if (!match) throw new Error(`Expected px dimension, got: ${value}`);
  return Number(match[1]);
}

function parseMs(value) {
  const match = String(value).match(/^(\d+(?:\.\d+)?)ms$/);
  if (!match) throw new Error(`Expected ms duration, got: ${value}`);
  return Number(match[1]);
}

function parseEm(value) {
  const match = String(value).match(/^(-?\d+(?:\.\d+)?)em$/);
  if (!match) throw new Error(`Expected em value, got: ${value}`);
  return Number(match[1]);
}

/**
 * Parse #RRGGBB or #RRGGBBAA into { r, g, b, a, rgbHex, argbHex }.
 */
function parseHexColor(hex) {
  const raw = hex.replace(/^#/, '').toUpperCase();
  if (raw.length !== 6 && raw.length !== 8) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  const aByte = raw.length === 8 ? parseInt(raw.slice(6, 8), 16) : 255;
  const a = Number((aByte / 255).toFixed(4));
  const rgbHex = raw.slice(0, 6);
  const aHex = aByte.toString(16).padStart(2, '0').toUpperCase();
  const argbHex = `${aHex}${rgbHex}`;
  return { r, g, b, a, aByte, rgbHex, argbHex };
}

function formatShadowCss(shadow, colorOverride) {
  const c = parseHexColor(colorOverride ?? shadow.color);
  const colorStr =
    c.aByte === 255
      ? `#${c.rgbHex}`
      : `rgba(${c.r}, ${c.g}, ${c.b}, ${Number((c.aByte / 255).toFixed(2))})`;
  return `${shadow.offsetX} ${shadow.offsetY} ${shadow.blur} ${shadow.spread} ${colorStr}`;
}

function formatCssColor(hex) {
  const c = parseHexColor(hex);
  if (c.aByte === 255) return `#${c.rgbHex}`;
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Number((c.aByte / 255).toFixed(2))})`;
}

function extractPlaceholders(text) {
  const names = [];
  const regex = /\{([a-zA-Z0-9_]+)\}/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    if (!names.includes(m[1])) names.push(m[1]);
  }
  return names;
}

function extractEntryPlaceholders(entry) {
  if (typeof entry === 'string') return extractPlaceholders(entry);
  const combined = [];
  for (const variant of Object.values(entry)) {
    for (const p of extractPlaceholders(variant)) {
      if (!combined.includes(p)) combined.push(p);
    }
  }
  return combined;
}

function formatForIos(text, orderedPlaceholders) {
  if (orderedPlaceholders.length === 0) return text;
  const usePositional = orderedPlaceholders.length > 1;
  let out = text.replace(/%/g, '%%');
  out = out.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name) => {
    const idx = orderedPlaceholders.indexOf(name);
    if (idx === -1) throw new Error(`Unknown placeholder {${name}} in "${text}"`);
    const spec = INTEGER_PLACEHOLDERS.has(name) ? 'lld' : '@';
    return usePositional ? `%${idx + 1}$${spec}` : `%${spec}`;
  });
  return out;
}

function escapeAndroidXml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '\\"')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n');
}

function formatForAndroid(text, orderedPlaceholders) {
  let out = text;
  if (orderedPlaceholders.length > 0) {
    out = out.replace(/%/g, '%%');
    out = out.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name) => {
      const idx = orderedPlaceholders.indexOf(name);
      if (idx === -1) throw new Error(`Unknown placeholder {${name}} in "${text}"`);
      const spec = INTEGER_PLACEHOLDERS.has(name) ? 'd' : 's';
      return `%${idx + 1}$${spec}`;
    });
  }
  return escapeAndroidXml(out);
}

function androidKey(key) {
  return key.replace(/\./g, '_');
}

function getColors(tokens, mode) {
  const entries = {};
  for (const [k, v] of Object.entries(tokens.color[mode])) {
    if (k.startsWith('$')) continue;
    entries[k] = v.$value;
  }
  return entries;
}

function getBrandColors(tokens) {
  const entries = {};
  for (const [k, v] of Object.entries(tokens.color.brand)) {
    if (k.startsWith('$')) continue;
    entries[k] = v.$value;
  }
  return entries;
}

function getDimensionGroup(group) {
  const entries = {};
  for (const [k, v] of Object.entries(group)) {
    if (k.startsWith('$')) continue;
    entries[k] = parsePx(v.$value);
  }
  return entries;
}

function getTypographyScale(tokens) {
  const entries = {};
  for (const [k, v] of Object.entries(tokens.typography.scale)) {
    if (k.startsWith('$')) continue;
    entries[k] = {
      fontSize: parsePx(v.$value.fontSize),
      lineHeight: parsePx(v.$value.lineHeight),
      fontWeight: v.$value.fontWeight,
      letterSpacingEm: parseEm(v.$value.letterSpacing),
      iosTextStyle: v.$extensions?.komz?.iosTextStyle ?? 'body',
      androidStyle: v.$extensions?.komz?.androidStyle ?? 'bodyLarge',
    };
  }
  return entries;
}

function getDurations(tokens) {
  const entries = {};
  for (const [k, v] of Object.entries(tokens.motion.duration)) {
    if (k.startsWith('$')) continue;
    entries[k] = parseMs(v.$value);
  }
  return entries;
}

function getEasings(tokens) {
  const entries = {};
  for (const [k, v] of Object.entries(tokens.motion.easing)) {
    if (k.startsWith('$')) continue;
    entries[k] = v.$value;
  }
  return entries;
}

// ============================================================================
// 1. iOS: KomzTheme.swift
// ============================================================================
function generateIosTheme(tokens) {
  const light = getColors(tokens, 'light');
  const dark = getColors(tokens, 'dark');
  const brand = getBrandColors(tokens);
  const spacing = getDimensionGroup(tokens.spacing);
  const radius = getDimensionGroup(tokens.radius);
  const sizes = getDimensionGroup(tokens.size);
  const typo = getTypographyScale(tokens);
  const durations = getDurations(tokens);

  const swiftWeight = (w) => {
    if (w >= 700) return '.bold';
    if (w >= 600) return '.semibold';
    if (w >= 500) return '.medium';
    return '.regular';
  };

  const colorLines = Object.keys(light).map((k) => {
    const l = parseHexColor(light[k]);
    const d = parseHexColor(dark[k]);
    const prop = toCamelCase(k);
    if (l.aByte === 255 && d.aByte === 255) {
      return `        public static let ${prop} = KomzTheme.adaptiveColor(light: 0x${l.rgbHex}, dark: 0x${d.rgbHex})`;
    }
    return `        public static let ${prop} = KomzTheme.adaptiveColor(light: 0x${l.rgbHex}, lightAlpha: ${l.a}, dark: 0x${d.rgbHex}, darkAlpha: ${d.a})`;
  });

  const brandLines = Object.keys(brand).map((step) => {
    const c = parseHexColor(brand[step]);
    return `        public static let brand${step} = KomzTheme.fixedColor(hex: 0x${c.rgbHex})`;
  });

  const spacingLines = Object.entries(spacing).map(
    ([k, px]) => `        public static let space${k}: CGFloat = ${px}`
  );

  const radiusLines = Object.entries(radius).map(
    ([k, px]) => `        public static let ${toCamelCase(k)}: CGFloat = ${px}`
  );

  const sizeLines = Object.entries(sizes).map(
    ([k, px]) => `        public static let ${toCamelCase(k)}: CGFloat = ${px}`
  );

  const typoLines = Object.entries(typo).map(([k, t]) => {
    const weight = swiftWeight(t.fontWeight);
    const isDisplay = t.fontSize >= 24 ? 'true' : 'false';
    return `        public static let ${toCamelCase(k)}: Font = KomzTheme.Typography.allo(${t.fontSize}, weight: ${weight}, display: ${isDisplay}, relativeTo: .${t.iosTextStyle})`;
  });

  const motionLines = Object.entries(durations).map(
    ([k, ms]) => `        public static let ${toCamelCase(k)}: Double = ${(ms / 1000).toFixed(3)}`
  );

  return `// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json
// Regenerate with: pnpm --dir design build

import CoreText
import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

public enum KomzTheme {
    public enum Colors {
${colorLines.join('\n')}

        // Brand / signature scale (Breton sea-glass #0F766E anchor)
${brandLines.join('\n')}
    }

    public enum Typography {
        // Uses bundled Allo (Round 0, OFL-1.1) when registered, falling back
        // gracefully to native system fonts. All styles scale with Dynamic Type.
${typoLines.join('\n')}
        public static let timer: Font = KomzTheme.Typography.allo(28, weight: .semibold, display: true, relativeTo: .title2).monospacedDigit()

        /// Register bundled AlloRound0.woff2 once per process (if present in Bundle.main).
        @discardableResult
        public static func registerFonts() -> Bool {
            fontsRegistered
        }

        public static func allo(
            _ size: CGFloat,
            weight: Font.Weight = .regular,
            display: Bool = false,
            relativeTo style: Font.TextStyle
        ) -> Font {
            if registerFonts() {
                let cut: String
                switch weight {
                case .medium: cut = "Medium"
                case .semibold: cut = "SemiBold"
                case .bold, .heavy, .black: cut = "Bold"
                default: cut = "Regular"
                }
                return Font.custom("AlloVariable-\\(display ? "Display" : "")\\(cut)", size: size, relativeTo: style)
            }
            return .system(style, design: .default).weight(weight)
        }

        private static let fontsRegistered: Bool = {
            guard let url = Bundle.main.url(forResource: "AlloRound0", withExtension: "woff2") else {
                return false
            }
            return CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }()
    }

    public enum Tracking {
        public static let display: CGFloat = -1.12
        public static let title: CGFloat = -0.67
        public static let headline: CGFloat = -0.27
        public static let transcript: CGFloat = -0.16
        public static let timer: CGFloat = -0.84
    }

    public enum Spacing {
${spacingLines.join('\n')}
    }

    public enum Radius {
${radiusLines.join('\n')}
    }

    public enum Sizes {
${sizeLines.join('\n')}
    }

    public enum Motion {
        // Duration constants in seconds. Respect @Environment(\\.accessibilityReduceMotion).
${motionLines.join('\n')}
    }

    private static func fixedColor(hex: UInt32, alpha: Double = 1.0) -> Color {
        Color(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: alpha
        )
    }

    private static func adaptiveColor(
        light: UInt32,
        lightAlpha: Double = 1.0,
        dark: UInt32,
        darkAlpha: Double = 1.0
    ) -> Color {
        #if canImport(UIKit)
        return Color(uiColor: UIColor { traits in
            let isDark = traits.userInterfaceStyle == .dark
            let hex = isDark ? dark : light
            let alpha = isDark ? darkAlpha : lightAlpha
            return UIColor(
                red: CGFloat((hex >> 16) & 0xFF) / 255.0,
                green: CGFloat((hex >> 8) & 0xFF) / 255.0,
                blue: CGFloat(hex & 0xFF) / 255.0,
                alpha: CGFloat(alpha)
            )
        })
        #elseif canImport(AppKit)
        return Color(nsColor: NSColor(name: nil) { appearance in
            let isDark = appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
            let hex = isDark ? dark : light
            let alpha = isDark ? darkAlpha : lightAlpha
            return NSColor(
                srgbRed: CGFloat((hex >> 16) & 0xFF) / 255.0,
                green: CGFloat((hex >> 8) & 0xFF) / 255.0,
                blue: CGFloat(hex & 0xFF) / 255.0,
                alpha: CGFloat(alpha)
            )
        })
        #else
        return fixedColor(hex: light, alpha: lightAlpha)
        #endif
    }
}
`;
}

// ============================================================================
// 2. iOS: Localizable.xcstrings
// ============================================================================
function generateIosStrings(stringsByLang) {
  const sourceStrings = stringsByLang[SOURCE_LANG];
  const langs = Object.keys(stringsByLang).sort((a, b) =>
    a === SOURCE_LANG ? -1 : b === SOURCE_LANG ? 1 : a.localeCompare(b)
  );
  const keys = Object.keys(sourceStrings).sort();

  const catalog = {
    sourceLanguage: SOURCE_LANG,
    strings: {},
    version: '1.0',
  };

  for (const key of keys) {
    const sourceEntry = sourceStrings[key];
    const orderedPlaceholders = extractEntryPlaceholders(sourceEntry);
    const localizations = {};

    for (const lang of langs) {
      const entry = stringsByLang[lang][key];
      if (typeof entry === 'string') {
        localizations[lang] = {
          stringUnit: {
            state: 'translated',
            value: formatForIos(entry, orderedPlaceholders),
          },
        };
      } else {
        const plural = {};
        for (const [qty, val] of Object.entries(entry)) {
          plural[qty] = {
            stringUnit: {
              state: 'translated',
              value: formatForIos(val, orderedPlaceholders),
            },
          };
        }
        localizations[lang] = {
          variations: {
            plural,
          },
        };
      }
    }

    catalog.strings[key] = {
      extractionState: 'manual',
      localizations,
    };
  }

  return `${JSON.stringify(catalog, null, 2)}\n`;
}

// ============================================================================
// 3. Android: KomzTheme.kt
// ============================================================================
function generateAndroidTheme(tokens) {
  const light = getColors(tokens, 'light');
  const dark = getColors(tokens, 'dark');
  const spacing = getDimensionGroup(tokens.spacing);
  const radius = getDimensionGroup(tokens.radius);
  const sizes = getDimensionGroup(tokens.size);
  const typo = getTypographyScale(tokens);
  const durations = getDurations(tokens);

  const ktColor = (hex) => `Color(0x${parseHexColor(hex).argbHex})`;
  const ktWeight = (w) => {
    if (w >= 700) return 'FontWeight.Bold';
    if (w >= 600) return 'FontWeight.SemiBold';
    if (w >= 500) return 'FontWeight.Medium';
    return 'FontWeight.Normal';
  };

  const makeExtraColors = (c) => `KomzExtraColors(
    recording = ${ktColor(c.recording)},
    recordingHover = ${ktColor(c['recording-hover'])},
    recordingSubtle = ${ktColor(c['recording-subtle'])},
    onRecording = ${ktColor(c['text-on-recording'])},
    onRecordingSubtle = ${ktColor(c['text-on-recording-subtle'])},
    success = ${ktColor(c.success)},
    successSubtle = ${ktColor(c['success-subtle'])},
    onSuccess = ${ktColor(c['text-on-success'])},
    onSuccessSubtle = ${ktColor(c['text-on-success-subtle'])},
    warning = ${ktColor(c.warning)},
    warningSubtle = ${ktColor(c['warning-subtle'])},
    onWarning = ${ktColor(c['text-on-warning'])},
    onWarningSubtle = ${ktColor(c['text-on-warning-subtle'])},
    focusRing = ${ktColor(c['focus-ring'])},
    meterInactive = ${ktColor(c['meter-inactive'])},
    meterActive = ${ktColor(c['meter-active'])},
    meterPeak = ${ktColor(c['meter-peak'])},
    border = ${ktColor(c.border)},
    borderStrong = ${ktColor(c['border-strong'])},
    controlBorder = ${ktColor(c['control-border'])},
    accentHover = ${ktColor(c['accent-hover'])},
    surfacePressed = ${ktColor(c['surface-pressed'])},
    signature = ${ktColor(c.signature)},
    signatureMid = ${ktColor(c['signature-mid'])},
    signatureMist = ${ktColor(c['signature-mist'])},
    signatureSand = ${ktColor(c['signature-sand'])},
    onSignature = ${ktColor(c['text-on-signature'])},
    recordingDot = ${ktColor(c['recording-dot'])},
)`;

  const spacingLines = Object.entries(spacing).map(
    ([k, px]) => `    val space${k}: Dp = ${px}.dp`
  );

  const radiusLines = Object.entries(radius).map(
    ([k, px]) => `    val radius${toPascalCase(k)}: Dp = ${px}.dp`
  );

  const sizeLines = Object.entries(sizes).map(
    ([k, px]) => `    val ${toCamelCase(k)}: Dp = ${px}.dp`
  );

  const durationLines = Object.entries(durations).map(
    ([k, ms]) => `    const val duration${toPascalCase(k)}Ms: Int = ${ms}`
  );

  const ktSp = (n) => {
    const formatted = n.toFixed(2);
    return n < 0 ? `(${formatted}).sp` : `${formatted}.sp`;
  };

  const textStyle = (t) => `TextStyle(
        fontFamily = fontFamily,
        fontWeight = ${ktWeight(t.fontWeight)},
        fontSize = ${t.fontSize}.sp,
        lineHeight = ${t.lineHeight}.sp,
        letterSpacing = ${ktSp(t.letterSpacingEm * t.fontSize)},
    )`;

  return `// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json
// Regenerate with: pnpm --dir design build

package io.synapsr.komz.design

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Immutable
data class KomzExtraColors(
    val recording: Color,
    val recordingHover: Color,
    val recordingSubtle: Color,
    val onRecording: Color,
    val onRecordingSubtle: Color,
    val success: Color,
    val successSubtle: Color,
    val onSuccess: Color,
    val onSuccessSubtle: Color,
    val warning: Color,
    val warningSubtle: Color,
    val onWarning: Color,
    val onWarningSubtle: Color,
    val focusRing: Color,
    val meterInactive: Color,
    val meterActive: Color,
    val meterPeak: Color,
    val border: Color,
    val borderStrong: Color,
    val controlBorder: Color,
    val accentHover: Color,
    val surfacePressed: Color,
    val signature: Color,
    val signatureMid: Color,
    val signatureMist: Color,
    val signatureSand: Color,
    val onSignature: Color,
    val recordingDot: Color,
)

val KomzLightExtraColors = ${makeExtraColors(light)}

val KomzDarkExtraColors = ${makeExtraColors(dark)}

val LocalKomzColors = staticCompositionLocalOf { KomzLightExtraColors }

val KomzLightColorScheme: ColorScheme = lightColorScheme(
    primary = ${ktColor(light.accent)},
    onPrimary = ${ktColor(light['text-on-accent'])},
    primaryContainer = ${ktColor(light['accent-subtle'])},
    onPrimaryContainer = ${ktColor(light['text-on-accent-subtle'])},
    secondary = ${ktColor(light['text-secondary'])},
    onSecondary = ${ktColor(light.surface)},
    secondaryContainer = ${ktColor(light['surface-variant'])},
    onSecondaryContainer = ${ktColor(light['text-primary'])},
    background = ${ktColor(light.background)},
    onBackground = ${ktColor(light['text-primary'])},
    surface = ${ktColor(light.surface)},
    onSurface = ${ktColor(light['text-primary'])},
    surfaceVariant = ${ktColor(light['surface-variant'])},
    onSurfaceVariant = ${ktColor(light['text-secondary'])},
    outline = ${ktColor(light['control-border'])},
    outlineVariant = ${ktColor(light.border)},
    error = ${ktColor(light.danger)},
    onError = ${ktColor(light['text-on-danger'])},
    errorContainer = ${ktColor(light['danger-subtle'])},
    onErrorContainer = ${ktColor(light['text-on-danger-subtle'])},
    scrim = ${ktColor(light.scrim)},
)

val KomzDarkColorScheme: ColorScheme = darkColorScheme(
    primary = ${ktColor(dark.accent)},
    onPrimary = ${ktColor(dark['text-on-accent'])},
    primaryContainer = ${ktColor(dark['accent-subtle'])},
    onPrimaryContainer = ${ktColor(dark['text-on-accent-subtle'])},
    secondary = ${ktColor(dark['text-secondary'])},
    onSecondary = ${ktColor(dark.surface)},
    secondaryContainer = ${ktColor(dark['surface-variant'])},
    onSecondaryContainer = ${ktColor(dark['text-primary'])},
    background = ${ktColor(dark.background)},
    onBackground = ${ktColor(dark['text-primary'])},
    surface = ${ktColor(dark.surface)},
    onSurface = ${ktColor(dark['text-primary'])},
    surfaceVariant = ${ktColor(dark['surface-variant'])},
    onSurfaceVariant = ${ktColor(dark['text-secondary'])},
    outline = ${ktColor(dark['control-border'])},
    outlineVariant = ${ktColor(dark.border)},
    error = ${ktColor(dark.danger)},
    onError = ${ktColor(dark['text-on-danger'])},
    errorContainer = ${ktColor(dark['danger-subtle'])},
    onErrorContainer = ${ktColor(dark['text-on-danger-subtle'])},
    scrim = ${ktColor(dark.scrim)},
)

fun komzTypography(fontFamily: FontFamily = FontFamily.Default): Typography = Typography(
    displaySmall = ${textStyle(typo.display)},
    headlineLarge = ${textStyle(typo.display)},
    titleLarge = ${textStyle(typo.title)},
    titleMedium = ${textStyle(typo.headline)},
    bodyLarge = ${textStyle(typo.body)},
    bodyMedium = ${textStyle(typo.callout)},
    bodySmall = ${textStyle(typo.caption)},
    labelLarge = ${textStyle(typo.callout)},
    labelMedium = ${textStyle(typo.caption)},
)

val KomzTypography: Typography = komzTypography()

val KomzShapes = Shapes(
    small = RoundedCornerShape(${radius.sm}.dp),
    medium = RoundedCornerShape(${radius.md}.dp),
    large = RoundedCornerShape(${radius.lg}.dp),
    extraLarge = RoundedCornerShape(${radius.xl}.dp),
)

object Dimens {
    // 4-dp spacing scale
${spacingLines.join('\n')}

    // Corner radii
${radiusLines.join('\n')}

    // Component sizes
${sizeLines.join('\n')}

    // Motion durations
${durationLines.join('\n')}
}

object KomzThemeTokens {
    val colors: KomzExtraColors
        @Composable
        @ReadOnlyComposable
        get() = LocalKomzColors.current
}

/**
 * Komz Material 3 theme (v2 monochrome + Breton sea-glass signature).
 * Dynamic color (Material You) is intentionally OFF so Komz preserves its
 * monochrome clarity and verified WCAG AA contrast.
 * Pass a FontFamily loaded from design/fonts/allo_round0.ttf when bundled.
 */
@Composable
fun KomzTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    fontFamily: FontFamily = FontFamily.Default,
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) KomzDarkColorScheme else KomzLightColorScheme
    val extraColors = if (darkTheme) KomzDarkExtraColors else KomzLightExtraColors
    val typography = if (fontFamily === FontFamily.Default) KomzTypography else komzTypography(fontFamily)

    CompositionLocalProvider(LocalKomzColors provides extraColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = typography,
            shapes = KomzShapes,
            content = content,
        )
    }
}
`;
}

// ============================================================================
// 4. Android: res/values/strings.xml & res/values-<lang>/strings.xml
// ============================================================================
function generateAndroidStringsXml(stringsForLang, sourceStrings, lang = SOURCE_LANG) {
  const keys = Object.keys(sourceStrings).sort();
  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<!-- GENERATED FILE — DO NOT EDIT DIRECTLY. Source: design/strings/*.json -->',
    '<resources>',
  ];

  for (const key of keys) {
    const resName = androidKey(key);
    const sourceEntry = sourceStrings[key];
    const entry = stringsForLang[key];
    const orderedPlaceholders = extractEntryPlaceholders(sourceEntry);

    if (typeof entry === 'string') {
      const formatted = formatForAndroid(entry, orderedPlaceholders);
      const needsFormattedFalse = orderedPlaceholders.length === 0 && entry.includes('%');
      const attr = needsFormattedFalse ? ' formatted="false"' : '';
      lines.push(`    <string name="${resName}"${attr}>${formatted}</string>`);
    } else {
      lines.push(`    <plurals name="${resName}">`);
      const requiredQuantities = ANDROID_PLURAL_QUANTITIES_BY_LANG[lang];
      const pluralEntries = requiredQuantities
        ? requiredQuantities.map((qty) => [qty, entry[qty] ?? entry.other])
        : Object.entries(entry);
      for (const [qty, val] of pluralEntries) {
        const formatted = formatForAndroid(val, orderedPlaceholders);
        lines.push(`        <item quantity="${qty}">${formatted}</item>`);
      }
      lines.push('    </plurals>');
    }
  }

  lines.push('</resources>');
  return `${lines.join('\n')}\n`;
}

// ============================================================================
// 5. Web: tokens.css
// ============================================================================
function generateWebCss(tokens) {
  const light = getColors(tokens, 'light');
  const dark = getColors(tokens, 'dark');
  const brand = getBrandColors(tokens);
  const spacing = getDimensionGroup(tokens.spacing);
  const radius = getDimensionGroup(tokens.radius);
  const sizes = getDimensionGroup(tokens.size);
  const typo = getTypographyScale(tokens);
  const durations = getDurations(tokens);
  const easings = getEasings(tokens);

  const fontSans = tokens.typography.fontFamily.sans.$value
    .map((f) => (f.includes(' ') ? `"${f}"` : f))
    .join(', ');
  const fontMono = tokens.typography.fontFamily.mono.$value
    .map((f) => (f.includes(' ') ? `"${f}"` : f))
    .join(', ');

  const lightVars = Object.entries(light).map(
    ([k, v]) => `  --komz-color-${k}: ${formatCssColor(v)};`
  );
  const darkVars = Object.entries(dark).map(
    ([k, v]) => `  --komz-color-${k}: ${formatCssColor(v)};`
  );
  const brandVars = Object.entries(brand).map(
    ([k, v]) => `  --komz-brand-${k}: ${formatCssColor(v)};`
  );
  const lightShadows = Object.entries(tokens.elevation).map(
    ([k, v]) => `  --komz-shadow-${k}: ${formatShadowCss(v.$value)};`
  );
  const darkShadows = Object.entries(tokens.elevation).map(
    ([k, v]) =>
      `  --komz-shadow-${k}: ${formatShadowCss(v.$value, v.$extensions?.komz?.darkColor)};`
  );
  const spacingVars = Object.entries(spacing).map(
    ([k, px]) => `  --komz-space-${k}: ${px}px;`
  );
  const radiusVars = Object.entries(radius).map(
    ([k, px]) => `  --komz-radius-${k}: ${px}px;`
  );
  const sizeVars = Object.entries(sizes).map(
    ([k, px]) => `  --komz-size-${k}: ${px}px;`
  );
  const typoVars = Object.entries(typo).flatMap(([k, t]) => [
    `  --komz-text-${k}-size: ${(t.fontSize / 16).toFixed(4).replace(/\.?0+$/, '')}rem;`,
    `  --komz-text-${k}-line-height: ${(t.lineHeight / 16).toFixed(4).replace(/\.?0+$/, '')}rem;`,
    `  --komz-text-${k}-weight: ${t.fontWeight};`,
    `  --komz-text-${k}-tracking: ${t.letterSpacingEm}em;`,
  ]);
  const durationVars = Object.entries(durations).map(
    ([k, ms]) => `  --komz-duration-${k}: ${ms}ms;`
  );
  const easingVars = Object.entries(easings).map(
    ([k, arr]) => `  --komz-easing-${k}: cubic-bezier(${arr.join(', ')});`
  );

  return `/* GENERATED FILE — DO NOT EDIT DIRECTLY.
 * Source: design/tokens.json
 * Regenerate with: pnpm --dir design build
 */

@font-face {
  font-family: "Allo";
  src: url("../../fonts/AlloRound0.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

:root {
  color-scheme: light dark;

  /* Font families (Allo Round 0, OFL-1.1, with native system fallback) */
  --komz-font-sans: ${fontSans};
  --komz-font-mono: ${fontMono};

  /* Signature atmospheric gradient (Breton sea-glass -> aqua -> warm sand) */
  --komz-gradient-signature: radial-gradient(circle at 82% 18%, rgba(246, 222, 192, 0.92) 0%, rgba(155, 231, 218, 0.45) 45%, transparent 72%), linear-gradient(135deg, #0B4F4C 0%, #118A80 52%, #5FD4C4 100%);

  /* Type scale (rem units scale with browser zoom and user font size) */
${typoVars.join('\n')}

  /* Spacing scale (4px base) */
${spacingVars.join('\n')}

  /* Corner radii */
${radiusVars.join('\n')}

  /* Component sizes */
${sizeVars.join('\n')}

  /* Motion */
${durationVars.join('\n')}
${easingVars.join('\n')}

  /* Brand scale */
${brandVars.join('\n')}

  /* Light theme colors (default) */
${lightVars.join('\n')}

  /* Light theme shadows */
${lightShadows.join('\n')}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${darkVars.map((l) => `  ${l}`).join('\n')}

${darkShadows.map((l) => `  ${l}`).join('\n')}
  }
}

[data-theme="light"] {
  color-scheme: light;
${lightVars.join('\n')}

${lightShadows.join('\n')}
}

[data-theme="dark"] {
  color-scheme: dark;
${darkVars.join('\n')}

${darkShadows.join('\n')}
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --komz-duration-fast: 0ms;
    --komz-duration-normal: 0ms;
    --komz-duration-slow: 0ms;
    --komz-duration-pulse: 0ms;
  }
}
`;
}

// ============================================================================
// 6. Web: tokens.ts
// ============================================================================
function generateWebTs(tokens, sourceStrings) {
  const light = getColors(tokens, 'light');
  const dark = getColors(tokens, 'dark');
  const brand = getBrandColors(tokens);
  const spacing = getDimensionGroup(tokens.spacing);
  const radius = getDimensionGroup(tokens.radius);
  const sizes = getDimensionGroup(tokens.size);
  const typo = getTypographyScale(tokens);
  const durations = getDurations(tokens);
  const easings = getEasings(tokens);
  const stringKeys = Object.keys(sourceStrings).sort();

  const elevation = {};
  for (const [k, v] of Object.entries(tokens.elevation)) {
    elevation[k] = {
      dp: v.$extensions?.komz?.dp ?? 0,
      light: formatShadowCss(v.$value),
      dark: formatShadowCss(v.$value, v.$extensions?.komz?.darkColor),
    };
  }

  return `// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json & design/strings/*.json
// Regenerate with: pnpm --dir design build

export type KomzThemeMode = 'light' | 'dark';

export const komzBrandColors = ${JSON.stringify(brand, null, 2)} as const;

export const komzColors = {
  light: ${JSON.stringify(light, null, 2)},
  dark: ${JSON.stringify(dark, null, 2)},
} as const;

export type KomzColorToken = keyof typeof komzColors.light;

export const komzSpacing = ${JSON.stringify(spacing, null, 2)} as const;

export const komzRadii = ${JSON.stringify(radius, null, 2)} as const;

export const komzSizes = ${JSON.stringify(sizes, null, 2)} as const;

export const komzTypography = {
  fontFamily: {
    sans: ${JSON.stringify(tokens.typography.fontFamily.sans.$value)},
    mono: ${JSON.stringify(tokens.typography.fontFamily.mono.$value)},
  },
  scale: ${JSON.stringify(
    Object.fromEntries(
      Object.entries(typo).map(([k, t]) => [
        k,
        {
          fontSizePx: t.fontSize,
          lineHeightPx: t.lineHeight,
          fontWeight: t.fontWeight,
          letterSpacingEm: t.letterSpacingEm,
        },
      ])
    ),
    null,
    2
  )},
} as const;

export const komzElevation = ${JSON.stringify(elevation, null, 2)} as const;

export const komzMotion = {
  durationMs: ${JSON.stringify(durations, null, 2)},
  easing: ${JSON.stringify(easings, null, 2)},
  reducedMotion: ${JSON.stringify(tokens.motion.reducedMotion.$value)},
} as const;

export const komzTokens = {
  brand: komzBrandColors,
  colors: komzColors,
  spacing: komzSpacing,
  radii: komzRadii,
  sizes: komzSizes,
  typography: komzTypography,
  elevation: komzElevation,
  motion: komzMotion,
} as const;

export type KomzStringKey =
${stringKeys.map((k) => `  | ${JSON.stringify(k)}`).join('\n')};
`;
}

// ============================================================================
// 7. Web: i18n/<lang>.json
// ============================================================================
function generateWebStrings(stringsForLang) {
  const sorted = {};
  for (const key of Object.keys(stringsForLang).sort()) {
    sorted[key] = stringsForLang[key];
  }
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

// ============================================================================
// Main runner
// ============================================================================
export function buildAllOutputs() {
  const tokens = readJson(TOKENS_PATH);
  const langFiles = fs
    .readdirSync(STRINGS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const stringsByLang = {};
  for (const file of langFiles) {
    const lang = path.basename(file, '.json');
    stringsByLang[lang] = readJson(path.join(STRINGS_DIR, file));
  }

  if (!stringsByLang[SOURCE_LANG]) {
    throw new Error(`Missing source language file: design/strings/${SOURCE_LANG}.json`);
  }

  const outputs = new Map();
  outputs.set(path.join(GENERATED_DIR, 'ios/KomzTheme.swift'), generateIosTheme(tokens));
  outputs.set(
    path.join(GENERATED_DIR, 'ios/Localizable.xcstrings'),
    generateIosStrings(stringsByLang)
  );
  outputs.set(path.join(GENERATED_DIR, 'android/KomzTheme.kt'), generateAndroidTheme(tokens));

  for (const [lang, dict] of Object.entries(stringsByLang)) {
    const androidDir = lang === SOURCE_LANG ? 'values' : `values-${lang}`;
    outputs.set(
      path.join(GENERATED_DIR, `android/res/${androidDir}/strings.xml`),
      generateAndroidStringsXml(dict, stringsByLang[SOURCE_LANG], lang)
    );
    outputs.set(
      path.join(GENERATED_DIR, `web/i18n/${lang}.json`),
      generateWebStrings(dict)
    );
  }

  outputs.set(path.join(GENERATED_DIR, 'web/tokens.css'), generateWebCss(tokens));
  outputs.set(
    path.join(GENERATED_DIR, 'web/tokens.ts'),
    generateWebTs(tokens, stringsByLang[SOURCE_LANG])
  );

  return outputs;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check');
  const outputs = buildAllOutputs();
  const stale = [];

  for (const [filePath, content] of outputs.entries()) {
    const rel = path.relative(DESIGN_DIR, filePath);
    if (checkOnly) {
      if (!fs.existsSync(filePath) || fs.readFileSync(filePath, 'utf8') !== content) {
        stale.push(rel);
      }
    } else {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Generated ${rel}`);
    }
  }

  if (checkOnly) {
    if (stale.length > 0) {
      console.error('Generated files are out of date. Run `pnpm --dir design build`:');
      for (const f of stale) console.error(`  - ${f}`);
      process.exit(1);
    }
    console.log(`All ${outputs.size} generated files are up to date.`);
  }
}
