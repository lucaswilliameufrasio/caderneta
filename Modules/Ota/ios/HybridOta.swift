internal import NitroModules
import Foundation

/// JavaScript runs on the main thread, where the host lives too.
final class HybridOta: HybridOtaSpec {
  func nativeBuild() throws -> Double {
    MainActor.assumeIsolated { Double(OtaHost.shared.store.nativeBuild) }
  }

  func storedVersion() throws -> String {
    MainActor.assumeIsolated { OtaHost.shared.store.version() ?? "" }
  }

  func rejectedVersion() throws -> String {
    MainActor.assumeIsolated { OtaHost.shared.store.rejectedVersion() }
  }

  func store(bytes: ArrayBuffer, version: String) throws {
    let data = bytes.withUnsafeBytes { Data($0) }
    try MainActor.assumeIsolated { try OtaHost.shared.save(data, version: version) }
  }

  func confirmLaunch() throws {
    MainActor.assumeIsolated { OtaHost.shared.confirm() }
  }

  func clear() throws {
    MainActor.assumeIsolated { OtaHost.shared.store.clear() }
  }

  func reload() throws {
    MainActor.assumeIsolated { OtaHost.shared.reload() }
  }
}
