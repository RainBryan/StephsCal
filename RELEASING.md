# Releasing StephsCal

## Build an installer on your PC (private use)

```bash
npm install
npm run tauri build
```

The installer is `src-tauri/target/release/bundle/nsis/StephsCal_<version>_x64-setup.exe`. Copy it to another PC and run it. It installs for the current user only (no admin prompt), adds a Start menu entry and an uninstaller, and starts StephsCal with Windows.

To update a PC that already has StephsCal, run the newer installer. Settings, widgets and calendar links are kept (they live in `%APPDATA%\com.stephscal.app`, `%LOCALAPPDATA%\com.stephscal.app` and Windows Credential Manager, not in the install folder).

Builds made this way have **automatic updates switched off**: they never contact GitHub.

## Update signing key (one time)

Automatic updates are signed, so a fake update can't be installed. Create the key once, outside the project folder, in Windows Terminal (PowerShell). Use `npx.cmd` because PowerShell may block `npx` scripts. You can paste the password at the hidden prompt with Ctrl+V.

```bash
npx.cmd tauri signer generate -w "$env:USERPROFILE\.stephscal\update-signing.key"
```

- `update-signing.key` is **private**. Never commit it. Back it up together with its password; if it's lost, existing installs can't receive updates.
- The contents of `update-signing.key.pub` go in `src-tauri/tauri.conf.json` -> `plugins.updater.pubkey` (already done for the current key).

## Publishing on GitHub (when you're ready)

1. Create the GitHub repository and push `main`. The **CI** workflow runs tests on every push.
2. In the repository's Settings -> Secrets and variables -> Actions, add:
   - `TAURI_SIGNING_PRIVATE_KEY`: the contents of `update-signing.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: its password
3. Set the new version everywhere at once, and move the `Unreleased` notes in `CHANGELOG.md` under it. Commit both.

   ```bash
   npm run set-version -- 1.0.0
   ```
4. Tag and push:

   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

5. The **Release** workflow checks that the tag matches the version and the signing secret is there, then builds a signed installer plus `latest.json` and creates a **draft** release. Check it, then publish it. Nothing reaches users until you publish: drafts are invisible to the updater.

## How installed copies update

Only installers built by the Release workflow have updates switched on; they look at `https://github.com/<owner>/<repo>/releases/latest/download/latest.json` (the repository the workflow ran in).

- They check a minute after starting and then every 6 hours.
- **Install updates automatically** (Settings -> General) is **off by default**. While it's off, StephsCal shows a Windows notification the first time it sees each new version, puts a banner at the top of Settings and an item in the tray menu, and installs only when the user selects *Update and restart*.
- If the user turns it on, updates install quietly while they aren't editing widgets or using the Settings window. StephsCal restarts by itself and shows a notification saying it updated.
- Every update is checked against the public key in `tauri.conf.json` before it installs. Settings, widgets and calendar links are kept.

The first public release has to be installed by hand (download the setup .exe from the release); from then on, copies update themselves as above.

## Windows SmartScreen

Unsigned installers show "Windows protected your PC" (More info -> Run anyway). To remove it, sign the installer with a code-signing certificate, for example free open-source signing from SignPath, or Azure Trusted Signing (paid). This is separate from the update signing key above.
