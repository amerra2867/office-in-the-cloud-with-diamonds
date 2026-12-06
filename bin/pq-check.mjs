#!/usr/bin/env node
// pq-check.mjs — what key exchange does each tool actually negotiate?
//
// The office's protection against "harvest now, decrypt later" depends on the
// TLS stack each tool uses, not on a policy line. Node 24 (OpenSSL 3.5) and
// Chrome negotiate X25519MLKEM768; system curl and Python (OpenSSL 3.0) still
// negotiate classical X25519. This prints the truth per tool so a downgrade is
// visible instead of assumed.
//
//   node pq-check.mjs                 # hosts the office talks to
//   node pq-check.mjs example.com ...

import tls from "node:tls";

const DEFAULT_HOSTS = [
  "api.openai.com",
  "api.anthropic.com",
  "api.telegram.org",
  "mail.proton.me",
  "www.agensi.io",
  "github.com",
  "mullvad.net",
];

// The groups OpenSSL 3.5 adds; an ECDH name here is classical.
const PQ_GROUPS = new Set(["X25519MLKEM768", "X25519Kyber768Draft00", "SecP256r1MLKEM768"]);

function probe(host) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host, port: 443, servername: host, ALPNProtocols: ["h2", "http/1.1"] },
      () => {
        const key = (() => {
          try {
            return socket.getEphemeralKeyInfo();
          } catch {
            return null;
          }
        })();
        const group = key?.name ?? "unknown";
        resolve({
          host,
          group,
          protocol: socket.getProtocol(),
          pq: PQ_GROUPS.has(group),
        });
        socket.end();
      },
    );
    socket.setTimeout(10_000, () => {
      socket.destroy();
      resolve({ host, group: "timeout", protocol: null, pq: false });
    });
    socket.on("error", (error) =>
      resolve({ host, group: "error: " + error.message, protocol: null, pq: false }),
    );
  });
}

const hosts = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_HOSTS;
const rows = [];
for (const host of hosts) rows.push(await probe(host));

const pad = (s, n) => String(s).padEnd(n);
console.log(pad("host", 22) + pad("group", 24) + pad("tls", 8) + "post-quantum");
for (const r of rows)
  console.log(pad(r.host, 22) + pad(r.group, 24) + pad(r.protocol ?? "-", 8) + (r.pq ? "yes" : "NO"));

const weak = rows.filter((r) => !r.pq).map((r) => r.host);
if (weak.length) {
  console.log(
    `\nNot post-quantum on this stack: ${weak.join(", ")}.\n` +
      "A host that always answers classical may simply not offer ML-KEM yet; a host\n" +
      "that answers hybrid in Node but classical in curl means the *client* is the gap.",
  );
}
