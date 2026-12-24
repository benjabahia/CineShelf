import ExpoModulesCore
import Foundation

public class CineShelfInboxModule: Module {
  private let key = "cineshelf.inbox"

  public func definition() -> ModuleDefinition {
    Name("CineShelfInbox")

    Function("drain") { () -> [[String: String]] in
      let info = Bundle.main.infoDictionary ?? [:]
      let renamed = info["ALTAppGroups"] as? [String] ?? []
      let groups = renamed + [info["CineShelfAppGroup"] as? String].compactMap { $0 }
      for group in groups {
        guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil,
              let defaults = UserDefaults(suiteName: group)
        else { continue }
        let inbox = defaults.array(forKey: self.key) as? [[String: String]] ?? []
        defaults.removeObject(forKey: self.key)
        return inbox
      }
      return []
    }
  }
}
