S=$CI_SHOTS
for a in schedule calendar clock; do node tools/test/shot.js "app/index.html#$a" 390 $S/$a-door-390.png; done
node tools/test/shot.js "app/index.html#clock" 390 $S/clock-door-390.png
node tools/test/shot.js "app/clock/index.html#clock-timers" 1440 $S/clock-lap-timers.png
node tools/test/shot.js "app/clock/index.html#clock-reminders" 1440 $S/clock-lap-rem.png
node tools/test/shot.js "app/index.html" 390 $S/today-390.png
