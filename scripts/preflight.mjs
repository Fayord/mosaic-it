import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXPECTED_PERSONAL_ACCOUNT_ID = "681ac8f08fafd7ce454791af3e10cd10";
const FORBIDDEN_TAATUA_ACCOUNT_ID = "3654dc7bb026f963b6f624779096a753";

const rawConfig = readFileSync(path.join(rootDir, "wrangler.jsonc"), "utf8");
const stripped = rawConfig.replace(/^\s*\/\/.*$/gm, "");
const parsed = JSON.parse(stripped);

if (parsed.account_id === FORBIDDEN_TAATUA_ACCOUNT_ID) {
  console.error("FATAL: wrangler.jsonc points to TaaTua account instead of Personal account.");
  process.exit(1);
}

if (parsed.account_id !== EXPECTED_PERSONAL_ACCOUNT_ID) {
  console.error(
    `FATAL: wrangler.jsonc account_id must be ${EXPECTED_PERSONAL_ACCOUNT_ID}, got ${String(parsed.account_id)}`,
  );
  process.exit(1);
}

if (parsed.name !== "mosaic-it") {
  console.error(`FATAL: Expected worker name 'mosaic-it', got '${String(parsed.name)}'`);
  process.exit(1);
}

const distIndex = path.join(rootDir, "dist", "index.html");
if (!existsSync(distIndex)) {
  console.error("FATAL: dist/index.html missing. Run `npm run build` before preflight.");
  process.exit(1);
}

console.log("Preflight OK: mosaic-it pinned to personal Cloudflare account and dist/ verified.");
