import Foundation
import KomzCore

enum KeyboardLanguage: String, Sendable {
    case fr
    case br
    case en

    static func resolve(from store: KeyboardBridgeStore) -> KeyboardLanguage {
        if let code = store.readLanguageCode(),
           let parsed = KeyboardLanguage(rawValue: code.lowercased()) {
            return parsed
        }
        let preferred = Locale.preferredLanguages.first?.lowercased() ?? "fr"
        if preferred.hasPrefix("br") { return .br }
        if preferred.hasPrefix("en") { return .en }
        return .fr
    }
}

enum KeyboardCopy {
    static func offlineBadge(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Hors ligne"
        case .br: return "Ezlinenn"
        case .en: return "Offline"
        }
    }

    static func warmMinutes(_ minutes: Int, _ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "\(minutes) min"
        case .br: return "\(minutes) mun"
        case .en: return "\(minutes) min"
        }
    }

    static func tapToSpeak(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Toucher pour parler"
        case .br: return "Pouezit evit komz"
        case .en: return "Tap to speak"
        }
    }

    static func starting(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Préparation…"
        case .br: return "O prientiñ…"
        case .en: return "Starting…"
        }
    }

    static func listening(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Écoute… Toucher pour terminer"
        case .br: return "O selaou… Pouezit evit echuiñ"
        case .en: return "Listening… Tap to finish"
        }
    }

    static func transcribing(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Transcription…"
        case .br: return "O treuzskrivañ…"
        case .en: return "Transcribing…"
        }
    }

    static func readyInserted(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Texte inséré"
        case .br: return "Testenn enlakaet"
        case .en: return "Text inserted"
        }
    }

    static func noModelHint(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Installez la voix bretonne dans Komz"
        case .br: return "Staliit ar vouezh vrezhonek e Komz"
        case .en: return "Install the Breton voice in Komz"
        }
    }

    static func fullAccessBanner(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Activez l’accès complet dans Réglages pour dicter hors ligne"
        case .br: return "Gweredekait ar moned klok en Arventennoù evit diktañ ezlinenn"
        case .en: return "Enable Full Access in Settings to dictate offline"
        }
    }

    static func openKomz(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Ouvrir Komz"
        case .br: return "Digeriñ Komz"
        case .en: return "Open Komz"
        }
    }

    static func spaceKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "espace"
        case .br: return "esaouenn"
        case .en: return "space"
        }
    }

    static func returnKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "retour"
        case .br: return "distreiñ"
        case .en: return "return"
        }
    }

    static func sendKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "envoyer"
        case .br: return "kas"
        case .en: return "send"
        }
    }

    static func searchKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "rechercher"
        case .br: return "klask"
        case .en: return "search"
        }
    }

    static func goKey(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "aller"
        case .br: return "mont"
        case .en: return "go"
        }
    }

    static func cancelA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Annuler la dictée"
        case .br: return "Nullañ an diktañ"
        case .en: return "Cancel dictation"
        }
    }

    static func nextKeyboardA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Clavier suivant"
        case .br: return "Klavier da-heul"
        case .en: return "Next keyboard"
        }
    }

    static func deleteA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Effacer"
        case .br: return "Diverkañ"
        case .en: return "Delete"
        }
    }

    static func switchToLettersA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Afficher le clavier lettres"
        case .br: return "Diskouez ar c’hlavier lizherennoù"
        case .en: return "Show letter keyboard"
        }
    }

    static func switchToVoiceA11y(_ lang: KeyboardLanguage) -> String {
        switch lang {
        case .fr: return "Dicter en breton"
        case .br: return "Diktañ e brezhoneg"
        case .en: return "Dictate in Breton"
        }
    }
}
