#!/usr/bin/env node
// Notes sent from inside the game (src/game.js). Run from the worker folder, after `npm install` once.
//
//   node tools/feedback.mjs list                 the newest 50 notes, each on a few lines
//   node tools/feedback.mjs replay <number> [file]   writes that note's replay as a .tapelog, which the game's
//                                                `tape-replay` and `--trinity-replay` play back
//   node tools/feedback.mjs delete <number>      deletes the note and its replay, when its player asks (they were shown the number)
//
// Add --local to work on `wrangler dev --local`'s store, and --persist-to <folder> for one kept elsewhere.
// It uses wrangler's own Cloudflare login (`npx wrangler login`); it holds no key or token. A replay is a stranger's file:
// it is unzipped up to a size and written as text, never run.

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const MOST_UNZIPPED = 200_000_000;
const args = process.argv.slice(2);
const where = take("--local") ? ["--local"] : ["--remote"];
const persist = args.indexOf("--persist-to");
if (persist >= 0) where.push(...args.splice(persist, 2));
const [command, ref, file] = args;

function take(flag) {
  const at = args.indexOf(flag);
  if (at >= 0) args.splice(at, 1);
  return at >= 0;
}

function sql(text) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const bin = join(dirname(createRequire(import.meta.url).resolve("wrangler/package.json")), "bin", "wrangler.js");
  const run = spawnSync(process.execPath, [bin, "d1", "execute", "projecttrinity-forms", ...where, "--json", "--command", text],
    { cwd: root, encoding: "utf8", maxBuffer: 64_000_000 });
  if (run.status !== 0) throw new Error((run.stderr || run.stdout || "wrangler failed").trim());
  return JSON.parse(run.stdout)[0].results;
}

function numbered() {
  if (!/^[A-HJ-NP-Z2-9]{10}$/.test(ref || "")) throw new Error("Give the note's number: ten letters and digits.");
  return ref;
}

try {
  if (command === "list") {
    const rows = sql(`SELECT m.ref, m.created_at, m.kind, m.version, m.message, m.report_code, COUNT(p.piece) AS pieces
      FROM messages m LEFT JOIN replay_pieces p ON p.ref = m.ref WHERE m.source = 'game' GROUP BY m.id ORDER BY m.id DESC LIMIT 50`);
    for (const row of rows)
      console.log(`${row.ref}  ${row.created_at}  ${row.kind}  ${row.version}${row.pieces ? "  with a replay" : ""}\n  ${row.message.replaceAll("\n", "\n  ")}\n  ${row.report_code}\n`);
    if (!rows.length) console.log("No notes from the game yet.");
  } else if (command === "replay") {
    // One piece a call: each is up to 1.9 MB.
    const count = sql(`SELECT COUNT(*) AS n FROM replay_pieces WHERE ref = '${numbered()}'`)[0].n;
    if (!count) throw new Error("That note has no replay, or it is past its 90 days.");
    let text = "";
    for (let piece = 0; piece < count; piece++) text += sql(`SELECT data FROM replay_pieces WHERE ref = '${ref}' AND piece = ${piece}`)[0].data;
    const to = file || `${ref}.tapelog`;
    writeFileSync(to, gunzipSync(Buffer.from(text, "base64"), { maxOutputLength: MOST_UNZIPPED }), { flag: "wx" });
    console.log(`Wrote ${to}`);
  } else if (command === "delete") {
    const gone = sql(`DELETE FROM messages WHERE ref = '${numbered()}' AND source = 'game' RETURNING id`);
    sql(`DELETE FROM replay_pieces WHERE ref = '${ref}'`);
    console.log(gone.length ? "Deleted from the store. Its mail in the project mailbox is deleted by hand." : "No note has that number.");
  } else throw new Error("Use list, replay <number> [file] or delete <number>.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
