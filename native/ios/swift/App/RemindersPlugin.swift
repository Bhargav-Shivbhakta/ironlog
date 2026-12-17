// Capacitor plugin "HHReminders": plain local notifications (no server, works offline). Base for alarms later.
// This is NOT an alarm: it respects Silent mode and Focus. AlarmKit (iOS 26+) is the later step, see README.
import Foundation
import Capacitor
import UserNotifications

@objc(HHRemindersPlugin)
public class HHRemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HHRemindersPlugin"
    public let jsName = "HHReminders"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
    ]
    private let prefix = "hh."
    private let iso: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f
    }()

    @objc func requestPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            call.resolve(["granted": granted])
        }
    }

    /// { id: string, title: string, body?: string, at: ISO date string, repeat?: "daily" | "weekly" }
    @objc func schedule(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let title = call.getString("title"), let atText = call.getString("at"),
              let at = iso.date(from: atText) ?? ISO8601DateFormatter().date(from: atText) else {
            call.reject("id, title and at (ISO date) are required"); return
        }
        let content = UNMutableNotificationContent()
        content.title = title                          // keep it generic: no health or money details on the lock screen
        content.body = call.getString("body") ?? ""
        content.sound = .default
        let rep = call.getString("repeat")
        var comps: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute]
        if rep == "daily" { comps = [.hour, .minute] } else if rep == "weekly" { comps = [.weekday, .hour, .minute] }
        let trigger = UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents(comps, from: at), repeats: rep != nil)
        let req = UNNotificationRequest(identifier: prefix + id, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(req) { err in
            if let err { call.reject("Could not schedule: \(err.localizedDescription)") } else { call.resolve() }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("id required"); return }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [prefix + id])
        call.resolve()
    }

    @objc func pending(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getPendingNotificationRequests { reqs in
            let ids = reqs.map { $0.identifier }.filter { $0.hasPrefix(self.prefix) }.map { String($0.dropFirst(self.prefix.count)) }
            call.resolve(["ids": ids])
        }
    }
}
