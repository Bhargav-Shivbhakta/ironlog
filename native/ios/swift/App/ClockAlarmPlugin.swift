// Capacitor plugin "HHClockAlarm": Clock's real alarms and timers on iPhone. NOT COMPILED OR RUN in the build that wrote it (no Xcode there): build it in Xcode first.
// Two paths, switchable from the web app (Clock > Settings, "Use the phone's own alarm"):
//   mode "alarmkit": AlarmKit (iOS 26.0+, Apple docs developer.apple.com/documentation/alarmkit): rings through silent mode and Focus, timers show a lock-screen countdown.
//   mode "local":    plain local notifications (older iPhones, or by choice). These respect silent mode and Focus: the web app words them as reminders.
// Needs in Info.plist: NSAlarmKitUsageDescription ("Rings your alarms and timers, even in silent mode."). A countdown on the lock screen also needs a widget
// extension with an ActivityKit Live Activity for AlarmAttributes (see native/ios/docs/CLOCK-NATIVE.md); without it the system may dismiss a timer's countdown.
import Foundation
import Capacitor
import UserNotifications
#if canImport(AlarmKit)
import AlarmKit
import SwiftUI
#endif

@objc(HHClockAlarmPlugin)
public class HHClockAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HHClockAlarmPlugin"
    public let jsName = "HHClockAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelAll", returnType: CAPPluginReturnPromise),
    ]
    private let prefix = "hhclk."
    private let iso: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
    private var alarmKitPresent: Bool { if #available(iOS 26.0, *) { return true } else { return false } }

    @objc func status(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            call.resolve(["alarmKit": self.alarmKitPresent, "notifications": s.authorizationStatus == .authorized || s.authorizationStatus == .provisional])
        }
    }

    @objc func requestPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *) {
                Task {
                    let state = try? await AlarmManager.shared.requestAuthorization()
                    call.resolve(["granted": granted || state == .authorized, "alarmKit": state == .authorized, "notifications": granted])
                }
                return
            }
            #endif
            call.resolve(["granted": granted, "alarmKit": false, "notifications": granted])
        }
    }

    /// { mode: "alarmkit" | "local", items: [{ id, kind: alarm|timer|focus|note, title, body, at: ISO, repeat?: daily|weekly, seconds?, snoozeMinutes?, channel: alarm|notification, stopLabel }] }
    /// Replaces everything this plugin scheduled before: ids that are no longer listed are cancelled.
    @objc func sync(_ call: CAPPluginCall) {
        let mode = call.getString("mode") ?? "local"
        let items = (call.getArray("items") as? [[String: Any]]) ?? []
        cancelNotifications(keep: Set(items.map { prefix + ($0["id"] as? String ?? "") }))
        var scheduled = 0, failed = 0
        Task {
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *), mode == "alarmkit" { await self.cancelAlarms(keep: Set(items.compactMap { $0["id"] as? String })) }
            #endif
            for it in items {
                let useAlarm = mode == "alarmkit" && (it["channel"] as? String) == "alarm"
                var ok = false
                #if canImport(AlarmKit)
                if useAlarm, #available(iOS 26.0, *) { ok = await self.scheduleAlarmKit(it) }
                #endif
                if !ok { ok = await self.scheduleNotification(it) }      // no AlarmKit (or it refused): fall back to a notification, never to silence
                if ok { scheduled += 1 } else { failed += 1 }
            }
            call.resolve(["scheduled": scheduled, "failed": failed, "mode": mode])
        }
    }

    @objc func cancelAll(_ call: CAPPluginCall) {
        cancelNotifications(keep: [])
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { Task { await self.cancelAlarms(keep: []); call.resolve() }; return }
        #endif
        call.resolve()
    }

    // ---------- local notifications ----------
    private func cancelNotifications(keep: Set<String>) {
        UNUserNotificationCenter.current().getPendingNotificationRequests { reqs in
            let drop = reqs.map { $0.identifier }.filter { $0.hasPrefix(self.prefix) && !keep.contains($0) }
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: drop)
        }
    }
    private func scheduleNotification(_ it: [String: Any]) async -> Bool {
        guard let id = it["id"] as? String, let at = (it["at"] as? String).flatMap({ iso.date(from: $0) }) else { return false }
        let c = UNMutableNotificationContent(); c.title = (it["title"] as? String) ?? "Reminder"; c.body = (it["body"] as? String) ?? ""; c.sound = .default
        var comps: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
        let rep = it["repeat"] as? String
        if rep == "daily" { comps = [.hour, .minute] } else if rep == "weekly" { comps = [.weekday, .hour, .minute] }
        let trig = UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents(comps, from: at), repeats: rep != nil)
        do { try await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: prefix + id, content: c, trigger: trig)); return true } catch { return false }
    }

    // ---------- AlarmKit (iOS 26+) ----------
    #if canImport(AlarmKit)
    @available(iOS 26.0, *)
    private func uuid(_ id: String) -> UUID {                      // a stable UUID per item id, so a re-sync updates instead of duplicating
        var bytes = [UInt8](repeating: 0, count: 16); for (i, b) in Array(id.utf8).enumerated() { bytes[i % 16] ^= b &+ UInt8(i % 251) }
        return UUID(uuid: (bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7], bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]))
    }
    @available(iOS 26.0, *)
    private func cancelAlarms(keep: Set<String>) async {
        let keepIds = Set(keep.map { uuid($0) })
        if let all = try? AlarmManager.shared.alarms { for a in all where !keepIds.contains(a.id) { try? AlarmManager.shared.cancel(id: a.id) } }
    }
    @available(iOS 26.0, *)
    private func scheduleAlarmKit(_ it: [String: Any]) async -> Bool {
        guard let id = it["id"] as? String, let at = (it["at"] as? String).flatMap({ iso.date(from: $0) }) else { return false }
        let title = (it["title"] as? String) ?? "Alarm", stop = (it["stopLabel"] as? String) ?? "Stop"
        let alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: title), stopButton: AlarmButton(text: LocalizedStringResource(stringLiteral: stop), textColor: .white, systemImageName: "stop.circle"))
        let attrs = AlarmAttributes<ClockAlarmMeta>(presentation: AlarmPresentation(alert: alert), metadata: ClockAlarmMeta(), tintColor: Color(red: 0, green: 0.75, blue: 0.91))
        do {
            if (it["kind"] as? String) == "timer", let sec = it["seconds"] as? Double {
                let cfg = AlarmManager.AlarmConfiguration<ClockAlarmMeta>.timer(duration: sec, attributes: attrs)
                _ = try await AlarmManager.shared.schedule(id: uuid(id), configuration: cfg)
            } else {
                let cal = Calendar.current, c = cal.dateComponents([.hour, .minute, .weekday], from: at), time = Alarm.Schedule.Relative.Time(hour: c.hour ?? 0, minute: c.minute ?? 0)
                let rep: Alarm.Schedule.Relative.Recurrence = (it["repeat"] as? String) == "daily" ? .weekly(Locale.Weekday.allCases) : (it["repeat"] as? String) == "weekly" ? .weekly([Self.weekday(c.weekday ?? 1)]) : .never
                let schedule = rep == .never ? Alarm.Schedule.fixed(at) : Alarm.Schedule.relative(.init(time: time, repeats: rep))
                let cfg = AlarmManager.AlarmConfiguration<ClockAlarmMeta>.alarm(schedule: schedule, attributes: attrs)
                _ = try await AlarmManager.shared.schedule(id: uuid(id), configuration: cfg)
            }
            return true
        } catch { return false }
    }
    private static func weekday(_ n: Int) -> Locale.Weekday { [.sunday, .monday, .tuesday, .wednesday, .thursday, .friday, .saturday][max(0, min(6, n - 1))] }
    #endif
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct ClockAlarmMeta: AlarmMetadata { init() {} }
#endif
