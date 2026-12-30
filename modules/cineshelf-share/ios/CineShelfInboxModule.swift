import ExpoModulesCore
import Foundation
import UIKit

public class CineShelfInboxModule: Module {
  private let key = "cineshelf.inbox"
  private var background: UIBackgroundTaskIdentifier = .invalid

  public func definition() -> ModuleDefinition {
    Name("CineShelfInbox")

    Function("drain") { () -> [[String: String]] in
      let info = Bundle.main.infoDictionary ?? [:]
      let renamed = info["ALTAppGroups"] as? [String] ?? []
      let groups = renamed + [info["CineShelfAppGroup"] as? String].compactMap { $0 }
      for group in groups {
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group),
              let defaults = UserDefaults(suiteName: group)
        else { continue }
        let inbox = defaults.array(forKey: self.key) as? [[String: String]] ?? []
        let entries = inbox.map { self.adoptMedia(of: $0, from: container) }
        defaults.removeObject(forKey: self.key)
        return entries
      }
      return []
    }

    AsyncFunction("readText") { (url: URL, isVideo: Bool) async throws -> [String] in
      isVideo ? try await MediaText.readVideo(at: url, limit: 40) : try MediaText.readImage(at: url)
    }

    AsyncFunction("extractAudio") { (url: URL, maxSeconds: Double) async throws -> String? in
      try await AudioTrack.extract(from: url, maxSeconds: maxSeconds)?.absoluteString
    }

    AsyncFunction("aiStatus") { () -> String in AppleIntelligence.status() }

    AsyncFunction("aiRead") { (instructions: String, prompt: String) async throws -> String in
      try await AppleIntelligence.read(instructions: instructions, prompt: prompt)
    }

    AsyncFunction("appleTranscribe") { (url: URL, language: String, names: [String]) async throws -> String? in
      try await AppleSpeech.transcribe(url, language: language, names: names)
    }

    // O iOS concede cerca de 30 segundos depois que o app sai da tela. Não há garantia de mais.
    AsyncFunction("beginWork") { () -> Void in
      guard self.background == .invalid else { return }
      self.background = UIApplication.shared.beginBackgroundTask(withName: "Identificar Reel") { self.endWork() }
    }.runOnQueue(.main)

    AsyncFunction("endWork") { () -> Void in self.endWork() }.runOnQueue(.main)
  }

  private func endWork() {
    guard background != .invalid else { return }
    UIApplication.shared.endBackgroundTask(background)
    background = .invalid
  }

  /// Traz o vídeo do App Group para a pasta do app. Sem o arquivo, o restante da partilha continua valendo.
  private func adoptMedia(of entry: [String: String], from container: URL) -> [String: String] {
    guard let name = entry["media"] else { return entry }
    var next = entry
    let files = FileManager.default
    do {
      let folder = try files
        .url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent("incoming", isDirectory: true)
      try files.createDirectory(at: folder, withIntermediateDirectories: true)
      try files.moveItem(
        at: container.appendingPathComponent("incoming").appendingPathComponent(name),
        to: folder.appendingPathComponent(name))
    } catch {
      next["media"] = nil
      next["mediaKind"] = nil
    }
    return next
  }
}
