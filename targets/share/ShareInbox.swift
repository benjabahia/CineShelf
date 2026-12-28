import Foundation

/// Uma partilha recebida, no mesmo formato lido pelo app principal.
struct SharedPayload: Equatable {
  let id: String
  var url: String?
  var text: String?
  /// Texto lido na imagem ou no vídeo. nil = não houve leitura.
  var ocr: String?
  /// Nome do vídeo guardado no App Group, para o app ouvir e ler com calma.
  var media: String?

  var isEmpty: Bool { url == nil && text == nil && ocr == nil && media == nil }

  /// Endereço que abre o app já com o conteúdo. Os dados viajam na própria URL,
  /// então o fluxo principal funciona mesmo sem App Group.
  func deepLink() -> URL? {
    // Só letras, números e "-._~" ficam sem escape: "&", "+" e "=" precisam dele.
    var allowed = CharacterSet(charactersIn: "-._~")
    allowed.formUnion(CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"))
    func field(_ name: String, _ value: String?) -> String? {
      guard let value, !value.isEmpty,
            let escaped = String(value.prefix(4000)).addingPercentEncoding(withAllowedCharacters: allowed)
      else { return nil }
      return "\(name)=\(escaped)"
    }
    let query = [field("id", id), field("url", url), field("text", text), field("ocr", ocr)].compactMap { $0 }
    return URL(string: "cineshelf://share?" + query.joined(separator: "&"))
  }

  var dictionary: [String: String] {
    var d = ["id": id]
    if let url { d["url"] = url }
    if let text { d["text"] = text }
    if let ocr { d["ocr"] = ocr }
    if let media {
      d["media"] = media
      d["mediaKind"] = "video"
    }
    return d
  }
}

/// Caixa de entrada no App Group: garante a entrega quando o app não abre na hora.
enum ShareInbox {
  static let key = "cineshelf.inbox"

  /// Copia um vídeo para o App Group. nil quando a assinatura não concede o grupo.
  static func store(video: URL, id: String, groups: [String]) -> String? {
    let files = FileManager.default
    for group in groups {
      guard let container = files.containerURL(forSecurityApplicationGroupIdentifier: group) else { continue }
      let folder = container.appendingPathComponent("incoming", isDirectory: true)
      let name = "\(id).\(video.pathExtension.isEmpty ? "mov" : video.pathExtension)"
      do {
        try files.createDirectory(at: folder, withIntermediateDirectories: true)
        try files.copyItem(at: video, to: folder.appendingPathComponent(name))
        return name
      } catch {
        continue
      }
    }
    return nil
  }

  static func save(_ payload: SharedPayload, groups: [String]) -> Bool {
    for group in groups {
      // containerURL é nil quando a assinatura não concede este grupo.
      guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil,
            let defaults = UserDefaults(suiteName: group)
      else { continue }
      var inbox = defaults.array(forKey: key) as? [[String: String]] ?? []
      inbox.append(payload.dictionary)
      defaults.set(Array(inbox.suffix(50)), forKey: key)
      return true
    }
    return false
  }
}
