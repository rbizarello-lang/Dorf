import cp from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
const spawn = cp.spawn;
cp.spawn = (cmd, args, opts) => cmd === 'npx' && process.platform === 'win32'
  ? spawn(process.execPath, [path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js'), ...args], opts)
  : spawn(cmd, args, opts);
syncBuiltinESMExports();
