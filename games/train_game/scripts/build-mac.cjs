const { Arch, Platform, build } = require('electron-builder');

const architectureName = process.argv[2] || 'arm64';
const targetName = process.argv[3] || 'zip';
const architecture = Arch[architectureName];

if (!architecture) {
  throw new Error(`Unsupported Mac architecture: ${architectureName}`);
}
if (!['zip', 'dmg'].includes(targetName)) {
  throw new Error(`Unsupported Mac package type: ${targetName}`);
}

const config = process.env.ELECTRON_DOWNLOAD_CACHE
  ? { electronDownload: { cache: process.env.ELECTRON_DOWNLOAD_CACHE } }
  : undefined;

build({
  targets: Platform.MAC.createTarget([targetName], architecture),
  ...(config ? { config } : {}),
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
