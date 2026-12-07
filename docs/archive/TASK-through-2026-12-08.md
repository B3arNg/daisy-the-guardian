# Completed Daisy work

## Item 28 · Calendar and device reminders

The feature branch shares the existing owner reminder UUID and UTC deadline between calendar and clock. Use an empty, VAPID-authenticated Web Push wake and a device capability to recheck eligibility before showing a private notification. A minute scheduler runs separately from room tabs. The local host can call the dispatcher on loopback. Hosted activation uses Supabase Cron only when delivery is due. Vercel Hobby cron cannot meet minute deadlines. Keep the existing period-day table independent. [Design, sources and activation][item28-setup]

Brave 158.1.100.62 on Windows 11 received an ordinary FCM reminder with the app tab closed. Opening its native tile returned to the signed-in reminder slip. The 01:09 reminder reached Windows 0.53 seconds after its UTC deadline. Build `m_7ZlxnMUMw2XgoUu0fqb` served app revision `88b2e7bc5285d79fa7ce1ca244e675567d9bf348`. [Isolated evidence][item28-evidence]

[item28-setup]: ../exec-plans/completed/room-reminder-push.md
[item28-evidence]: ../../temp-artifact/reminder-push/report.md
