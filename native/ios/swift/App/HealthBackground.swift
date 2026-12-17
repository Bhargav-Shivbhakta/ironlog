// Background delivery: iOS wakes the app when new steps or sleep arrive (at most about hourly, and not when the phone
// is locked for the first time after a restart, or when the user force-quit the app). We only refresh the widget cache
// here; the Firestore write happens next time the app is opened (see README, "What background delivery does").
import Foundation
import HealthKit
import WidgetKit

final class HealthBackground {
    static let shared = HealthBackground()
    private var started = false

    func start() {
        guard HealthReader.available, !started else { return }
        started = true
        let types: [HKSampleType] = [HKQuantityType(.stepCount), HKCategoryType(.sleepAnalysis)]
        for t in types {
            HealthReader.store.enableBackgroundDelivery(for: t, frequency: .hourly) { ok, err in
                if !ok { NSLog("HomeHub: background delivery not enabled for \(t.identifier): \(String(describing: err))") }
            }
            let q = HKObserverQuery(sampleType: t, predicate: nil) { _, completion, error in
                guard error == nil else { completion(); return }
                Task { await HealthBackground.refreshWidgetCache(); completion() }
            }
            HealthReader.store.execute(q)
        }
    }

    static func refreshWidgetCache() async {
        let startOfToday = Calendar.current.startOfDay(for: Date())
        let steps = try? await HealthReader.steps(since: startOfToday).first.flatMap { $0["count"] as? Double }
        let sleepSamples = try? await HealthReader.sleepSamples(since: startOfToday)
        let hours = sleepSamples.flatMap { HealthReader.sleepHoursEnding(on: Date(), samples: $0) }
        TodayCache.update { s in
            if let steps { s.steps = Int(steps) }
            if let hours { s.sleepHours = hours }
        }
        WidgetCenter.shared.reloadAllTimelines()
    }
}
