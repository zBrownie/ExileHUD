import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');
const appBinary = path.resolve(projectRoot, 'src-tauri/target/debug/exilehud.exe');

let tauriDriver;
let exitRequested = false;

function resolveTauriDriverBin() {
  const cargoBin = path.join(os.homedir(), '.cargo', 'bin', 'tauri-driver.exe');
  if (fs.existsSync(cargoBin)) return cargoBin;
  return 'tauri-driver';
}

export const config = {
  host: '127.0.0.1',
  port: 4444,
  specs: ['./specs/**/*.e2e.mjs'],
  maxInstances: 1,
  capabilities: [
    {
      maxInstances: 1,
      'tauri:options': {
        application: appBinary,
      },
    },
  ],
  reporters: ['spec'],
  framework: 'mocha',
  mochaOpts: {
    ui: 'bdd',
    timeout: 60000,
  },

  onPrepare() {
    if (!fs.existsSync(appBinary) || process.env.TAURI_E2E_BUILD === '1') {
      const res = spawnSync('pnpm', ['tauri', 'build', '--debug', '--no-bundle'], {
        cwd: projectRoot,
        stdio: 'inherit',
        shell: true,
      });
      if (res.status !== 0) {
        throw new Error(`Failed to build Tauri debug binary (exit ${res.status})`);
      }
    }
  },

  beforeSession() {
    const args = [];
    if (process.env.MSEDGEDRIVER_PATH) {
      args.push('--native-driver', process.env.MSEDGEDRIVER_PATH);
    }

    tauriDriver = spawn(resolveTauriDriverBin(), args, {
      stdio: [null, process.stdout, process.stderr],
    });

    tauriDriver.on('error', (error) => {
      console.error('tauri-driver error:', error);
      process.exit(1);
    });

    tauriDriver.on('exit', (code) => {
      if (!exitRequested) {
        console.error('tauri-driver exited unexpectedly with code:', code);
        process.exit(1);
      }
    });
  },

  afterSession() {
    exitRequested = true;
    tauriDriver?.kill();
  },
};
