import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shouldDeploy = process.argv.includes("--deploy");
const EXPECTED_PERSONAL_ACCOUNT_ID = "681ac8f08fafd7ce454791af3e10cd10";

function run(cmd, args) {
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

run("npm", ["run", "typecheck"]);
run("npm", ["run", "test"]);
run("npm", ["run", "build"]);
run("node", ["scripts/preflight.mjs"]);

if (!shouldDeploy) {
  console.log("Checks and preflight passed. Re-run with --deploy to publish to Cloudflare.");
  process.exit(0);
}

const whoami = spawnSync(
  "./node_modules/.bin/wrangler",
  ["whoami", "--profile", "personal", "--json"],
  { cwd: rootDir, encoding: "utf8", env: process.env },
);

if (whoami.status !== 0) {
  console.error("FATAL: `wrangler whoami --profile personal` failed:", whoami.stderr || whoami.stdout);
  process.exit(1);
}

if (!whoami.stdout.includes(EXPECTED_PERSONAL_ACCOUNT_ID)) {
  console.error(
    `FATAL: Active 'personal' Wrangler profile does not include personal account ${EXPECTED_PERSONAL_ACCOUNT_ID}.`,
  );
  process.exit(1);
}

run("./node_modules/.bin/wrangler", ["deploy", "--profile", "personal", "--config", "wrangler.jsonc"]);
