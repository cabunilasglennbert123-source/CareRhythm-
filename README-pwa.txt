CareRhythm - OFFLINE version
Reminder and care system for caregivers of stroke survivors.

What changed from the online (PHP + MySQL) version
- Works with NO internet, NO XAMPP, NO MySQL and NO server code.
- Everything is the same (Today, Reminders, Exercise, Visits, Health, Progress, Profile, Emergency, themes).
- Only the login changed: email + password is replaced by an OPTIONAL 4-digit PIN lock.
  Open Settings > PIN lock to turn it on. No PIN = the app opens straight to Today.
- New Settings page: PIN lock, Backup (export / import a file), Erase all data.

All care data is saved on the phone (browser storage). Nothing is sent anywhere.

HOW TO TEST ON YOUR COMPUTER (XAMPP)
1. Copy the CareRhythm folder to C:\xampp\htdocs\
2. Start Apache only (MySQL is not needed any more).
3. Open http://localhost/CareRhythm/   (press Ctrl+F5 once)
   Do not double-click index.html: the offline feature needs http://localhost or https.

HOW TO PUT IT ON A PHONE (works offline after the first open)
1. Upload the CareRhythm folder to any free HTTPS static host, for example:
   - Netlify Drop (app.netlify.com/drop): drag the folder in, you get a link.
   - GitHub Pages or Cloudflare Pages.
2. On the phone, open that link ONCE while online.
3. Chrome (Android): menu > Install app / Add to Home screen.
   Safari (iPhone): Share > Add to Home Screen.
4. Turn on airplane mode and open the app from the home screen. It still works.

PIN LOCK
- 4 digits. Asked each time the app is opened and after it was away for 2 minutes.
- 5 wrong tries = 30 second wait.
- The lock screen keeps an Emergency button (911 and the FAST signs), so help is never blocked.
- The PIN keeps other people from reading the app. It is not strong encryption.
- Forgot the PIN? The lock screen has "Recover access": restore a backup file you exported earlier (this turns the PIN off and brings the data back), or erase the app and start fresh. The PIN itself cannot be shown. The lock screen cannot export data, because that would let anyone bypass the PIN.
- Export a backup right after setting a PIN, and again now and then (Settings > Backup shows the date of the last backup).

ALARM (reminders ring like an alarm)
- When a reminder is due (medicine, exercise, visit, anything), a full-screen alarm opens, the phone rings loudly and vibrates again and again until you press "Stop alarm".
- Buttons: Stop alarm (silence), Snooze 10 min (rings again later), Done (marks that reminder as taken/done).
- Settings > Alarm > "Test alarm" lets you hear it. Turn the phone volume up.
- Tap anywhere in the app once after opening it, so the phone allows sound.
- The screen is kept awake while the alarm rings. Tap "Enable alerts" on Today so a notification repeats too.
- If the phone slept and a reminder time passed (up to 30 min), the alarm rings when the app is opened again.
- LIMIT: a web app cannot ring when it is fully closed or the phone is locked. Keep the app open, or also set a phone alarm for medicine that must not be missed. On iPhone, the silent switch can mute the sound.

BACKUP
- Data lives only on the phone. If browser data is cleared or the phone is replaced, it is gone.
- Settings > Backup > Export gives a .json file. Import it on the new phone.
- Data from the old MySQL version is not moved over automatically.

PRINT REPORT
- Settings > Print report: choose a period (all data, 7, 30 or 90 days) and press Print report.
- Prints the profile, medicines/reminders with doses taken, health log, visits and exercise. Choose "Save as PDF" to keep a file.

OTHER NOTES
- Times use the phone's own clock and timezone.
- Fonts are downloaded once when the app is first opened online, then kept for offline use. Without them the app uses the phone's normal font.
- The Emergency button uses 911. To change it, search for tel:911 in assets/carerhythm.js.
- When you update the files, change CACHE = 'carerhythm-offline-v1' in sw.js to the next number (now v11) so phones pick up the new version.

SAFETY
Educational project, not a medical device. Exercise routines are general and gentle examples; only do what the therapist or doctor approved, and stop if there is pain, dizziness or breathlessness. Blood pressure labels are general reference only. Do not rely on this app as the only medicine reminder.
