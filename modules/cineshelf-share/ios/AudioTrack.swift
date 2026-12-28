import AVFoundation
import Foundation

/// Extrai o som de um vídeo no formato que o Whisper lê: WAV, 16 kHz, mono, 16 bits.
enum AudioTrack {
  /// Devolve nil se o arquivo não tiver faixa de áudio.
  static func extract(from url: URL, maxSeconds: Double) async throws -> URL? {
    let asset = AVURLAsset(url: url)
    guard let track = try await asset.loadTracks(withMediaType: .audio).first else { return nil }
    let reader = try AVAssetReader(asset: asset)
    reader.timeRange = CMTimeRange(start: .zero, duration: CMTime(seconds: maxSeconds, preferredTimescale: 600))
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVSampleRateKey: 16000,
      AVNumberOfChannelsKey: 1,
      AVLinearPCMBitDepthKey: 16,
      AVLinearPCMIsFloatKey: false,
      AVLinearPCMIsBigEndianKey: false,
      AVLinearPCMIsNonInterleaved: false,
    ])
    reader.add(output)
    guard reader.startReading() else { throw reader.error ?? CocoaError(.fileReadCorruptFile) }

    var pcm = Data()
    while let sample = output.copyNextSampleBuffer() {
      guard let block = CMSampleBufferGetDataBuffer(sample) else { continue }
      let length = CMBlockBufferGetDataLength(block)
      var chunk = Data(count: length)
      chunk.withUnsafeMutableBytes { bytes in
        if let base = bytes.baseAddress {
          _ = CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length, destination: base)
        }
      }
      pcm.append(chunk)
    }
    if reader.status == .failed { throw reader.error ?? CocoaError(.fileReadCorruptFile) }

    let target = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).wav")
    try (header(dataSize: pcm.count) + pcm).write(to: target)
    return target
  }

  private static func header(dataSize: Int) -> Data {
    var data = Data()
    func text(_ s: String) { data.append(contentsOf: s.utf8) }
    func u32(_ v: Int) { withUnsafeBytes(of: UInt32(v).littleEndian) { data.append(contentsOf: $0) } }
    func u16(_ v: Int) { withUnsafeBytes(of: UInt16(v).littleEndian) { data.append(contentsOf: $0) } }
    text("RIFF"); u32(36 + dataSize); text("WAVEfmt ")
    u32(16); u16(1); u16(1); u32(16000); u32(32000); u16(2); u16(16)
    text("data"); u32(dataSize)
    return data
  }
}
