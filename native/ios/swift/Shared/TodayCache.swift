// Shared by the app AND the widget extension (add this file to both targets).
// The app writes one small JSON value into the App Group; the widget only reads it.
import Foundation

public struct TodaySummary: Codable, Equatable {
    public var dateKey: String          // "yyyy-MM-dd" the numbers belong to (phone's local day)
    public var steps: Int?
    public var sleepHours: Double?      // last night
    public var nextTitle: String?
    public var nextTime: String?        // "06:30" as written in Schedule
    public var updatedAt: Date

    public init(dateKey: String, steps: Int? = nil, sleepHours: Double? = nil,
                nextTitle: String? = nil, nextTime: String? = nil, updatedAt: Date = Date()) {
        self.dateKey = dateKey; self.steps = steps; self.sleepHours = sleepHours
        self.nextTitle = nextTitle; self.nextTime = nextTime; self.updatedAt = updatedAt
    }
}

public enum TodayCache {
    /// App Group id = "group." + the app's bundle id. The widget's own id is "<app id>.<something>", so strip the last part there.
    /// You only ever choose the bundle id once (in Xcode); the group name follows from it.
    public static var groupId: String {
        var id = Bundle.main.bundleIdentifier ?? ""
        if Bundle.main.bundleURL.pathExtension == "appex", let dot = id.lastIndex(of: ".") { id = String(id[..<dot]) }
        return "group." + id
    }
    private static let key = "todaySummary.v1"
    private static var defaults: UserDefaults? { UserDefaults(suiteName: groupId) }

    public static func todayKey(_ date: Date = Date()) -> String {
        let f = DateFormatter()
        f.calendar = Calendar.current
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }

    public static func read() -> TodaySummary? {
        guard let data = defaults?.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(TodaySummary.self, from: data)
    }

    /// Merge: only the fields you pass are replaced. A summary from an earlier day is dropped first.
    public static func update(_ change: (inout TodaySummary) -> Void) {
        var cur = read() ?? TodaySummary(dateKey: todayKey())
        if cur.dateKey != todayKey() { cur = TodaySummary(dateKey: todayKey(), nextTitle: nil, nextTime: nil) }
        change(&cur)
        cur.updatedAt = Date()
        if let data = try? JSONEncoder().encode(cur) { defaults?.set(data, forKey: key) }
    }
}
