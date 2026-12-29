# What this fork adds

A personal fork of [T3 Code](https://github.com/pingdotgg/t3code), used mostly from an Android phone connected to a server on a PC. It is not affiliated with or endorsed by T3 Tools. This page lists the features it should have, how each one should behave, and how far along it is.

The fork's work lives on the `noam` branch, which starts from the `v0.1.18` release. `main` follows upstream.

## Status

| #   | Feature                                                         | Status                    |
| --- | --------------------------------------------------------------- | ------------------------- |
| 1   | [Its own Android app](#1-its-own-android-app)                   | Planned                   |
| 2   | [Background attachment downloads](#2-background-downloads)      | Planned                   |
| 3   | [Storage screen](#3-storage-screen)                             | Planned                   |
| 4   | [Finished threads sync by themselves](#4-finished-threads-sync) | Partly in upstream        |
| 5   | [Full thread titles](#5-full-thread-titles)                     | Planned                   |
| 6   | [Project name under the title](#6-project-name)                 | In upstream, off at first |
| 7   | [Easier compaction size](#7-compaction-size)                    | Planned                   |
| 8   | [Simpler server and desktop setup](#8-server-and-desktop-setup) | Being looked into         |

## 1. Its own Android app

- Has its own name, icon and package id, so it installs next to the official app. Upstream's [trademark policy](TRADEMARK.md) requires this too.
- Never takes over-the-air updates from the official app, because they would replace the fork's changes.
- Pairs with a normal T3 Code server, including over a private network such as Tailscale.
- Push notifications and T3 Connect depend on upstream's own accounts, so they may not work.

## 2. Background downloads

Today a file has to be opened to be downloaded. Leaving that screen stops the download, and nothing is kept.

- Every file card in a chat has a download button (↓), including files on messages that also have text.
- A download runs in the background. You can read other threads, use the rest of the app, or leave the app.
- Several files download at the same time. Each card shows its own progress and a cancel button (✕).
- After a lost connection, the download continues from where it stopped. If it can't, the card says how far it got and offers a retry (↻).
- Files are saved in the app's permanent storage and stay until you delete them. They are never downloaded twice.
- After the download, the button turns into Open (↗), and the card says "Downloaded". It must not look like share or upload.
- Sharing stays where it was: long-press the card, or open the file.

Upstream suggestion: [discussion #68376](https://github.com/pingdotgg/t3code/discussions/68376). Related upstream work: [#65994](https://github.com/pingdotgg/t3code/pull/65994) keeps Android downloads running after you leave the app, and [#62181](https://github.com/pingdotgg/t3code/pull/62181) shows the button on more cards.

## 3. Storage screen

This replaces Settings → About → Client Storage, which shows little and is hard to find.

- Is on the main Settings list, named Storage.
- Shows the total space used, with a bar split by type.
- Lists what takes space: downloaded files, offline threads, and drafts and unsent messages.
- Lists downloaded files with the largest first. Each one can be opened or deleted.
- Can remove all downloaded files, or clear offline threads. Neither touches drafts or unsent messages.
- Uses the normal T3 Code theme.

## 4. Finished threads sync

Opening a finished thread should show its last reply at once, with no waiting.

- When threads finish, the app saves their latest messages without being asked.
- Leaving a screen or the app doesn't make it start over.
- After the app was closed or offline, it catches up by itself.
- While the app is closed, Android wakes it from time to time to catch up. Android decides exactly when.

`v0.1.18` already saves finished threads, but only while the app is running, and at most eight at a time. Upstream work to build on: [#62754](https://github.com/pingdotgg/t3code/pull/62754) raises that to 24 and waits for a connection, and [#68340](https://github.com/pingdotgg/t3code/pull/68340) covers threads that finish right after you leave them. Upstream request: [discussion #34976](https://github.com/pingdotgg/t3code/discussions/34976).

## 5. Full thread titles

Titles in the thread list wrap onto as many lines as they need and never end in "…". Upstream stops at two lines.

## 6. Project name

Each row in the thread list can show its project's name in small text below the title. Upstream has this under Settings → Appearance → Thread rows, but hides it at first. The fork shows it from the start.

## 7. Compaction size

Compaction is when a long thread is summarized to free up the model's context. Changing when it happens should take a tap or two from the message box, next to the model, and apply to that thread.

Today the only control is "Auto-compact after", in the settings of each Claude provider. Codex needs an edit to its config file. An earlier attempt to build on: [feat/per-thread-auto-compact](https://github.com/asherflynt/t3code/tree/feat/per-thread-auto-compact).

This probably needs a change in the server, so the PC would have to run the fork too.

## 8. Server and desktop setup

One `t3` command should work from any terminal, and the server should run in the background, start with the PC and stay on the same version as the desktop app. Nothing should have to be started from inside a T3 Code folder.

## Keeping up with upstream

Upstream changes quickly, so each feature stays in its own small commits. To update, rebase `noam` onto the newest release tag, then run the checks and build again.
