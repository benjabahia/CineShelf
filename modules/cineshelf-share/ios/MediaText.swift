import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import Vision

/// Leitura de texto em imagens e vídeos com o Apple Vision, sem rede.
/// Este arquivo existe igual em targets/share e em modules/cineshelf-share/ios:
/// a extensão e o app são compilados separadamente. Um teste garante que não divergem.
enum MediaText {
  static func readImage(at url: URL) throws -> [String] {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return [] }
    return try read(source)
  }

  static func readImage(data: Data) throws -> [String] {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return [] }
    return try read(source)
  }

  /// Reduz a imagem ao abrir: extensões têm pouca memória.
  private static func read(_ source: CGImageSource) throws -> [String] {
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: 1800,
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return [] }
    return try lines(in: image)
  }

  /// Separa os quadros na lista devolvida por `readVideo`. O app usa isso para saber quando cada texto apareceu.
  private static let frameBreak = "\u{000C}"

  /// Procura os quadros diferentes do vídeo inteiro e lê até `limit` deles, espalhados do começo ao fim:
  /// o nome costuma aparecer nos últimos segundos, e listas longas mudam até o final.
  static func readVideo(at url: URL, limit: Int) async throws -> [String] {
    let asset = AVURLAsset(url: url)
    let seconds = CMTimeGetSeconds(try await asset.load(.duration))
    guard seconds.isFinite, seconds > 0 else { return [] }

    // Primeira passada: só miniaturas, para guardar os instantes sem ocupar memória com imagens.
    let preview = generator(for: asset, size: 64)
    let samples = max(1, min(limit * 3, Int(seconds / 0.7)))
    var last: [UInt8]?
    var times: [CMTime] = []
    for index in 0..<samples {
      let time = CMTime(seconds: seconds * (Double(index) + 0.5) / Double(samples), preferredTimescale: 600)
      guard let frame = try? await preview.image(at: time).image else { continue }
      let current = signature(of: frame)
      if let last, difference(last, current) < 3 { continue }
      last = current
      times.append(time)
    }
    if times.count > limit {
      let all = times
      times = (0..<limit).map { all[Int((Double($0) + 0.5) * Double(all.count) / Double(limit))] }
    }

    let full = generator(for: asset, size: 1280)
    var found: [String] = []
    for (index, time) in times.enumerated() {
      guard let frame = try? await full.image(at: time).image else { continue }
      if index > 0 { found.append(frameBreak) }
      found += try lines(in: frame)
    }
    return found
  }

  private static func generator(for asset: AVAsset, size: CGFloat) -> AVAssetImageGenerator {
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    generator.maximumSize = CGSize(width: size, height: size)
    let tolerance = CMTime(seconds: 0.3, preferredTimescale: 600)
    generator.requestedTimeToleranceBefore = tolerance
    generator.requestedTimeToleranceAfter = tolerance
    return generator
  }

  private static func lines(in image: CGImage) throws -> [String] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.recognitionLanguages = ["pt-BR", "en-US"]
    request.minimumTextHeight = 0.012
    try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    return (request.results ?? [])
      .compactMap { $0.topCandidates(1).first }
      .filter { $0.confidence >= 0.3 }
      .map { $0.string.trimmingCharacters(in: .whitespacesAndNewlines) }
      .filter { !$0.isEmpty }
  }

  /// Miniatura 16x16 em cinza, suficiente para notar mudança de cena ou de legenda grande.
  private static func signature(of image: CGImage) -> [UInt8] {
    var pixels = [UInt8](repeating: 0, count: 256)
    pixels.withUnsafeMutableBytes { buffer in
      let context = CGContext(
        data: buffer.baseAddress, width: 16, height: 16, bitsPerComponent: 8, bytesPerRow: 16,
        space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)
      context?.interpolationQuality = .medium
      context?.draw(image, in: CGRect(x: 0, y: 0, width: 16, height: 16))
    }
    return pixels
  }

  private static func difference(_ a: [UInt8], _ b: [UInt8]) -> Int {
    zip(a, b).reduce(0) { $0 + abs(Int($1.0) - Int($1.1)) } / a.count
  }
}
