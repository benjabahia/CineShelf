import Foundation

/// Uma partilha recebida, no mesmo formato lido pelo app principal.
struct SharedPayload: Equatable {
  let id: String
  var url: String?
  var text: String?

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
    let query = [field("id", id), field("url", url), field("text", text)].compactMap { $0 }
    return URL(string: "cineshelf://share?" + query.joined(separator: "&"))
  }

  var dictionary: [String: String] {
    var d = ["id": id]
    if let url { d["url"] = url }
    if let text { d["text"] = text }
    return d
  }
}

/// Caixa de entrada no App Group: garante a entrega quando o app não abre na hora.
enum ShareInbox {
  static let key = "cineshelf.inbox"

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
