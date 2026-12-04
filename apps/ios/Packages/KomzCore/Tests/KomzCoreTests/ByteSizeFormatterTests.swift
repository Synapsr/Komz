import Foundation
import KomzCore
import XCTest

final class ByteSizeFormatterTests: XCTestCase {
    private let fr = Locale(identifier: "fr_FR")
    private let br = Locale(identifier: "br_FR")
    private let en = Locale(identifier: "en_US")

    func testCatalogPackSizesRoundToWholeNumbersAbove100() {
        // Light pack: 106,902,947 bytes -> 107 Mo / 107 MB
        XCTAssertEqual(ByteSizeFormatter.format(106_902_947, locale: fr), "107 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(106_902_947, locale: br), "107 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(106_902_947, locale: en), "107 MB")

        // Mini v3 & Pro v3 packs
        XCTAssertEqual(ByteSizeFormatter.format(136_487_451, locale: br), "136 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(670_576_822, locale: br), "671 Mo")

        // Pro pack: 670,576,784 bytes -> 671 Mo / 671 MB
        XCTAssertEqual(ByteSizeFormatter.format(670_576_784, locale: fr), "671 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(670_576_784, locale: en), "671 MB")

        // Silero VAD: 643,854 bytes -> 644 ko / 644 KB
        XCTAssertEqual(ByteSizeFormatter.format(643_854, locale: fr), "644 ko")
        XCTAssertEqual(ByteSizeFormatter.format(643_854, locale: br), "644 ko")
        XCTAssertEqual(ByteSizeFormatter.format(643_854, locale: en), "644 KB")
    }

    func testValuesBelow100KeepOneLocaleAwareDecimal() {
        XCTAssertEqual(ByteSizeFormatter.format(68_700_000_000, locale: fr), "68,7 Go")
        XCTAssertEqual(ByteSizeFormatter.format(68_700_000_000, locale: en), "68.7 GB")

        XCTAssertEqual(ByteSizeFormatter.format(1_500_000, locale: fr), "1,5 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(1_500_000, locale: en), "1.5 MB")

        XCTAssertEqual(ByteSizeFormatter.format(12_340_000, locale: fr), "12,3 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(12_340_000, locale: en), "12.3 MB")
    }

    func testBytesAndBoundaryPromotions() {
        XCTAssertEqual(ByteSizeFormatter.format(0, locale: fr), "0 o")
        XCTAssertEqual(ByteSizeFormatter.format(344, locale: fr), "344 o")
        XCTAssertEqual(ByteSizeFormatter.format(344, locale: en), "344 B")

        // 99.96 MB rounds up to 100 MB (no decimal at >= 100)
        XCTAssertEqual(ByteSizeFormatter.format(99_960_000, locale: fr), "100 Mo")
        XCTAssertEqual(ByteSizeFormatter.format(99_960_000, locale: en), "100 MB")

        // 999.6 MB promotes cleanly to 1.0 GB
        XCTAssertEqual(ByteSizeFormatter.format(999_600_000, locale: fr), "1,0 Go")
        XCTAssertEqual(ByteSizeFormatter.format(999_600_000, locale: en), "1.0 GB")
    }
}
