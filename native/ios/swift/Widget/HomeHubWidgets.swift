// Widget extension entry point. Add this file and TodayWidget.swift to the widget target, plus Shared/TodayCache.swift.
import WidgetKit
import SwiftUI

@main
struct HomeHubWidgets: WidgetBundle {
    var body: some Widget {
        TodayWidget()
    }
}
