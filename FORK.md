# What this fork adds

A personal fork of [T3 Code](https://github.com/pingdotgg/t3code), used mostly from an Android phone connected to a server on a PC. It is not affiliated with or endorsed by T3 Tools. This page lists the features it should have, how each one should behave, and how far along it is.

The fork's work lives on the `noam` branch, which starts from the `v0.1.18` release. `main` follows upstream.

## Status

| #   | Feature                                                         | Status                                      |
| --- | --------------------------------------------------------------- | ------------------------------------------- |
| 1   | [Its own Android app](#1-its-own-android-app)                   | Works                                       |
| 2   | [Background attachment downloads](#2-background-downloads)      | Works on Android                            |
| 3   | [Storage screen](#3-storage-screen)                             | Works                                       |
| 4   | [Finished threads sync by themselves](#4-finished-threads-sync) | Works on Android                            |
| 5   | [Full thread titles](#5-full-thread-titles)                     | Works                                       |
| 6   | [Project name under the title](#6-project-name)                 | Works                                       |
| 7   | [Easier compaction size](#7-compaction-size)                    | Works, per thread only on the fork's server |
| 8   | [Simpler server and desktop setup](#8-server-and-desktop-setup) | Uses upstream's own setup                   |

## 1. Its own Android app

- Has its own name, icon and package id, so it installs next to the official app. Upstream's [trademark policy](TRADEMARK.md) requires this too.
- Never takes over-the-air updates from the official app, because they would replace the fork's changes.
- Pairs with a normal T3 Code server, including over a private network such as Tailscale.
- Leaves its files out of Android's cloud backup, because downloads can be large and the connections hold secrets.
- Push notifications and T3 Connect depend on upstream's own accounts, so they may not work.

## 2. Background downloads

In the official app, a file has to be opened to be downloaded. Leaving that screen stops the download, and nothing is kept.

- Every file card in a chat has a download button (↓), including files on messages that also have text.
- A download runs in the background. You can read other threads, use the rest of the app, or leave the app.
- Several files download at the same time. Each card shows its own progress and a cancel button (✕).
- After a lost connection, the download continues from where it stopped. If it can't, the card says how far it got and offers a retry (↻).
- Files are saved in the app's permanent storage and stay until you delete them. They are never downloaded twice.
- After the download, the button turns into Open (↗), and the card says "Downloaded". It must not look like share or upload.
- Sharing stays where it was: long-press the card, or open the file.

Upstream suggestion: [discussion #68376](https://github.com/pingdotgg/t3code/discussions/68376). Related upstream work: [#65994](https://github.com/pingdotgg/t3code/pull/65994) keeps Android downloads running after you leave the app, and [#62181](https://github.com/pingdotgg/t3code/pull/62181) shows the button on more cards.

## 3. Storage screen

This replaces Settings → About → Client Storage.

- Is on the main Settings list, named Storage.
- Shows the total space used, with a bar split by type.
- Lists what takes space: downloaded files, offline threads, and drafts and unsent messages.
- Lists downloaded files with the largest first. Each one can be opened or deleted. Downloads that stopped partway are listed too, so their space can be freed.
- Can remove all downloaded files, or clear offline threads. Neither touches drafts or unsent messages.
- Uses the normal T3 Code theme.

## 4. Finished threads sync

Opening a finished thread should show its last reply at once, with no waiting.

- When threads finish, the app saves their latest messages without being asked.
- Leaving a screen or the app doesn't make it start over.
- After the app was closed or offline, it catches up by itself.
- While the app is closed, Android wakes it from time to time to catch up. Android decides exactly when, every 15 minutes at best and often later, and not while the battery is low.

`v0.1.18` already saves finished threads, but only while the app is running, and at most eight. The fork includes two open upstream changes: [#62754](https://github.com/pingdotgg/t3code/pull/62754) raises that to 24 and waits for a connection, and [#68340](https://github.com/pingdotgg/t3code/pull/68340) covers threads that finish right after you leave them. Upstream request: [discussion #34976](https://github.com/pingdotgg/t3code/discussions/34976).

## 5. Full thread titles

Titles in the thread list wrap onto as many lines as they need. Upstream stops at two lines. A title can still end in "…" when the server stored it that way: it shortens a long first message until the thread gets a real title.

## 6. Project name

Each row in the thread list can show its project's name in small text below the title. Upstream has this under Settings → Appearance → Thread rows, but hides it at first. The fork shows it from the start.

## 7. Compaction size

Compaction is when a long thread is summarized to free up the model's context. Changing when it happens should take a tap or two from the message box, next to the model, and apply to that thread.

The choice is in the model sheet, under Options:

- **Auto-compact** applies to one thread. The server has to run the fork, because it is the server that offers this option. It comes from [feat/per-thread-auto-compact](https://github.com/asherflynt/t3code/tree/feat/per-thread-auto-compact).
- **Compact after** appears with an official server. It changes the whole Claude account, and restarts its sessions, so the app asks first.

Codex still needs an edit to its config file.

## 8. Server and desktop setup

One `t3` command should work from any terminal, and the server should run in the background, start with the PC and stay on the same version as the desktop app. Nothing should have to be started from inside a T3 Code folder.

The official `t3 service install` already does this, so the fork changes nothing here. It installs the official server; the fork's own server is [deployed separately](#deploying-in-two-steps).

## Building the Android app

`scripts/build-personal-android.sh` builds and signs the APK, and prints where it is. It needs the Android SDK and Java 17 (`JAVA_HOME`).

The first run creates the signing key in `~/.local/share/noam-code`. Back that folder up: Android only installs an update signed with the same key, and without it the app has to be removed first, with everything it saved.

The app still contains T3 Code's artwork inside, so don't publish the APK.

## Deploying in two steps

The version that works keeps running while the new one is tried beside it. Only after the new one is approved does it take over. This is the plan; no server of the fork has been deployed this way yet.

**Server, step 1: try the new one.**

- Run the fork's build as its own systemd user service, with its own data folder and port 3774, so the current server on port 3773 is never touched.
- Pair the phone with it as a second environment. Threads made there stay there, because two servers can't share a data folder.
- Start with empty data. A copy of the real data could run queued messages and scheduled tasks twice. Agents still work on the real project folders, so try it on a throwaway project.

**Server, step 2: switch, after approval.**

- Wait until no agent is working. The switch disconnects everything for a short time.
- Stop the current server, copy its databases, then start the new build on the real data folder and port 3773. Threads, pairings and the address stay the same.
- Keep the old service file, its runtime and the copied databases until the next deployment. To go back, stop the new server, restore the databases and start the old service. Anything written after the switch is lost.
- Run the switch and the way back from a script outside T3 Code. An agent inside it is stopped along with the server.

Don't use `t3 service install` or `t3 update` for the fork: they download the official release. There is also only one such service per user, so installing it for a second data folder replaces the running one.

**Android app.** The official app stays installed next to the fork's, so there is always one that connects. A new build of the fork's app replaces the previous one, so keep the last working APK. Going back to it needs no uninstall while both builds have the same version code.

## Keeping up with upstream

Upstream changes quickly, so each feature stays in its own small commits. To update, rebase `noam` onto the newest release tag, then run the checks and build again.

New texts are in English only. The fork doesn't regenerate the translation catalogs, because every upstream update would then conflict, so `vp run check:changed` reports them as out of date.
