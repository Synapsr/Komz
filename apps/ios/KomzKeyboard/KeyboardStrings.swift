import Foundation
import KomzCore

enum KeyboardLanguage: String, Sendable {
    case fr
    case en

    static func resolve(from store: KeyboardBridgeStore) -> KeyboardLanguage {
        if let code = store.readLanguageCode()?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(),
           !code.isEmpty {
            if code.hasPrefix("br") { return .fr }
            if let parsed = KeyboardLanguage(rawValue: code) {
                return parsed
            }
        }
        let preferred = Locale.preferredLanguages.first?.lowercased() ?? "fr"
        if preferred.hasPrefix("fr") || preferred.hasPrefix("br") { return .fr }
        return .en
    }
}

enum KeyboardCopy {
    static func offlineBadge(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Hors ligne"
        case .en: return "Offline"
        }
    }

    static func warmMinutes(_ minutes: Int, _ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "\(minutes) min"
        case .en: return "\(minutes) min"
        }
    }

    static func tapToSpeak(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Toucher pour parler"
        case .en: return "Tap to speak"
        }
    }

    static func starting(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Préparation…"
        case .en: return "Starting…"
        }
    }

    static func listening(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Écoute… Toucher pour terminer"
        case .en: return "Listening… Tap to finish"
        }
    }

    static func transcribing(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Transcription…"
        case .en: return "Transcribing…"
        }
    }

    static func readyInserted(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Texte inséré"
        case .en: return "Text inserted"
        }
    }

    static func noModelHint(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Installez la voix bretonne dans Komz"
        case .en: return "Install the Breton voice in Komz"
        }
    }

    static func fullAccessBanner(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Activez l’accès complet dans Réglages pour dicter hors ligne"
        case .en: return "Enable Full Access in Settings to dictate offline"
        }
    }

    static func openKomz(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Ouvrir Komz"
        case .en: return "Open Komz"
        }
    }

    static func spaceKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "espace"
        case .en: return "space"
        }
    }

    static func returnKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "retour"
        case .en: return "return"
        }
    }

    static func sendKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "envoyer"
        case .en: return "send"
        }
    }

    static func searchKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "rechercher"
        case .en: return "search"
        }
    }

    static func goKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "aller"
        case .en: return "go"
        }
    }

    static func cancelA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Annuler la dictée"
        case .en: return "Cancel dictation"
        }
    }

    static func nextKeyboardA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Clavier suivant"
        case .en: return "Next keyboard"
        }
    }

    static func deleteA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Effacer"
        case .en: return "Delete"
        }
    }

    static func switchToLettersA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Afficher le clavier lettres"
        case .en: return "Show letter keyboard"
        }
    }

    static func switchToVoiceA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Dicter en breton"
        case .en: return "Dictate in Breton"
        }
    }
}
