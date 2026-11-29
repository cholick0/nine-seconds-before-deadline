// main.ts — "Nine seconds before the deadline" entry program.
//
// Copies the entry's POST.json (the X post holding the video) from the
// repository root into the grader's output directory, unchanged.
//
// Environment:
//   MAKEFUN_BOT_DIR     repository root (default: current directory)
//   MAKEFUN_OUTPUT_DIR  output directory (default: /output)
//
// Standard library only. No network access.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const sourcePath = resolve(botDir, "POST.json");
const raw = readFileSync(sourcePath, "utf8");

let post: unknown;
try {
  post = JSON.parse(raw);
} catch (error) {
  throw new Error(`POST.json is not valid JSON: ${(error as Error).message}`);
}

if (typeof post !== "object" || post === null || Array.isArray(post)) {
  throw new Error("POST.json must contain a JSON object with a url field");
}

const url = (post as { url?: unknown }).url;
if (typeof url !== "string") {
  throw new Error(
    `POST.json url must be a string, got: ${JSON.stringify(url)}`,
  );
}

// Validate with the URL parser, not a pattern alone: the host must be
// x.com and the path must be /<handle>/status/<numeric id>. A placeholder
// id such as 0 passes the shape check; the real id replaces it before the
// entry is submitted.
let parsed: URL;
try {
  parsed = new URL(url);
} catch {
  throw new Error(`POST.json url is not a valid URL: ${JSON.stringify(url)}`);
}
const [, handle, segment, statusId] = parsed.pathname.split("/");
if (
  parsed.protocol !== "https:" ||
  parsed.hostname !== "x.com" ||
  !handle ||
  segment !== "status" ||
  !/^\d+$/.test(statusId ?? "")
) {
  throw new Error(
    `POST.json url must look like https://x.com/<handle>/status/<id>, got: ${JSON.stringify(url)}`,
  );
}

// Never delete or recreate the output folder: the grader mounts it as a
// volume. Only create it when it is missing (local runs), then write the
// file inside it.
if (!existsSync(outDir)) {
  mkdirSync(outDir, { recursive: true });
}

const destPath = join(outDir, "POST.json");
const written = `${JSON.stringify(post, null, 2)}\n`;
writeFileSync(destPath, written, "utf8");

// Read the copy back and confirm it parses to the same value: a silent
// partial write must fail loudly instead of handing the grader a bad file.
const roundTripped = JSON.parse(readFileSync(destPath, "utf8")) as unknown;
if (JSON.stringify(roundTripped) !== JSON.stringify(post)) {
  throw new Error(`Verification failed: ${destPath} differs from POST.json`);
}
console.log(`Wrote and verified ${destPath} for ${url}`);
