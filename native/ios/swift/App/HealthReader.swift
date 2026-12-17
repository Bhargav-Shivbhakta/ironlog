// HealthKit reading (read-only: this app never writes to Health). App target only.
import Foundation
import HealthKit

enum HealthReader {
    static let store = HKHealthStore()

    static var available: Bool { HKHealthStore.isHealthDataAvailable() }

    static var readTypes: Set<HKObjectType> {
        var s: Set<HKObjectType> = [HKObjectType.workoutType()]
        for id: HKQuantityTypeIdentifier in [.stepCount, .bodyMass, .bodyFatPercentage, .restingHeartRate,
                                             .activeEnergyBurned, .distanceWalkingRunning, .distanceCycling, .distanceSwimming, .dietaryWater] {
            s.insert(HKQuantityType(id))
        }
        s.insert(HKCategoryType(.sleepAnalysis))
        return s
    }

    private static let iso: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f
    }()
    static func isoString(_ d: Date) -> String { iso.string(from: d) }

    static func startOfWindow(days: Int) -> Date {
        let cal = Calendar.current
        return cal.date(byAdding: .day, value: -(max(days, 1) - 1), to: cal.startOfDay(for: Date())) ?? Date()
    }

    // MARK: steps (per local day; HealthKit already merges overlapping sources for statistics)
    static func steps(since start: Date) async throws -> [[String: Any]] {
        let type = HKQuantityType(.stepCount)
        let pred = HKQuery.predicateForSamples(withStart: start, end: nil, options: [])
        let q = HKStatisticsCollectionQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: type, predicate: pred),
            options: .cumulativeSum,
            anchorDate: Calendar.current.startOfDay(for: Date()),
            intervalComponents: DateComponents(day: 1))
        let col = try await q.result(for: store)
        var out: [[String: Any]] = []
        col.enumerateStatistics(from: start, to: Date()) { stat, _ in
            let n = stat.sumQuantity()?.doubleValue(for: .count()) ?? 0
            out.append(["date": TodayCache.todayKey(stat.startDate), "count": n])
        }
        return out
    }

    // MARK: water (per local day, millilitres; the Water engine imports it, see engines/water/adapters.js)
    static func water(since start: Date) async throws -> [[String: Any]] {
        let type = HKQuantityType(.dietaryWater)
        let pred = HKQuery.predicateForSamples(withStart: start, end: nil, options: [])
        let q = HKStatisticsCollectionQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: type, predicate: pred),
            options: .cumulativeSum,
            anchorDate: Calendar.current.startOfDay(for: Date()),
            intervalComponents: DateComponents(day: 1))
        let col = try await q.result(for: store)
        var out: [[String: Any]] = []
        col.enumerateStatistics(from: start, to: Date()) { stat, _ in
            let ml = stat.sumQuantity()?.doubleValue(for: .literUnit(with: .milli)) ?? 0
            out.append(["date": TodayCache.todayKey(stat.startDate), "ml": ml.rounded()])
        }
        return out
    }

    // MARK: quantity samples (each has a UUID)
    static func quantity(_ id: HKQuantityTypeIdentifier, since start: Date) async throws -> [HKQuantitySample] {
        let pred = HKQuery.predicateForSamples(withStart: start, end: nil, options: [])
        let d = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(id), predicate: pred)],
            sortDescriptors: [SortDescriptor(\.startDate)], limit: HKObjectQueryNoLimit)
        return try await d.result(for: store)
    }

    static func weights(since s: Date) async throws -> [[String: Any]] {
        try await quantity(.bodyMass, since: s).map {
            ["uuid": $0.uuid.uuidString, "start": isoString($0.startDate), "kg": $0.quantity.doubleValue(for: .gramUnit(with: .kilo)), "source": $0.sourceRevision.source.name]
        }
    }
    static func bodyFat(since s: Date) async throws -> [[String: Any]] {
        try await quantity(.bodyFatPercentage, since: s).map {
            ["uuid": $0.uuid.uuidString, "start": isoString($0.startDate), "value": $0.quantity.doubleValue(for: .percent())]   // fraction 0...1
        }
    }
    static func restingHr(since s: Date) async throws -> [[String: Any]] {
        let unit = HKUnit.count().unitDivided(by: .minute())
        return try await quantity(.restingHeartRate, since: s).map {
            ["uuid": $0.uuid.uuidString, "start": isoString($0.startDate), "bpm": $0.quantity.doubleValue(for: unit)]
        }
    }

    // MARK: sleep
    static func stageName(_ value: Int) -> String {
        switch HKCategoryValueSleepAnalysis(rawValue: value) {
        case .inBed: return "inBed"
        case .awake: return "awake"
        case .asleepCore: return "core"
        case .asleepDeep: return "deep"
        case .asleepREM: return "rem"
        case .asleepUnspecified: return "asleep"
        default: return "unknown"
        }
    }
    static func sleepSamples(since start: Date) async throws -> [HKCategorySample] {
        // sleep for the first night of the window starts the evening before
        let from = Calendar.current.date(byAdding: .hour, value: -12, to: start) ?? start
        let pred = HKQuery.predicateForSamples(withStart: from, end: nil, options: [])
        let d = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: HKCategoryType(.sleepAnalysis), predicate: pred)],
            sortDescriptors: [SortDescriptor(\.startDate)], limit: HKObjectQueryNoLimit)
        return try await d.result(for: store)
    }
    static func sleep(since s: Date) async throws -> [[String: Any]] {
        try await sleepSamples(since: s).map {
            ["uuid": $0.uuid.uuidString, "start": isoString($0.startDate), "end": isoString($0.endDate),
             "stage": stageName($0.value), "source": $0.sourceRevision.source.name]
        }
    }

    /// Same rule as bridge/health-core.js sleepByNight: asleep stages only, overlaps merged, blocks < 2 h apart are one night,
    /// the night belongs to the local day it ends on. Used by the background widget refresh. Keep the two in step.
    static func sleepHoursEnding(on day: Date, samples: [HKCategorySample]) -> Double? {
        let iv: [(Date, Date)] = samples.compactMap {
            switch stageName($0.value) { case "asleep", "core", "deep", "rem": return ($0.startDate, $0.endDate); default: return nil }
        }.sorted { $0.0 < $1.0 }
        guard !iv.isEmpty else { return nil }
        var sessions: [(a: Date, b: Date, secs: Double)] = []
        for i in iv {
            if var last = sessions.last, i.0.timeIntervalSince(last.b) <= 2 * 3600 {
                if i.1 > last.b { last.secs += i.1.timeIntervalSince(max(i.0, last.b)); last.b = i.1 }
                sessions[sessions.count - 1] = last
            } else {
                sessions.append((i.0, i.1, i.1.timeIntervalSince(i.0)))
            }
        }
        let cal = Calendar.current
        let secs = sessions.filter { cal.isDate($0.b, inSameDayAs: day) }.reduce(0) { $0 + $1.secs }
        return secs > 0 ? (secs / 360).rounded() / 10 : nil     // hours, one decimal
    }

    // MARK: workouts
    static func typeName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .running: return "running"
        case .walking: return "walking"
        case .cycling: return "cycling"
        case .hiking: return "hiking"
        case .swimming: return "swimming"
        case .traditionalStrengthTraining: return "traditionalStrengthTraining"
        case .functionalStrengthTraining: return "functionalStrengthTraining"
        case .highIntensityIntervalTraining: return "highIntensityIntervalTraining"
        case .yoga: return "yoga"
        case .pilates: return "pilates"
        case .elliptical: return "elliptical"
        case .rowing: return "rowing"
        case .stairClimbing: return "stairClimbing"
        case .coreTraining: return "coreTraining"
        case .crossTraining: return "crossTraining"
        case .mixedCardio: return "mixedCardio"
        case .dance: return "dance"
        case .flexibility: return "flexibility"
        case .cooldown: return "cooldown"
        default: return "other"
        }
    }
    static func workouts(since start: Date) async throws -> [[String: Any]] {
        let pred = HKQuery.predicateForSamples(withStart: start, end: nil, options: [])
        let d = HKSampleQueryDescriptor(predicates: [.workout(pred)], sortDescriptors: [SortDescriptor(\.startDate)], limit: HKObjectQueryNoLimit)
        let list = try await d.result(for: store)
        return list.map { w in
            var o: [String: Any] = [
                "uuid": w.uuid.uuidString, "start": isoString(w.startDate), "end": isoString(w.endDate),
                "durationSec": w.duration, "type": typeName(w.workoutActivityType), "source": w.sourceRevision.source.name]
            if let kcal = w.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie()) { o["energyKcal"] = kcal }
            for id: HKQuantityTypeIdentifier in [.distanceWalkingRunning, .distanceCycling, .distanceSwimming] {
                if let m = w.statistics(for: HKQuantityType(id))?.sumQuantity()?.doubleValue(for: .meter()) { o["distanceM"] = m; break }
            }
            return o
        }
    }
}
