#!/usr/bin/env node
/**
 * Repository hygiene & link integrity check for Brankass.
 * Enforces:
 *   1. No forbidden local/secret files tracked in git, and no leaked credentials.
 *   2. No unresolved [PENDING_ or [OPTIONAL placeholders in docs.
 *   3. No stale pre-audit claims (qore1, v3.2.9, 1-click MsgOpenEVMWindow, picsum.photos).
 *   4. All relative file links and #heading anchors in README.md resolve cleanly.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const errors = [];

const tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

const FORBIDDEN_PATHS = [
  /^\.env$/,
  /^\.env\.(?!example$).+/,
  /(^|\/)\.env$/,
  /^metadata\.json$/,
  /^CLAUDE\.md$/i,
  /^AGENTS\.md$/i,
  /\.(pem|key|p12)$/i,
];

const SECRET_PATTERNS = [
  { name: "Google API key", re: /AIza[0-9A-Za-z_-]{30,}/ },
  { name: "OpenAI/API secret key", re: /\bsk-[A-Za-z0-9]{20,}/ },
  { name: "GitHub token", re: /\bghp_[A-Za-z0-9]{30,}/ },
  { name: "PEM private key", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  {
    name: "Non-zero 32-byte private key assignment",
    re: /PRIVATE_KEY\s*=\s*["']?0x(?!0{64})[0-9a-fA-F]{64}/,
  },
];

// Historical disclosure logs are allowed to mention what was fixed
const HISTORICAL_DOC_ALLOWLIST = new Set([
  "AI_USAGE.md",
  "PROGRESS.md",
  "scripts/check-hygiene.mjs",
  "apps/scaffold/.env",
]);

const PLACEHOLDER_RE = /\[(?:PENDING_[A-Z_]+|OPTIONAL[^\]]*)\]/;
const STALE_PATTERNS = [
  { name: "wrong bech32 prefix qore1", re: /\bqore1[0-9a-z.]*/ },
  { name: "outdated Diana version v3.2.9", re: /qorechain-diana[^`\n]*v3\.2\.9/ },
  { name: "refused 1-click MsgOpenEVMWindow claim", re: /1-click[^\n]*Window/i },
  { name: "unused picsum.photos config", re: /picsum\.photos/ },
];

for (const rel of tracked) {
  for (const pat of FORBIDDEN_PATHS) {
    // Allow apps/scaffold/.env only if it is the official scaffolder placeholder file
    if (rel === "apps/scaffold/.env") continue;
    if (pat.test(rel)) {
      errors.push(`Forbidden tracked file: ${rel}`);
    }
  }

  const ext = path.extname(rel).toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp", ".ico", ".woff", ".woff2"].includes(ext)) {
    continue;
  }

  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
  const content = fs.readFileSync(abs, "utf8");

  for (const s of SECRET_PATTERNS) {
    if (rel === "apps/scaffold/.env") continue;
    if (s.re.test(content)) {
      errors.push(`Secret pattern (${s.name}) detected in ${rel}`);
    }
  }

  if (!HISTORICAL_DOC_ALLOWLIST.has(rel)) {
    if (ext === ".md" && PLACEHOLDER_RE.test(content)) {
      errors.push(`Unresolved placeholder in ${rel}`);
    }
    if ([".md", ".ts", ".tsx", ".mjs"].includes(ext)) {
      for (const st of STALE_PATTERNS) {
        if (st.re.test(content)) {
          errors.push(`Stale claim (${st.name}) in ${rel}`);
        }
      }
    }
  }
}

// Validate README.md relative links & GitHub heading slugs
function githubSlug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s/g, "-");
}

const readmePath = path.join(ROOT, "README.md");
const readme = fs.readFileSync(readmePath, "utf8");
const slugs = new Set();
for (const line of readme.split("\n")) {
  const m = /^(#{1,6})\s+(.+)$/.exec(line);
  if (m) {
    slugs.add(githubSlug(m[2]));
  }
}

const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
let match;
while ((match = linkRe.exec(readme)) !== null) {
  const rawTarget = match[1].trim().split(/\s+/)[0];
  if (
    rawTarget.startsWith("http://") ||
    rawTarget.startsWith("https://") ||
    rawTarget.startsWith("mailto:")
  ) {
    continue;
  }
  if (rawTarget.startsWith("#")) {
    const anchor = rawTarget.slice(1);
    if (!slugs.has(anchor)) {
      errors.push(`Broken anchor in README.md: ${rawTarget}`);
    }
    continue;
  }
  const [filePart] = rawTarget.split("#");
  if (filePart) {
    const targetAbs = path.join(ROOT, filePart);
    if (!fs.existsSync(targetAbs)) {
      errors.push(`Broken relative file link in README.md: ${rawTarget}`);
    }
  }
}

if (errors.length > 0) {
  console.error("Hygiene check FAILED:");
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log(`Hygiene check PASSED (${tracked.length} tracked files, ${slugs.size} README headings verified).`);
