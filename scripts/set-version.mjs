// Sets the app version everywhere it lives, for a release:
//   npm run set-version -- 1.0.0
// Updates package.json, package-lock.json, src-tauri/tauri.conf.json,
// src-tauri/Cargo.toml and src-tauri/Cargo.lock.
import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  console.error("Usage: npm run set-version -- 1.2.3");
  process.exit(1);
}

const edit = (path, pattern) => {
  const text = readFileSync(path, "utf8");
  if (!pattern.test(text)) throw new Error(`no version found in ${path}`);
  pattern.lastIndex = 0;
  writeFileSync(path, text.replace(pattern, `$1${version}$2`));
  console.log(`${path}: ${version}`);
};

edit("package.json", /("version":\s*")[^"]+(")/);
// package-lock.json has it twice: at the top and under packages[""].
edit("package-lock.json", /("name":\s*"stephscal",\s*"version":\s*")[^"]+(")/g);
edit("src-tauri/tauri.conf.json", /("version":\s*")[^"]+(")/);
edit("src-tauri/Cargo.toml", /^(version\s*=\s*")[^"]+(")/m);
edit("src-tauri/Cargo.lock", /(name = "stephscal"\r?\nversion = ")[^"]+(")/);
