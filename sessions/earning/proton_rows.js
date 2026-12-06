// proton_rows.js — thin alias for proton_read2.js --list (same pagination path).
// Kept so existing callers still work; do not add logic here.
const { spawnSync } = require('child_process');
const path = require('path');
const r = spawnSync(process.execPath, [path.join(__dirname, 'proton_read2.js'), '--list', ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
