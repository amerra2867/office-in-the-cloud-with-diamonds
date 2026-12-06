#!/usr/bin/env node
// btcspend.js — sign and broadcast a P2WPKH transaction from the office wallet.
//
//   node btcspend.js --to <address> --sats <n|all> [--feerate 4]
//
// No node, no library: BIP143 sighash, ECDSA via OpenSSL (node:crypto), low-S enforced,
// broadcast through mempool.space. Prints the txid or the node's rejection.
const crypto = require('crypto');
const { secp256k1 } = require('/home/isomux/pw-stealth/node_modules/@noble/curves/secp256k1');
const fs = require('fs');

const API = 'https://mempool.space/api';
const ENVF = '/home/isomux/.btc.env';

function arg(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : dflt;
}

const sha256 = (b) => crypto.createHash('sha256').update(b).digest();
const dsha = (b) => sha256(sha256(b));
const rev = (b) => Buffer.from(b).reverse();

function varint(n) {
  if (n < 0xfd) return Buffer.from([n]);
  if (n <= 0xffff) { const b = Buffer.alloc(3); b[0] = 0xfd; b.writeUInt16LE(n, 1); return b; }
  const b = Buffer.alloc(5); b[0] = 0xfe; b.writeUInt32LE(n, 1); return b;
}

function hash160(b) { return crypto.createHash('ripemd160').update(sha256(b)).digest(); }

// bech32 for the change/self address check (already validated elsewhere)
function derEncode(r, s) {
  const enc = (x) => {
    let b = Buffer.from(x.toString(16).padStart(64, '0'), 'hex');
    let i = 0; while (i < b.length - 1 && b[i] === 0) i++;
    b = b.slice(i);
    if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
    return Buffer.concat([Buffer.from([0x02]), Buffer.from([b.length]), b]);
  };
  const body = Buffer.concat([enc(r), enc(s)]);
  return Buffer.concat([Buffer.from([0x30]), Buffer.from([body.length]), body]);
}

async function jget(p) { const r = await fetch(API + p); return r.json(); }

(async () => {
  const env = fs.readFileSync(ENVF, 'utf8');
  const privHex = env.match(/BTC_PRIVKEY_HEX=([0-9a-f]+)/)[1];
  const fromAddr = env.match(/BTC_ADDRESS=(\S+)/)[1];

  const to = arg('to');
  const satsArg = arg('sats', 'all');
  const feerate = Number(arg('feerate', '3'));
  if (!to) { console.error('need --to'); process.exit(2); }

  // public key from the private scalar (independent of what we stored)
  const ecdh = crypto.createECDH('secp256k1');
  ecdh.setPrivateKey(Buffer.from(privHex, 'hex'));
  const pub = ecdh.getPublicKey(null, 'compressed');
  const pubKeyHash = hash160(pub);

  const utxos = (await jget(`/address/${fromAddr}/utxo`)).filter(u => u.status.confirmed);
  if (!utxos.length) { console.error('no confirmed utxo'); process.exit(3); }
  const total = utxos.reduce((a, u) => a + u.value, 0);

  // P2WPKH input weight: 41 vbytes + 107/4 witness  -> ~68 vB each; output 31 vB; overhead 11
  const vsize = 11 + utxos.length * 68 + 2 * 31;
  const fee = Math.ceil(vsize * feerate);
  const send = satsArg === 'all' ? total - fee : Number(satsArg);
  if (send <= 0 || send + fee > total) { console.error(`bad amount: total ${total}, fee ${fee}, send ${send}`); process.exit(4); }

  // --- BIP143 preimage -------------------------------------------------------
  const prevouts = Buffer.concat(utxos.map(u => Buffer.concat([rev(Buffer.from(u.txid, 'hex')), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(u.vout); return b; })()])));
  const sequences = Buffer.concat(utxos.map(() => Buffer.from('ffffffff', 'hex')));
  const hashPrevouts = dsha(prevouts);
  const hashSequence = dsha(sequences);

  // ---- decode the destination (bech32 P2WPKH only, which is what we issue) ---
  const CH = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  function polymod(v) { const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1; for (const x of v) { const b = c >> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >> i) & 1) c ^= G[i]; } return c; }
  function hrpExpand(h) { const r = []; for (const c of h) r.push(c.charCodeAt(0) >> 5); r.push(0); for (const c of h) r.push(c.charCodeAt(0) & 31); return r; }
  function decode(addr) {
    const p = addr.lastIndexOf('1'); const hrp = addr.slice(0, p);
    const data = [...addr.slice(p + 1)].map(c => CH.indexOf(c));
    if (polymod(hrpExpand(hrp).concat(data)) !== 1) throw new Error('bad checksum');
    const vals = data.slice(0, -6);
    let acc = 0, bits = 0; const out = [];
    for (const v of vals.slice(1)) { acc = (acc << 5) | v; bits += 5; if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 0xff); } }
    return { version: vals[0], program: Buffer.from(out) };
  }
  // base58check destinations (P2PKH '1...' and P2SH '3...') — some vendors only issue these
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function b58check(addr) {
    let n = 0n;
    for (const c of addr) { const i = B58.indexOf(c); if (i < 0) throw new Error('bad base58 char'); n = n * 58n + BigInt(i); }
    let hex = n.toString(16); if (hex.length % 2) hex = '0' + hex;
    let b = Buffer.from(hex, 'hex');
    let pad = 0; for (const c of addr) { if (c === '1') pad++; else break; }
    b = Buffer.concat([Buffer.alloc(pad), b]);
    const payload = b.slice(0, -4), chk = b.slice(-4);
    if (dsha(payload).slice(0, 4).compare(chk) !== 0) throw new Error('bad base58 checksum');
    return payload;
  }
  let scriptPubKey;
  if (/^[13]/.test(to)) {
    const payload = b58check(to);
    if (payload.length !== 21) throw new Error('bad base58 payload length');
    const ver = payload[0], h = payload.slice(1);
    if (ver === 0x05) scriptPubKey = Buffer.concat([Buffer.from([0xa9, 0x14]), h, Buffer.from([0x87])]);
    else if (ver === 0x00) scriptPubKey = Buffer.concat([Buffer.from([0x76, 0xa9, 0x14]), h, Buffer.from([0x88, 0xac])]);
    else throw new Error('unsupported base58 version ' + ver);
  } else {
    const dest = decode(to);
    if (dest.version !== 0 || dest.program.length !== 20) throw new Error('only P2WPKH destinations supported');
    scriptPubKey = Buffer.concat([Buffer.from([0x00, 0x14]), dest.program]);
  }

  // outputs: recipient + change back to us (if any exceeds dust)
  const outs = [{ value: send, script: scriptPubKey }];
  const change = total - fee - send;
  if (change > 546) outs.push({ value: change, script: Buffer.concat([Buffer.from([0x00, 0x14]), pubKeyHash]) });

  const serOut = (o) => { const v = Buffer.alloc(8); v.writeBigUInt64LE(BigInt(o.value)); return Buffer.concat([v, varint(o.script.length), o.script]); };
  const hashOutputs = dsha(Buffer.concat(outs.map(serOut)));

  const scriptCode = Buffer.concat([Buffer.from('1976a914', 'hex'), pubKeyHash, Buffer.from('88ac', 'hex')]);
  const nLockTime = Buffer.alloc(4);
  const sighashType = Buffer.from('01000000', 'hex');
  const version = Buffer.from('02000000', 'hex');

  // noble/secp256k1 signs the raw 32-byte BIP143 digest. NOTE: crypto.sign(null, digest, key)
  // double-hashes on Node >= 22 (OpenSSL defaults EC to sha256), which fails NULLFAIL on relay.

  const sigs = utxos.map((u) => {
    const outpoint = Buffer.concat([rev(Buffer.from(u.txid, 'hex')), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(u.vout); return b; })()]);
    const amount = Buffer.alloc(8); amount.writeBigUInt64LE(BigInt(u.value));
    const seq = Buffer.from('ffffffff', 'hex');
    const pre = Buffer.concat([version, hashPrevouts, hashSequence, outpoint, scriptCode, amount, seq, hashOutputs, nLockTime, sighashType]);
    const digest = dsha(pre);

    const sig = secp256k1.sign(digest, privHex);
    if (!secp256k1.verify(sig, digest, pub)) throw new Error('self-verify failed');
    return Buffer.concat([Buffer.from(sig.toDERRawBytes()), Buffer.from([0x01])]);
  });

  // --- serialise -------------------------------------------------------------
  const inputBuf = Buffer.concat(utxos.map((u, i) => Buffer.concat([
    rev(Buffer.from(u.txid, 'hex')), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(u.vout); return b; })(),
    Buffer.from([0x00]), Buffer.from('ffffffff', 'hex')])));
  const witnessBuf = Buffer.concat(utxos.map((u, i) => {
    const w = [sigs[i], pub];
    return Buffer.concat([Buffer.from([w.length]), ...w.map(x => Buffer.concat([varint(x.length), x]))]);
  }));

  let raw = Buffer.concat([version, Buffer.from('0001', 'hex'), varint(utxos.length), inputBuf,
    varint(outs.length), Buffer.concat(outs.map(serOut)), witnessBuf, nLockTime]);

  const hexTx = raw.toString('hex');
  console.log(`total ${total} sats, fee ${fee} sats (${feerate} sat/vB, ${vsize} vB), sending ${send}, change ${change > 546 ? change : 0}`);
  console.log('raw:', hexTx.length / 2, 'bytes');

  const res = await fetch(API + '/tx', { method: 'POST', body: hexTx });
  const body = await res.text();
  console.log('broadcast', res.status, body.slice(0, 200));
  if (res.ok) fs.writeFileSync('/home/isomux/.btc.last_tx', body.trim() + '\n', { mode: 0o600 });
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
