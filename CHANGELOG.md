# Changelog

## 0.9.4 (beta), 2026-12-09

- Themes that move: six new ready-made themes in Appearance → More themes, marked "Animated" on their tiles. Sakura drift (drawn cherry blossom petals and flowers falling), Twinkle night (twinkling stars and a shooting star now and then), Drifting clouds, Soda pop (rising bubbles), Snow day (falling snow) and Aurora (shifting northern lights). They move slowly, behind your events, at a gentle 30 frames a second (your monitor's full rate on High), and rest whenever StephsCal rests (a full-screen app, a covered desktop, a locked PC, battery saver). Measured at Medium: well under 1% CPU and GPU
- Your own themes can move too: `@keyframes` and `animation` work in the theme maker's CSS box, and each theme's animations are kept apart from the others'
- A new Verse widget: a Bible verse that changes every day or every hour, or one you keep. Pick a topic (love, hope, peace and rest, strength, comfort, joy and thanks, faith and trust, wisdom and kindness, or all of 1 Corinthians 13 in order) from 354 well-loved verses, built in and offline in four free translations: the Berean Standard Bible, King James Version, World English Bible and American Standard Version. Or add your own verses (from any translation you have) in the widget's options. Lay it out like a book (the reference as a bold heading above the verse, in the new Crimson Pro font) or as a quote with an accent line, and show the verse and reference, the verse only, or the reference only. The text sizes itself to fit, and it works in combos too
- Every widget can have its own theme (Look → Theme: a built-in one or one of yours) and can drop its card for just the content on your desktop, fully see-through (Look → No card). A soft glow in the theme's own color keeps the text readable on any wallpaper
- A new built-in font, Crimson Pro, a book serif
- "Pet animation" under Settings → Performance is now "Animation" and covers animated themes as well: they stand still at Light, and when Windows' animation effects are off

## 0.9.3 (beta), 2026-12-04

- A new color picker for custom colors: drag a shade and hue, type a hex code, or pick a color from anywhere on your screen (your wallpaper, a web page, any app) with the eyedropper. Click to pick; Esc stops. The old one didn't open from StephsCal's windows
- StephsCal has its own right-click menu instead of the browser's (Back, Refresh, Print). In edit mode, right-click a widget for its options, look, Interactive, Locked, Duplicate and Remove, or the empty desktop for Add widget, snapping and Done editing. In the Settings window, right-click one of your themes to rename, duplicate, export or delete it (or a built-in theme to start a new one from it), a widget on the Widgets page or its box on the display map for Interactive, Locked, Move to another display and Remove, a calendar for its actions, or a saved profile to apply, update, rename or delete it. Anywhere else nothing opens. Outside edit mode, right-clicking a widget does nothing
- Duplicate a widget from its right-click menu in edit mode: the copy keeps its look and options
- A new pet: a pug. He sits like a proper gent or lounges with his paws crossed, naps curled up in a ball or stretched out stiff as a board, barks at error popups instead of getting scared, and mostly stays put watching your pointer with a pug head tilt
- Widgets and the Settings window no longer highlight text when you click or drag across them

## 0.9.2 (beta), 2026-12-03

- Pages in the Settings window slide in gently when you open them, and so do the sections on the Settings page (turned off when Windows' "Animation effects" is off)

## 0.9.1 (beta), 2026-12-02

- Checks that installed copies update themselves. No other changes

## 0.9.0 (beta), 2026-12-02

The first public release.

### Calendars

- Google Calendar and Outlook through their iCal links, plus any other iCal (.ics) link
- Links are kept in Windows Credential Manager; events are cached on your PC, encrypted, so widgets work offline
- Refreshes every 5, 15, 30 or 60 minutes (each calendar can have its own) and right after your PC wakes
- Recurring events, moved and cancelled occurrences, all-day events and time zones, including Outlook's Windows zone names
- Holidays built in: your country's public holidays for 230+ countries, with or without observances, plus optional Christian, Hindu, Jewish, Muslim and Orthodox holidays
- Points out links that only share when you're busy, and how to get event names instead
- A setup guide that walks you through getting your calendar link from Google or Outlook

### Widgets

- 17 widgets in small, medium, tall and large sizes: month, month + next event, two months, week strip, week view, upcoming, today timeline, up next, clock + next event, big date, countdown, free time, birthdays, next holiday, days together, photo frame and a pet
- Combo widgets: up to 4 widgets in one, side by side, stacked or as a grid, as one card or separate cards with their own styles, with 7 presets
- Interactive widgets: click an event for its details and open it in Google Calendar or Outlook, page through months, scroll lists. Pin an event's card to the desktop; it goes away when the event ends
- Pets: a pixel-art panda, otter, cat, Yorkie or Chihuahua with its own habits. It wanders, naps and plays, follows your pointer for a while, waves when clicked, jumps when an error popup appears in any app, and showers hearts when rubbed
- A Sticker widget for a cute sticker on its own

### Look

- 8 themes: Glass, Frost, Dark, Midnight, Paper, Solid color, Minimal and Match Windows
- Accent color, opacity, roundness, border, shadow, font, text color and size, number weight, event style, today marker, week numbers, weekend highlight, spacing and more, with a live preview
- Four glass styles: Classic, SVG liquid glass, Shader liquid glass and Clear shader glass, with Bend, Frost, Color fringe, Shine and Edge thickness sliders. Over Wallpaper Engine or Lively, glass turns into clear glass so the moving wallpaper shows through
- Color tint: make every widget's background pink, black, red or any color, on any theme, with a strength slider. A widget can follow it, skip it or have its own
- 12 ready-made themes (Appearance -> More themes): Taped paper, Notebook, Strawberry milk, Cloud nine, Lavender dream, Mint choco, Peach soda, Bubblegum, Sakura, Lemonade, Starry night and Retro terminal. Picking one adds a copy to your themes to change as you like
- Your own themes: pick the built-in theme underneath, the background, text, accent and border colors, and add CSS for anything else (Apply or Ctrl+Enter). Export a theme to share it and import one from a file. Theme CSS can't load anything from the internet
- Each widget can have its own look: ribbon and lace frames, a picture behind it, pixel stickers or your own pictures as stickers, and its own font
- 30+ fonts built in, so nothing is downloaded

### On your desktop

- Widgets live behind your desktop icons, or float just above the wallpaper. Works with Wallpaper Engine and Lively. If placing them behind the icons fails, StephsCal floats them instead and says why
- Edit mode (Ctrl+Alt+W or the tray): drag widgets, snap to a grid, smart alignment guides, nine one-click positions, arrow-key nudging and locking
- Multiple monitors; widgets keep their proportions on laptops, vertical, ultrawide and 4K screens
- Rests while an app is full screen, while windows cover the desktop, while you're away or the PC is locked, and on battery saver
- Light on your PC: all windows share one page process, it runs in Windows' efficiency mode, and Low, Medium and High performance settings decide how often it does anything in the background
- A background app: never on the taskbar or in Alt+Tab

### Settings window

- Calendars, Widgets (with a map of your displays), Appearance, Profiles (save, apply, export and import layouts, never with calendar links) and Settings
- Dark or light, or match Windows
- 10 languages: English, Spanish, Portuguese (Brazil), Chinese (Simplified), Hindi, French, German, Japanese, Russian and Indonesian, for everything you read, including the tray menu, notifications and the installer. Follows Windows' language until you pick one

### Install and updates

- Per-user installer; no admin rights needed
- Starts the moment you sign in to Windows (a sign-in task, removed again when you uninstall)
- Signed updates from GitHub Releases. StephsCal lets you know when there's a new version and only installs it when you say so, unless you turn on "Install updates automatically"

### Privacy

- No accounts, ads, analytics, tracking or crash reporting. StephsCal only goes online to download your calendars, the holiday calendars you chose, and to check for updates. See PRIVACY.md
