import Foundation

/// Pure spacing formatter for inserting dictated text into an existing text input field.
public enum KeyboardTextSpacing {
    /// Characters after which dictated text should attach directly without inserting a space.
    private static let noLeadingSpaceAfter: Set<Character> = [
        "(", "[", "{", "\"", "“", "‘", "'", "’", "-", "—", "/", "@", "#"
    ]

    /// Leading characters of a transcript that should attach directly to previous text.
    private static let attachingLeadingCharacters: Set<Character> = [
        ",", ".", ")", "]", "}", "…"
    ]

    /// Formats `transcript` for insertion after `documentContextBeforeInput`,
    /// prepending a single space only when appropriate.
    public static func formattedInsertion(
        transcript: String,
        documentContextBeforeInput: String?
    ) -> String {
        let cleaned = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleaned.isEmpty else {
            return ""
        }

        guard let before = documentContextBeforeInput,
              let lastChar = before.last else {
            return cleaned
        }

        if lastChar.isWhitespace || lastChar.isNewline {
            return cleaned
        }

        if noLeadingSpaceAfter.contains(lastChar) {
            return cleaned
        }

        if let firstTranscriptChar = cleaned.first,
           attachingLeadingCharacters.contains(firstTranscriptChar) {
            return cleaned
        }

        return " " + cleaned
    }
}
