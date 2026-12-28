-- UI 284: feedback sent from inside the game (src/game.js). A note is a row of messages like the Contact page's, with no email:
--   source   'game' for a note the game sent, '' for the Contact page's
--   version  the game's version
--   ref      the note's own number, made at random by the game and shown to the player, who names it to have the note deleted
ALTER TABLE messages ADD COLUMN source TEXT NOT NULL DEFAULT '' CHECK (source IN ('', 'game'));
ALTER TABLE messages ADD COLUMN version TEXT NOT NULL DEFAULT '';
ALTER TABLE messages ADD COLUMN ref TEXT;
CREATE UNIQUE INDEX messages_ref ON messages (ref) WHERE ref IS NOT NULL;

-- The run's replay, only when the player switched it on: gzip in base64, in pieces a row can hold. Deleted 90 days after it came.
CREATE TABLE replay_pieces (
  ref        TEXT    NOT NULL,
  piece      INTEGER NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  size       INTEGER NOT NULL,   -- characters of data, so the store's whole size is read without reading the replays
  data       TEXT    NOT NULL,
  PRIMARY KEY (ref, piece)
);

-- How many notes came today, from everyone and from each sender. A sender is a hash salted with that day's salt, never an address,
-- and both tables are emptied of a day once it is over.
CREATE TABLE game_days (
  day  TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  n    INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE game_senders (
  day    TEXT    NOT NULL,
  sender TEXT    NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (day, sender)
);
