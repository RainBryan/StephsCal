# Privacy policy

StephsCal is a free, open-source app that shows your calendars on your Windows desktop. It's built so your calendars stay on your PC. This page explains exactly what it stores, what it sends, and to whom.

**In short:** StephsCal has no accounts, ads, analytics, tracking or crash reporting. It goes online for three things only: to download your calendars from your calendar providers, to download the public holiday calendars you've chosen from Google, and to check GitHub for StephsCal updates. Nothing about you or your events is sent to the people who make StephsCal, or to anyone else.

## What StephsCal stores on your PC

| What | Where | Notes |
| --- | --- | --- |
| Your calendar links (the private iCal addresses you paste in) | Windows Credential Manager, as entries named `StephsCal` | Treated like passwords. They're never written to StephsCal's settings file or logs. |
| Your calendars' events | `%LOCALAPPDATA%\com.stephscal.app\calendar-cache` | Encrypted with Windows' own data protection, so only your Windows account can read them. Kept so widgets work offline. |
| Your settings | `%APPDATA%\com.stephscal.app\settings.json` | Widget layout and look, saved profiles, and each calendar's name and color. No links and no events. Your own widget themes (their colors and CSS) are saved here too, and if you use a Photo frame, its folder's location on your PC. |
| Pictures you put behind widgets, and your own stickers | `%LOCALAPPDATA%\com.stephscal.app\widget-pictures` | A copy of each picture you choose in a widget's Look panel or add as a sticker, so it keeps working even if you move the original. Copies nothing uses any more (including stickers you remove) are deleted. They never leave your PC. |
| A crash note, only if the app ever crashes | `%LOCALAPPDATA%\com.stephscal.app\crash.log` | Where in StephsCal's code it went wrong and when. Nothing about your calendars or settings. It never leaves your PC; you can delete it any time. |

## What StephsCal sends, and to whom

- **Your calendar providers** (for example Google Calendar, Outlook, or whoever hosts a calendar link you added). StephsCal downloads each calendar from its own link, at the refresh interval you choose and after your PC wakes up. Each provider sees a normal web request from your PC: your IP address, the link itself, and the app name and version (`StephsCal/x.y.z`). Your calendar data never passes through anyone else.
- **Google, for holidays.** During setup StephsCal adds Google's public holiday calendar for the country set in Windows (Settings → Time & language → Region). You can pick another country, add religious holiday calendars, or turn holidays off on the Calendars page. These are public calendars anyone can subscribe to, so the request contains nothing about you: Google sees your IP address and which holiday calendar is being downloaded (for example "Holidays in United States"), once a day. With holidays turned off, StephsCal doesn't contact Google unless you've added a Google calendar of your own.
- **GitHub** (published versions only). StephsCal checks GitHub Releases for a new version a minute after it starts and then every 6 hours. GitHub sees a normal web request from your PC, including your IP address. Nothing about you or your calendars is included. Updates are only downloaded when you choose to install one, or when you've turned on "Install updates automatically".

That's everything: StephsCal makes no other network connections. Its windows are drawn by Microsoft Edge WebView2, a part of Windows; that component follows Microsoft's own privacy settings and statement.

## Photo frame

The Photo frame widget shows pictures from a folder you choose on your PC. StephsCal reads them straight from that folder to show them; it doesn't copy, upload or send them anywhere, and it can't read any other folder.

## Things you start yourself

- **"Open in Google Calendar" / "Open in Outlook"** on an event, and the help links in the setup guide, open a page in your web browser. From there your browser and that service handle it.
- **Export settings** (Settings → Profiles) saves your layout and look to a file you choose. It never includes your calendars or their links.
- **Export theme** (Appearance, on one of your own themes) saves that theme's name, colors and CSS to a file you choose, so you can share it. Importing a theme only reads the file you pick.

## Your own themes

A theme's CSS only changes how widgets look. Before it's used, StephsCal removes anything that could load from the internet (outside pictures, fonts and `@import`), so a theme you import can't make your PC contact anyone.

## Removing your data

- **Removing a calendar** in Settings → Calendars deletes its link from Credential Manager and its cached events.
- **Uninstalling** removes the app. If you tick "Delete the application data" in the uninstaller, your settings and cached events are removed too. Any calendar links you didn't remove first can be deleted in Windows: Control Panel → Credential Manager → Windows Credentials → entries starting with `StephsCal`.

## Other services

Your calendar providers and GitHub have their own privacy policies, which cover what they do with the requests your PC sends them. StephsCal has no control over those services.

## Account sign-in

StephsCal doesn't currently offer signing in with a Google or Microsoft account. If that's added in the future, this page will be updated first to explain exactly what access it uses and why.

## Changes and questions

Changes to this policy are published with the app's source code, so every change is visible in the project's history. For questions, open an issue on the project's GitHub page. To report a security problem privately, see [SECURITY.md](SECURITY.md).
