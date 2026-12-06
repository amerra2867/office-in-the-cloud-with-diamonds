// Spend from the office wallet with bitcoinjs-lib (vetted, replaces the hand-rolled sighash).
//   node btc_use.js --to <addr> --sats <n|all> [--feerate 3]
const fs = require('fs');
const bitcoin = require('bitcoinjs-lib');
const ecc = require('tiny-secp256k1');
const { ECPairFactory } = require('ecpair');
const ECPair = ECPairFactory(ecc);
const API = 'https://mempool.space/api';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };

(async () => {
  const env = fs.readFileSync('/home/isomux/.btc.env', 'utf8');
  const priv = Buffer.from(env.match(/BTC_PRIVKEY_HEX=([0-9a-f]+)/)[1], 'hex');
  const from = env.match(/BTC_ADDRESS=(\S+)/)[1];
  const to = arg('to'), satsArg = arg('sats', 'all'), rate = Number(arg('feerate', '3'));
  if (!to) { console.error('need --to'); process.exit(2); }

  const utxos = (await (await fetch(`${API}/address/${from}/utxo`)).json()).filter(u => u.status.confirmed);
  if (!utxos.length) { console.error('no confirmed utxo'); process.exit(3); }
  const total = utxos.reduce((a, u) => a + u.value, 0);
  const vsize = 11 + utxos.length * 68 + 2 * 31;
  const fee = Math.ceil(vsize * rate);
  const send = satsArg === 'all' ? total - fee : Number(satsArg);

  const net = bitcoin.networks.bitcoin;
  const pair = ECPair.fromPrivateKey(priv, { network: net });
  const { address, output } = bitcoin.payments.p2wpkh({ pubkey: pair.publicKey, network: net });
  if (address !== from) { console.error(`address mismatch: derived ${address} vs stored ${from}`); process.exit(4); }

  const psbt = new bitcoin.Psbt({ network: net });
  for (const u of utxos) {
    psbt.addInput({
      hash: u.txid, index: u.vout,
      witnessUtxo: { script: output, value: BigInt(u.value) },
    });
  }
  psbt.addOutput({ address: to, value: BigInt(send) });
  const change = total - fee - send;
  if (change > 546) psbt.addOutput({ address: from, value: BigInt(change) });

  for (let i = 0; i < utxos.length; i++) psbt.signInput(i, pair);
  psbt.validateSignaturesOfAllInputs((pubkey, msghash, signature) => ecc.verify(msghash, pubkey, signature));
  psbt.finalizeAllInputs();
  const hex = psbt.extractTransaction().toHex();

  console.log(`total ${total} fee ${fee} (${rate} sat/vB) send ${send} change ${change > 546 ? change : 0} size ${hex.length / 2}B`);
  const res = await fetch(`${API}/tx`, { method: 'POST', body: hex });
  const body = await res.text();
  console.log('broadcast', res.status, body.slice(0, 180));
  if (res.ok) fs.writeFileSync('/home/isomux/.btc.last_tx', body.trim() + '\n', { mode: 0o600 });
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
