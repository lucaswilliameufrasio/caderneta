import Foundation

/// The bundle downloaded over the air and what is known about it.
///
/// `current` is the single source of truth: one small file, replaced atomically,
/// that names the version and the native build it was stored for. A crash at any
/// point leaves either the previous bundle or the new one, never a mix.
struct OtaStore {
  private static let confirmed = "ok"
  private static let maxAttempts = 2

  private let directory: URL
  let nativeBuild: Int

  init() {
    let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    directory = support.appendingPathComponent("ota", isDirectory: true)
    nativeBuild = Int(Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "") ?? 0
  }

  private var pointer: URL { directory.appendingPathComponent("current") }
  private var attempts: URL { directory.appendingPathComponent("attempts") }
  private var rejected: URL { directory.appendingPathComponent("rejected") }

  /// Version of the stored bundle that this binary can run, or nil.
  func version() -> String? {
    guard let lines = read(pointer)?.components(separatedBy: "\n"), lines.count == 2,
      // A store update ships a newer bundle and maybe another framework.
      lines[1] == String(nativeBuild), Self.isVersion(lines[0]),
      FileManager.default.fileExists(atPath: bundle(lines[0]).path)
    else { return nil }
    return lines[0]
  }

  func rejectedVersion() -> String { read(rejected) ?? "" }

  func store(_ data: Data, version: String) throws {
    guard !data.isEmpty, Self.isVersion(version) else {
      throw NSError(domain: "Ota", code: 1, userInfo: [NSLocalizedDescriptionKey: "Invalid bundle or version"])
    }
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    // Outside the backup: a bundle restored to another binary would not start.
    var folder = directory
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? folder.setResourceValues(values)

    try data.write(to: bundle(version), options: .atomic)
    try? FileManager.default.removeItem(at: attempts)
    try write("\(version)\n\(nativeBuild)", to: pointer)
    // The running bundle may be mapped in memory; unlinking it is safe.
    removeBundles(except: bundle(version).lastPathComponent)
  }

  /// Picks the bundle for this start and counts the attempt until it is confirmed.
  func resolve(countAttempt: Bool) -> URL? {
    guard let version = version() else {
      clear()
      return nil
    }
    let state = read(attempts) ?? ""
    if state != Self.confirmed && countAttempt {
      let count = Int(state) ?? 0
      if count >= Self.maxAttempts {
        reject()
        return nil
      }
      try? write(String(count + 1), to: attempts)
    }
    return bundle(version)
  }

  func isConfirmed() -> Bool { read(attempts) == Self.confirmed }

  func confirm() {
    if version() != nil {
      try? write(Self.confirmed, to: attempts)
    }
  }

  /// Drops a bundle that failed and remembers its version, so it is not fetched again.
  func reject() {
    let version = version()
    clear()
    if let version {
      try? write(version, to: rejected)
    }
  }

  func clear() {
    try? FileManager.default.removeItem(at: pointer)
    try? FileManager.default.removeItem(at: attempts)
    removeBundles(except: nil)
  }

  private func bundle(_ version: String) -> URL { directory.appendingPathComponent("\(version).hbc") }

  private func read(_ url: URL) -> String? { try? String(contentsOf: url, encoding: .utf8) }

  private func write(_ text: String, to url: URL) throws {
    try text.write(to: url, atomically: true, encoding: .utf8)
  }

  private func removeBundles(except keep: String?) {
    let files = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
    for file in files where file.pathExtension == "hbc" && file.lastPathComponent != keep {
      try? FileManager.default.removeItem(at: file)
    }
  }

  private static func isVersion(_ text: String) -> Bool {
    text.range(of: #"^[0-9]{1,10}\.[0-9]{1,10}\.[0-9]{1,10}$"#, options: .regularExpression) != nil
  }
}
