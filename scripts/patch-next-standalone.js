// Run on the AWS Docker build only (infra/web). Behind Caddy, Next's standalone
// server built every request's URL from its own address
// (https://localhost:3000/...), so absolute links made from request.url, such
// as Google's redirect_uri, and the same-site check on form posts, were wrong.
//
// Next has a switch for this, experimental.trustHostHeader, but its standalone
// server always gives itself a hostname, and a hostname wins over the switch.
// This turns the switch on and lets it win, so request.url uses the Host header
// Caddy passes through (the visitor's), as on Vercel. Caddy only answers for
// our own names, so the Host header is always one of them.
//
// Usage: node patch-next-standalone.js <standalone dir> [app dir inside it]
// Every edit checks the exact text first, so a Next upgrade that changes it
// stops the build instead of silently undoing this.
const fs = require("node:fs");
const path = require("node:path");
const [root, appDir = "."] = process.argv.slice(2);
if (!root) throw new Error("Usage: node patch-next-standalone.js <standalone dir> [app dir inside it]");

function edit(file, from, to) {
  const s = fs.readFileSync(file, "utf8");
  if (!s.includes(from)) throw new Error(`Next changed ${file}; review scripts/patch-next-standalone.js`);
  fs.writeFileSync(file, s.replace(from, to));
}

// 1. The switch, in the config server.js starts Next with.
const app = path.join(root, appDir);
const config = "process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(nextConfig)";
edit(path.join(app, "server.js"), config,
  `nextConfig.experimental = { ...nextConfig.experimental, trustHostHeader: true }\n${config}`);

// 2. The switch, in the build manifest route handlers read.
const manifestFile = path.join(app, ".next", "required-server-files.json");
const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
if (!manifest.config?.experimental) throw new Error(`Unexpected ${manifestFile}; review scripts/patch-next-standalone.js`);
manifest.config.experimental.trustHostHeader = true;
fs.writeFileSync(manifestFile, JSON.stringify(manifest));

// 3. The switch before the server's own hostname.
edit(path.join(root, "node_modules/next/dist/server/next-server.js"),
  "const initUrl = this.fetchHostname && this.port ? `${protocol}://${this.fetchHostname}:${this.port}${req.url}` : this.nextConfig.experimental.trustHostHeader ? `https://${req.headers.host || 'localhost'}${req.url}` : req.url;",
  "const initUrl = this.nextConfig.experimental.trustHostHeader && req.headers.host ? `https://${req.headers.host}${req.url}` : this.fetchHostname && this.port ? `${protocol}://${this.fetchHostname}:${this.port}${req.url}` : req.url;");
