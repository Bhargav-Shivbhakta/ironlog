// Today summary widget: steps, last night's sleep, next item. Reads the App Group cache only (no network, no HealthKit here).
import WidgetKit
import SwiftUI

struct TodayEntry: TimelineEntry {
    let date: Date
    let summary: TodaySummary?
}

struct TodayProvider: TimelineProvider {
    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(date: Date(), summary: TodaySummary(dateKey: TodayCache.todayKey(), steps: 6240, sleepHours: 7.3, nextTitle: "Gym", nextTime: "18:00"))
    }
    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : TodayEntry(date: Date(), summary: TodayCache.read()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        let entry = TodayEntry(date: Date(), summary: TodayCache.read())
        // The app also reloads this widget after every sync; this is only the fallback refresh.
        completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(30 * 60))))
    }
}

struct StatRow: View {
    let symbol: String, label: String, value: String
    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: symbol).font(.system(size: 16, weight: .semibold)).frame(width: 22)
                .foregroundStyle(.tint)
            VStack(alignment: .leading, spacing: 0) {
                Text(label).font(.system(size: 12, weight: .medium)).foregroundStyle(.secondary)
                Text(value).font(.system(size: 17, weight: .bold)).foregroundStyle(.primary).lineLimit(1).minimumScaleFactor(0.8)
            }
        }
    }
}

struct TodayWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: TodayEntry

    private var fresh: TodaySummary? {
        guard let s = entry.summary, s.dateKey == TodayCache.todayKey() else { return nil }
        return s
    }
    private var steps: String { fresh?.steps.map { $0.formatted() } ?? "–" }
    private var sleep: String {
        guard let h = fresh?.sleepHours else { return "–" }
        return "\(Int(h))h \(Int(((h - Double(Int(h))) * 60).rounded()))m"
    }
    private var next: String {
        guard let t = fresh?.nextTitle else { return fresh == nil ? "Open Home Hub" : "Nothing more today" }
        return [fresh?.nextTime, t].compactMap { $0 }.joined(separator: "  ")
    }
    private var updated: String {
        guard let s = entry.summary else { return "Not synced yet" }
        return "Updated " + s.updatedAt.formatted(date: .omitted, time: .shortened)
    }

    var body: some View {
        Group {
            if family == .systemMedium {
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 10) {
                        StatRow(symbol: "figure.walk", label: "Steps", value: steps)
                        StatRow(symbol: "bed.double.fill", label: "Sleep", value: sleep)
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        Label("Next", systemImage: "calendar").font(.system(size: 12, weight: .medium)).foregroundStyle(.secondary)
                        Text(next).font(.system(size: 17, weight: .bold)).lineLimit(3).minimumScaleFactor(0.8)
                        Spacer(minLength: 0)
                        Text(updated).font(.system(size: 12)).foregroundStyle(.secondary)
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    StatRow(symbol: "figure.walk", label: "Steps", value: steps)
                    StatRow(symbol: "bed.double.fill", label: "Sleep", value: sleep)
                    StatRow(symbol: "calendar", label: "Next", value: next)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .containerBackground(.background, for: .widget)
    }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HomeHubToday", provider: TodayProvider()) { entry in
            TodayWidgetView(entry: entry)
        }
        .configurationDisplayName("Today")
        .description("Steps, last night's sleep and your next item.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
