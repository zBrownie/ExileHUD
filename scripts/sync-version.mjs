import fs from 'node:fs';
import path from 'node:path';

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
  console.error(`Invalid or missing semver version: "${version ?? ''}"`);
  process.exit(1);
}

const root = process.cwd();

// 1. package.json
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.version = version;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

// 2. src-tauri/tauri.conf.json
const tauriConfPath = path.join(root, 'src-tauri', 'tauri.conf.json');
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
tauriConf.version = version;
fs.writeFileSync(tauriConfPath, `${JSON.stringify(tauriConf, null, 2)}\n`, 'utf8');

// 3. src-tauri/Cargo.toml (only [package] version)
const cargoTomlPath = path.join(root, 'src-tauri', 'Cargo.toml');
const cargoToml = fs.readFileSync(cargoTomlPath, 'utf8');
const updatedCargoToml = cargoToml.replace(
  /(\[package\][\s\S]*?^version\s*=\s*")([^"]+)(")/m,
  `$1${version}$3`
);
if (updatedCargoToml === cargoToml && !cargoToml.includes(`version = "${version}"`)) {
  console.error('Failed to update version in src-tauri/Cargo.toml');
  process.exit(1);
}
fs.writeFileSync(cargoTomlPath, updatedCargoToml, 'utf8');

// 4. src-tauri/Cargo.lock (only exilehud package version)
const cargoLockPath = path.join(root, 'src-tauri', 'Cargo.lock');
if (fs.existsSync(cargoLockPath)) {
  const cargoLock = fs.readFileSync(cargoLockPath, 'utf8');
  const lockPattern = /(\[\[package\]\]\r?\nname = "exilehud"\r?\nversion = ")([^"]+)(")/;
  const updatedCargoLock = cargoLock.replace(lockPattern, `$1${version}$3`);
  if (updatedCargoLock === cargoLock && !lockPattern.test(cargoLock)) {
    console.error('Failed to update version in src-tauri/Cargo.lock');
    process.exit(1);
  }
  fs.writeFileSync(cargoLockPath, updatedCargoLock, 'utf8');
}

console.log(
  `Synced version ${version} to package.json, src-tauri/tauri.conf.json, src-tauri/Cargo.toml, and src-tauri/Cargo.lock`
);
