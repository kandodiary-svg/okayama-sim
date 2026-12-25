'use strict';
/* 配布ファイルの作り方（electron-builder）。作る時は npm run dist（scripts/dist.js）から呼ぶ。
   - インストーラー: OkayamaSimulator-<版>-x64-setup.exe ／ -arm64-setup.exe（管理者の権限は要らない。利用者ごとに入る）
   - ポータブル版: OkayamaSimulator-<版>-x64-portable.zip（scripts/dist.js が、同じ中身に portable.txt を足して固める）
   ファイル名は英数字だけにする（GitHub Releases は日本語の名前を付け替えてしまい、更新の確認が合わなくなる） */
const path = require('node:path');
const { DATA_DIRS } = require('./src/dirs');

const REPO = path.join(__dirname, '..');
/* 出典・条件を確かめられていない音は配布物に入れない（scripts/gen.js で別の音に替えている） */
/* flight/ は、小さなファイルが 1 万個を超えるので、1 つの flight.asar にまとめて入れる（scripts/pack.js。.raw の中に出来る） */
const EXCLUDE = { data: ['!*.txt', '!windows/**'], sfx: ['!hs_u_*', '!*-user.*'], audio: ['!life/*.mp3'] };

module.exports = {
  appId: 'jp.okayama-sim.desktop',
  productName: '岡山シミュレーター',
  executableName: 'OkayamaSimulator',
  copyright: '岡山シミュレーター',
  directories: { output: process.env.OKASIM_DIST || 'dist', buildResources: 'build' },
  files: ['src/**/*', 'package.json', '!**/*.map', '!**/*.md', '!**/*.d.ts'],
  extraResources: [
    { from: '.gen', to: 'game' },
    { from: '.raw', to: 'game' },
    ...DATA_DIRS.filter((name) => name !== 'flight').map((name) => ({ from: path.join(REPO, name), to: `game/${name}`, filter: ['**/*', '!**/*.md', ...(EXCLUDE[name] || [])] })),
  ],
  asar: true,
  compression: 'normal',
  electronLanguages: ['ja', 'en-US'],
  npmRebuild: false,
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
  },
  win: {
    icon: 'build/icon.ico',
    requestedExecutionLevel: 'asInvoker',
    artifactName: 'OkayamaSimulator-${version}-${arch}-setup.${ext}',
    target: [{ target: 'nsis' }],
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    selectPerMachineByDefault: false,
    allowElevation: false,
    allowToChangeInstallationDirectory: true,
    buildUniversalInstaller: false,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: '岡山シミュレーター',
    uninstallDisplayName: '岡山シミュレーター',
    installerIcon: 'build/icon.ico',
    uninstallerIcon: 'build/icon.ico',
    installerLanguages: ['ja_JP', 'en_US'],
    deleteAppDataOnUninstall: false,   // 消してもセーブデータは残す（入れ直せば続きから遊べる）
    differentialPackage: true,
  },
  publish: { provider: 'github', owner: 'kandodiary-svg', repo: 'okayama-sim', releaseType: 'draft' },
};
