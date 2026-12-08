internal import NitroModules
import Foundation

/// File-backed key/value store for the ledger. Files live next to the app's
/// Application Support directory, so an app update keeps the user's data.
final class HybridStorage: HybridStorageSpec {
  private var directory: URL {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("caderneta", isDirectory: true)
  }

  private func url(_ key: String) throws -> URL {
    // Keys are app-owned slugs; still, never let one escape the directory.
    let name = key.replacingOccurrences(of: "/", with: "_")
    return directory.appendingPathComponent("\(name).json")
  }

  func read(key: String) throws -> String {
    let url = try url(key)
    return (try? String(contentsOf: url, encoding: .utf8)) ?? ""
  }

  func write(key: String, value: String) throws {
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    try value.write(to: try url(key), atomically: true, encoding: .utf8)
  }

  func remove(key: String) throws {
    try? FileManager.default.removeItem(at: try url(key))
  }
}
