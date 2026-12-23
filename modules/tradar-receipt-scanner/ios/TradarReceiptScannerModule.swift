import ExpoModulesCore
import Vision
import UIKit
import ImageIO
import PDFKit

public class TradarReceiptScannerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TradarReceiptScanner")
    AsyncFunction("recognize") { (uri: String, isPDF: Bool) -> [[String: Any]] in
      guard let url = URL(string: uri), url.isFileURL else { throw self.failure("Select a local document.") }
      let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
      guard size > 0, size <= 15 * 1024 * 1024 else { throw self.failure("Choose a file up to 15 MB.") }
      if isPDF {
        guard let document = PDFDocument(url: url), !document.isLocked, document.pageCount > 0 else {
          throw self.failure("This PDF is locked or cannot be opened.")
        }
        guard document.pageCount <= 5 else { throw self.failure("Choose a PDF with at most five pages.") }
        var lines: [[String: Any]] = []
        for index in 0..<document.pageCount {
          try autoreleasepool {
            guard let page = document.page(at: index) else { throw self.failure("A PDF page could not be read.") }
            let bounds = page.bounds(for: .mediaBox)
            guard bounds.width > 0, bounds.height > 0 else { throw self.failure("Invalid PDF page.") }
            let scale = min(2400 / max(bounds.width, bounds.height), 3.0)
            let size = CGSize(width: bounds.width * scale, height: bounds.height * scale)
            guard let image = page.thumbnail(of: size, for: .mediaBox).cgImage else { throw self.failure("A PDF page could not be rendered.") }
            lines.append(contentsOf: try self.read(image, index))
          }
        }
        return lines
      }
      guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
            let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
              kCGImageSourceCreateThumbnailFromImageAlways: true,
              kCGImageSourceCreateThumbnailWithTransform: true,
              kCGImageSourceThumbnailMaxPixelSize: 2400
            ] as CFDictionary) else { throw self.failure("This image could not be opened.") }
      return try self.read(image, 0)
    }
  }
  private func read(_ image: CGImage, _ page: Int) throws -> [[String: Any]] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.recognitionLanguages = ["en-US"]
    try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    return (request.results ?? []).compactMap { observation in
      guard let candidate = observation.topCandidates(1).first else { return nil }
      let b = observation.boundingBox
      return ["text": candidate.string, "page": page, "x": Double(b.minX), "y": Double(1 - b.maxY),
              "width": Double(b.width), "height": Double(b.height)]
    }
  }
  private func failure(_ message: String) -> NSError {
    NSError(domain: "TradarReceiptScanner", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }
}
