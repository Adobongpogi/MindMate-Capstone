<<<<<<< HEAD
# MindMate Student App

## Local Expo Startup

Default local startup uses Expo offline mode on port `8082`:

```bash
npm start
```

You can also double-click:

```text
start-expo-8082.bat
```

If Metro cache needs to be cleared, run:

```bash
npm run start:clear
```

For localhost-only development, run:

```bash
npm run start:localhost
```

Do not use `--tunnel` or `--lan` in the restricted/offline environment. Those modes can trigger Expo or ngrok network checks and fail with `CommandError: [Network] fetch failed`.

After restarting Metro, scan the latest QR code shown by Expo. Do not reuse an old Expo link such as `exp://192.168.1.3:8081`; it points to the previous port and will time out.

If Expo Go shows `The request timed out` for `exp://192.168.1.3:8082`, Metro is running but the phone cannot reach the laptop. Keep the `npm start` terminal open, make sure the phone and laptop are on the same Wi-Fi, and allow Node.js/Expo through Windows Firewall on Private networks. If needed, run PowerShell as Administrator and allow Metro port `8082`:

```powershell
netsh advfirewall firewall add rule name="MindMate Expo Metro 8082" dir=in action=allow protocol=TCP localport=8082
```

Or double-click this helper and approve the Administrator prompt:

```text
allow-expo-firewall-8082.bat
```
=======
MindMate is a modern mental wellness and counseling support application designed to help students manage their emotional well-being in a safe and supportive environment. The app allows users to book counseling appointments, monitor mood insights, access wellness resources, receive mental health tips, and connect with counselors when needed.

Built with a clean and user-friendly interface, MindMate focuses on promoting mental health awareness, emotional support, stress management, and student wellness through technology. The system also includes secure Firebase authentication, real-time appointment management, notifications, and responsive design for both mobile and web platforms.

Features
Student counseling appointment booking
Mood tracking and mood insights
Mental health tips and wellness categories
Counselor support system
Notifications and reminders
Firebase authentication and email verification
Real-time database synchronization
Responsive modern UI/UX
Secure admin and counselor management
Technologies Used
React / Vite
Firebase Authentication
Firestore Database
Firebase Storage
Tailwind CSS
JavaScript
>>>>>>> 3ac8e1fc8ff217778d7123a6ab4dffc380ca2c13
