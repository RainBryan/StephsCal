/**
 * Sentences the Rust side can send the UI (errors, the placement note),
 * listed so they're translated: the UI shows them through t(), which finds
 * them by their English text. rustMessages.test.ts checks this list matches
 * the Rust source.
 */
import { msg } from "../i18n";

export const RUST_MESSAGES = [
  msg("Another app is already using that shortcut. Choose a different one first."),
  msg("Another app is already using that shortcut. Try a different one."),
  msg("Couldn't check for updates. Check your internet connection and try again."),
  msg("Couldn't find StephsCal's folder."),
  msg("Couldn't open that file."),
  msg("Couldn't open your browser."),
  msg("Couldn't reach the calendar. Check your internet connection."),
  msg("Couldn't read that file."),
  msg("Couldn't save the link to Windows Credential Manager."),
  msg("Couldn't use that location."),
  msg("Paste your calendar's iCal link."),
  msg("Pick a PNG, JPG, GIF, WebP or BMP picture."),
  msg("That doesn't look like a link. Copy the whole iCal address and try again."),
  msg("That file is too large to be a StephsCal settings file."),
  msg("That folder isn't used by a photo frame."),
  msg("That key combination isn't supported."),
  msg("That link can't be opened."),
  msg("That link didn't return a calendar. Make sure you copied the iCal (ICS) address, not the regular web link."),
  msg("That picture couldn't be copied."),
  msg("That picture couldn't be opened."),
  msg("That picture is too big (over 25 MB)."),
  msg("The calendar refused the link. It may have been reset; copy the new link and update it."),
  msg("The calendar service asked us to slow down. StephsCal will try again later."),
  msg("The calendar service is having trouble right now. StephsCal will try again."),
  msg("The calendar took too long to respond. StephsCal will try again."),
  msg("The download was interrupted."),
  msg("The update address is invalid."),
  msg("The update couldn't be downloaded. Try again later."),
  msg("The update couldn't be installed. Try again later."),
  msg("This calendar is too large to load (over 25 MB)."),
  msg("This calendar link no longer works. It may have been reset or unpublished."),
  msg("This calendar's link is missing. Remove it and add it again."),
  msg("Unknown calendar."),
  msg("Updates aren't available in this build."),
  msg("Use the https iCal link (it should start with https:// or webcal://)."),
  msg("Windows didn't allow placing widgets behind the icons, so they're floating above the wallpaper instead."),
  msg("You already have the latest version."),
];
