/* Run ONCE after "npx cap add android":  node setup-android.js
   1) copies the alarm sounds into the Android project
   2) adds the permissions needed for exact alarms, vibration and notifications */
const fs = require('fs'), path = require('path');
const main = path.join('android', 'app', 'src', 'main');
const manifest = path.join(main, 'AndroidManifest.xml');
if (!fs.existsSync(manifest)) { console.error('Android project not found. Run: npx cap add android'); process.exit(1); }

fs.mkdirSync(path.join(main, 'res', 'raw'), { recursive: true });
const wavs = fs.readdirSync('resources').filter(f => /^alarm_[a-z]+\.wav$/.test(f));
wavs.forEach(f => fs.copyFileSync(path.join('resources', f), path.join(main, 'res', 'raw', f)));
console.log('Alarm sounds copied: ' + wavs.join(', '));

let x = fs.readFileSync(manifest, 'utf8');
const perms = [
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-permission android:name="android.permission.VIBRATE" />',
  '<uses-permission android:name="android.permission.WAKE_LOCK" />',
  '<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />',
  '<uses-permission android:name="android.permission.USE_EXACT_ALARM" />',
  '<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />'
];
const add = perms.filter(p => !x.includes(p.match(/android:name="([^"]+)"/)[1]));
if (add.length) {
  x = x.replace(/(\s*)<application/, '\n    ' + add.join('\n    ') + '\n$1<application');
  fs.writeFileSync(manifest, x);
}
console.log('Permissions added: ' + (add.length || 'already there'));
console.log('Done. Next: npx cap sync android');
