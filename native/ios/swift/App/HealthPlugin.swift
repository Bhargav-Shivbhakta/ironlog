// Capacitor plugin "HHHealth": read-only HealthKit access for the bridge script, plus the widget cache.
import Foundation
import UIKit
import Capacitor
import HealthKit
import WidgetKit

@objc(HHHealthPlugin)
public class HHHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HHHealthPlugin"
    public let jsName = "HHHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "query", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "waterByDay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setSummary", returnType: CAPPluginReturnPromise),
    ]

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HealthReader.available])
    }

    /// Plain-language screen first, then Apple's own permission sheet. Read only: we never ask to write.
    @objc func requestAccess(_ call: CAPPluginCall) {
        guard HealthReader.available else { call.resolve(["shown": false]); return }
        DispatchQueue.main.async {
            let alert = UIAlertController(
                title: "Connect Apple Health?",
                message: "Home Hub reads your steps, sleep, body weight, body fat, resting heart rate and workouts from Apple Health "
                    + "(including what Garmin, Oura or other apps write there). It fills in your daily check-in and the Today widget. "
                    + "It only reads. It never writes to Health, and it never shares your health data with anyone.",
                preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Not now", style: .cancel) { _ in call.resolve(["shown": false]) })
            alert.addAction(UIAlertAction(title: "Continue", style: .default) { _ in
                Task {
                    do { try await HealthReader.store.requestAuthorization(toShare: [], read: HealthReader.readTypes) }
                    catch { CAPLog.print("HealthKit authorization failed: \(error)") }
                    HealthBackground.shared.start()
                    call.resolve(["shown": true])
                }
            })
            (self.bridge?.viewController ?? UIApplication.shared.connectedScenes
                .compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }.first)?
                .present(alert, animated: true)
        }
    }

    /// Everything for the last `days` local days, as plain JSON. The mapping to Firestore happens in JavaScript.
    @objc func query(_ call: CAPPluginCall) {
        guard HealthReader.available else { call.reject("Health data is not available on this device"); return }
        let days = min(max(call.getInt("days") ?? 14, 1), 60)
        let start = HealthReader.startOfWindow(days: days)
        Task {
            do {
                async let steps = HealthReader.steps(since: start)
                async let weights = HealthReader.weights(since: start)
                async let fat = HealthReader.bodyFat(since: start)
                async let rhr = HealthReader.restingHr(since: start)
                async let sleep = HealthReader.sleep(since: start)
                async let workouts = HealthReader.workouts(since: start)
                let result: [String: Any] = [
                    "steps": try await steps, "weights": try await weights, "bodyFat": try await fat,
                    "restingHr": try await rhr, "sleep": try await sleep, "workouts": try await workouts,
                ]
                call.resolve(result)
            } catch {
                call.reject("Health query failed: \(error.localizedDescription)")
            }
        }
    }

    /// Water per local day in ml for the last `days` days: {days: [{date, ml}]}. Read only.
    @objc func waterByDay(_ call: CAPPluginCall) {
        guard HealthReader.available else { call.reject("Health data is not available on this device"); return }
        let days = min(max(call.getInt("days") ?? 7, 1), 60)
        Task {
            do { call.resolve(["days": try await HealthReader.water(since: HealthReader.startOfWindow(days: days))]) }
            catch { call.reject("Water query failed: \(error.localizedDescription)") }
        }
    }

    /// The web side hands over the numbers for the widget; we store them in the App Group and refresh the widget.
    @objc func setSummary(_ call: CAPPluginCall) {
        TodayCache.update { s in
            if let k = call.getString("dateKey"), k == TodayCache.todayKey() {
                s.steps = call.getInt("steps")
                s.sleepHours = call.getDouble("sleepHours")
            }
            s.nextTitle = call.getString("nextTitle")
            s.nextTime = call.getString("nextTime")
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
