#!/usr/bin/env node
// Points every installed agent harness on this machine at ~/.agents and keeps ~/.agents synced with GitHub.
//
//   node ~/.agents/agents-mgmt.mjs link             create or repair harness links (default)
//   node ~/.agents/agents-mgmt.mjs dry-run          report what `link` would change; exits 1 if anything
//   node ~/.agents/agents-mgmt.mjs unlink           remove harness links, restoring vanilla behavior
//   node ~/.agents/agents-mgmt.mjs sync             pull from GitHub, relink, push any unpushed commits
//   node ~/.agents/agents-mgmt.mjs schedule [hours] run `sync` at login and every N hours (default 12)
//   node ~/.agents/agents-mgmt.mjs unschedule       remove the scheduled sync job
//
// A harness is linked if its config folder already exists, or if its CLI is found on PATH (in which case
// the config folder is created). Files this replaces are copied to ~/.agents/backups first.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const home = os.homedir();
const repo = path.dirname(fileURLToPath(import.meta.url));
const sharedInstructions = path.join(repo, 'AGENTS.md');
const sharedSkills = path.join(repo, 'skills');
const failureNote = path.join(repo, 'SYNC-FAILED.md');
const isWindows = process.platform === 'win32';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const commandCache = new Map();

// Harnesses that read AGENTS.md directly. Codex and OpenCode read ~/.agents/skills on their own.
// T3 Antigravity runtimes are discovered dynamically because their folder names are hashed.
const instructionTargets = [
  { file: '.codex/AGENTS.md', cli: 'codex' },
  { file: '.config/opencode/AGENTS.md', cli: 'opencode' },
  { file: '.gemini/AGENTS.md', cli: 'agy' },
  { file: '.gemini/config/AGENTS.md', cli: 'agy' },
  ...t3AntigravityRuntimes().map((dir) => ({ file: path.join(dir, 'AGENTS.md'), cli: null })),
];
// Claude Code doesn't read AGENTS.md, so its CLAUDE.md imports the shared file instead.
const claudeTarget = { file: '.claude/CLAUDE.md', cli: 'claude' };
// Folders that need one link per shared skill. Each stays a real folder, so other tools
// (Cua adds cua-driver, Claude Code adds synced/) can keep their own skills next to ours.
const skillFolderTargets = [
  { folder: '.claude/skills', cli: 'claude' },
  { folder: '.gemini/config/skills', cli: 'agy' },
];
// Antigravity also discovers skills through this JSON list.
const antigravitySkillList = { file: '.gemini/config/skills.json', cli: 'agy' };

const macSyncLabel = 'com.github.emiabo.agents-mgmt.sync';
const macLegacyLabels = ['com.github.emiabo.agents-mgmt.pull', 'com.github.emiabo.agents.pull'];
const winSyncTask = 'Agents sync';
const winLegacyTasks = ['Agents pull'];
const linuxSyncUnit = 'agents-mgmt-sync';
const linuxLegacyUnits = ['agents-mgmt-pull'];

const command = process.argv[2] ?? 'link';
const commands = {
  link: () => link(false),
  'dry-run': () => link(true),
  unlink,
  sync,
  // Compatibility alias for machines whose scheduled job still invokes `pull`.
  pull: sync,
  schedule: () => schedule(process.argv[3]),
  unschedule,
};
if (!commands[command]) {
  console.error(`Unknown command "${command}". Use link, dry-run, unlink, sync, schedule or unschedule.`);
  process.exit(2);
}
await commands[command]();

// ---------- link / dry-run ----------

function link(dryRun) {
  const changes = [];
  const problems = [];
  const plannedDirs = new Set();
  const change = (description, apply) => {
    changes.push(description);
    if (!dryRun) apply();
  };
  const ensureDir = (dir) => {
    if (isDirectory(dir) || plannedDirs.has(dir)) return;
    plannedDirs.add(dir);
    change(`create ${tilde(dir)}`, () => fs.mkdirSync(dir, { recursive: true }));
  };

  for (const target of instructionTargets) {
    const file = path.join(home, target.file);
    const dir = path.dirname(file);
    if (!harnessAvailable(dir, target.cli)) continue;
    ensureDir(dir);
    if (pointsTo(file, sharedInstructions)) continue;
    change(`link ${tilde(file)} -> AGENTS.md`, () => {
      backUpAndRemove(file);
      linkFile(file, sharedInstructions);
    });
  }

  const claudeFile = path.join(home, claudeTarget.file);
  const claudeDir = path.dirname(claudeFile);
  if (harnessAvailable(claudeDir, claudeTarget.cli)) {
    ensureDir(claudeDir);
    const wanted = `${claudeImportLine()}\n`;
    if (readText(claudeFile) !== wanted || isLink(claudeFile)) {
      change(`write ${tilde(claudeFile)} as an import of AGENTS.md`, () => {
        backUpAndRemove(claudeFile);
        fs.writeFileSync(claudeFile, wanted);
      });
    }
  }

  const skills = listSkills();
  for (const target of skillFolderTargets) {
    const folder = path.join(home, target.folder);
    const parent = path.dirname(folder);
    if (!harnessAvailable(parent, target.cli)) continue;
    ensureDir(parent);

    // An older setup linked the whole folder to ~/.agents/skills, which let other tools write into the repo.
    if (isLink(folder)) {
      change(`replace the folder link ${tilde(folder)} with a real folder`, () => fs.unlinkSync(folder));
    }
    if (!isDirectory(folder) || isLink(folder)) {
      plannedDirs.add(folder);
      change(`create ${tilde(folder)}`, () => fs.mkdirSync(folder, { recursive: true }));
    }

    for (const name of skills) {
      const entry = path.join(folder, name);
      const skillPath = path.join(sharedSkills, name);
      if (pointsTo(entry, skillPath)) continue;
      if (exists(entry) && !isLink(entry)) {
        problems.push(`${tilde(entry)} is a real folder, so the shared ${name} skill isn't linked there. Remove it if it's an old copy.`);
        continue;
      }
      change(`link ${tilde(entry)} -> skills/${name}`, () => {
        if (exists(entry)) fs.unlinkSync(entry);
        linkFolder(entry, skillPath);
      });
    }

    // Remove links to skills that were deleted from the repo.
    if (isDirectory(folder) && !isLink(folder)) {
      for (const name of fs.readdirSync(folder)) {
        const entry = path.join(folder, name);
        if (isLink(entry) && !exists(path.resolve(folder, fs.readlinkSync(entry))) && !skills.includes(name)) {
          change(`remove broken skill link ${tilde(entry)}`, () => fs.unlinkSync(entry));
        }
      }
    }
  }

  const listFile = path.join(home, antigravitySkillList.file);
  const listDir = path.dirname(listFile);
  if (harnessAvailable(listDir, antigravitySkillList.cli)) {
    ensureDir(listDir);
    let list = { entries: [] };
    try {
      if (exists(listFile)) list = JSON.parse(readText(listFile));
    } catch {
      problems.push(`${tilde(listFile)} isn't valid JSON, so it was left alone.`);
      list = null;
    }
    if (list && !(list.entries ?? []).some((entry) => samePath(entry.path, sharedSkills))) {
      change(`add ~/.agents/skills to ${tilde(listFile)}`, () => {
        backUpAndRemove(listFile, { keep: true });
        list.entries = [...(list.entries ?? []), { path: sharedSkills }];
        fs.writeFileSync(listFile, JSON.stringify(list, null, 2) + '\n');
      });
    }
  }

  for (const line of changes) console.log(`${dryRun ? 'would ' : ''}${line}`);
  for (const line of problems) console.log(`problem: ${line}`);
  if (!changes.length && !problems.length) console.log('All harnesses already point at ~/.agents.');
  return dryRun ? exitWith(changes.length || problems.length ? 1 : 0) : problems;
}

// ---------- unlink ----------

function unlink() {
  const removed = [];
  const problems = [];

  for (const target of instructionTargets) {
    const file = path.join(home, target.file);
    if (!exists(file) || !pointsTo(file, sharedInstructions)) continue;
    fs.rmSync(file, { force: true });
    removed.push(`remove ${tilde(file)}`);
  }

  const claudeFile = path.join(home, claudeTarget.file);
  if (exists(claudeFile)) {
    if (pointsTo(claudeFile, sharedInstructions)) {
      fs.rmSync(claudeFile, { force: true });
      removed.push(`remove ${tilde(claudeFile)}`);
    } else {
      const content = readText(claudeFile);
      const importLine = claudeImportLine();
      if (content !== null) {
        const lines = content.split(/\r?\n/);
        if (lines.some((line) => line.trim() === importLine)) {
          const remaining = lines.filter((line) => line.trim() !== importLine);
          if (remaining.every((line) => line.trim() === '')) {
            fs.rmSync(claudeFile, { force: true });
            removed.push(`remove ${tilde(claudeFile)}`);
          } else {
            fs.writeFileSync(claudeFile, remaining.join('\n').replace(/\n*$/, '\n'));
            removed.push(`remove AGENTS.md import from ${tilde(claudeFile)}`);
          }
        }
      }
    }
  }

  for (const target of skillFolderTargets) {
    const folder = path.join(home, target.folder);
    if (!exists(folder)) continue;

    if (isLink(folder)) {
      if (pointsTo(folder, sharedSkills) || isInside(resolveLinkTarget(folder), sharedSkills)) {
        fs.unlinkSync(folder);
        removed.push(`remove ${tilde(folder)}`);
      }
      continue;
    }

    if (!isDirectory(folder)) continue;
    for (const name of fs.readdirSync(folder)) {
      const entry = path.join(folder, name);
      if (!isLink(entry)) continue;
      if (isInside(resolveLinkTarget(entry), sharedSkills)) {
        fs.unlinkSync(entry);
        removed.push(`remove ${tilde(entry)}`);
      }
    }
  }

  const listFile = path.join(home, antigravitySkillList.file);
  if (exists(listFile)) {
    let list = null;
    try {
      list = JSON.parse(readText(listFile));
    } catch {
      problems.push(`${tilde(listFile)} isn't valid JSON, so it was left alone.`);
    }
    if (list && Array.isArray(list.entries)) {
      const filtered = list.entries.filter((entry) => !samePath(entry.path, sharedSkills));
      if (filtered.length !== list.entries.length) {
        list.entries = filtered;
        fs.writeFileSync(listFile, JSON.stringify(list, null, 2) + '\n');
        removed.push(`remove ~/.agents/skills from ${tilde(listFile)}`);
      }
    }
  }

  for (const line of removed) console.log(line);
  for (const line of problems) console.log(`problem: ${line}`);
  if (!removed.length && !problems.length) console.log('No harness links to ~/.agents were found.');
  if (problems.length) exitWith(1);
}

function harnessAvailable(configDir, cliName) {
  return isDirectory(configDir) || (cliName ? hasCommand(cliName) : false);
}

function claudeImportLine() {
  return `@${sharedInstructions.replaceAll('\\', '/')}`;
}

function listSkills() {
  if (!isDirectory(sharedSkills)) return [];
  return fs
    .readdirSync(sharedSkills, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(sharedSkills, entry.name, 'SKILL.md')))
    .map((entry) => entry.name);
}

function t3AntigravityRuntimes() {
  const root = path.join(home, '.t3/userdata/providers/antigravity');
  if (!isDirectory(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.relative(home, path.join(root, entry.name)));
}

// A symlink needs Developer Mode on Windows. Without it, fall back to a hard link,
// which `sync` remakes after every update because Git replaces the file.
function linkFile(file, target) {
  try {
    fs.symlinkSync(target, file, 'file');
  } catch (error) {
    if (!isWindows) throw error;
    fs.linkSync(target, file);
  }
}

// Junctions work on Windows without Developer Mode.
function linkFolder(folder, target) {
  fs.symlinkSync(target, folder, isWindows ? 'junction' : 'dir');
}

function backUpAndRemove(file, { keep = false } = {}) {
  if (!exists(file)) return;
  if (!isLink(file) && fs.statSync(file).isFile()) {
    const copy = path.join(repo, 'backups', stamp, path.relative(home, file));
    fs.mkdirSync(path.dirname(copy), { recursive: true });
    fs.copyFileSync(file, copy);
    console.log(`  saved the old file to ${tilde(copy)}`);
  }
  if (!keep) fs.rmSync(file, { force: true });
}

function pointsTo(file, target) {
  try {
    if (fs.realpathSync(file) === fs.realpathSync(target)) return true;
    // A hard link is the same file under another name.
    const a = fs.statSync(file, { bigint: true });
    const b = fs.statSync(target, { bigint: true });
    return a.ino === b.ino && a.dev === b.dev;
  } catch {
    return false;
  }
}

function resolveLinkTarget(linkPath) {
  const raw = fs.readlinkSync(linkPath);
  return path.resolve(path.dirname(linkPath), raw);
}

// ---------- sync ----------

function sync() {
  const pulled = git('pull', '--rebase', '--autostash');
  if (pulled.status !== 0) {
    git('rebase', '--abort');
    return fail('`git pull` failed, so nothing was changed.', pulled);
  }
  if (/autostash resulted in conflicts/i.test(pulled.output)) {
    return fail('The pull worked, but your uncommitted edits conflict with it. They are saved in `git stash`.', pulled);
  }

  const problems = link(false);

  const ahead = git('rev-list', '--count', '@{upstream}..HEAD');
  if (ahead.status === 0 && Number(ahead.stdout.trim()) > 0) {
    const pushed = git('push');
    if (pushed.status !== 0) return fail('Pulled, but local commits could not be pushed.', pushed);
  }

  if (problems.length) return fail('Synced, but some harness links need attention.', { output: problems.join('\n') });
  fs.rmSync(failureNote, { force: true });
  console.log('Up to date with GitHub.');
}

function git(...args) {
  const result = spawnSync('git', ['-C', repo, ...args], {
    encoding: 'utf8',
    // A scheduled run has nobody to answer a credential prompt.
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
  });
  result.output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error?.message ?? ''}`;
  return result;
}

function fail(summary, result) {
  const note = `# Agents sync failed\n\n${new Date().toString()}\n\n${summary}\n\n\`\`\`\n${result.output.trim()}\n\`\`\`\n\nFix it, then run \`node ~/.agents/agents-mgmt.mjs sync\`. This file is deleted after the next clean run.\n`;
  fs.writeFileSync(failureNote, note);
  console.error(note);
  notify('Agents sync failed', 'See ~/.agents/SYNC-FAILED.md');
  exitWith(1);
}

function notify(title, message) {
  if (process.platform === 'darwin') {
    spawnSync('osascript', ['-e', `display notification ${JSON.stringify(message)} with title ${JSON.stringify(title)}`]);
  } else if (isWindows) {
    // Toasts need Windows PowerShell 5.1, which every Windows install has.
    powershell(`
      [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null
      $xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
      $text = $xml.GetElementsByTagName('text')
      $text[0].AppendChild($xml.CreateTextNode(${psString(title)})) > $null
      $text[1].AppendChild($xml.CreateTextNode(${psString(message)})) > $null
      $app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'
      [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($xml))
    `);
  } else {
    // Headless servers have no notify-send; SYNC-FAILED.md is the record there.
    spawnSync('notify-send', [title, message]);
  }
}

// ---------- schedule / unschedule ----------

function schedule(hoursArg) {
  const hours = parseIntervalHours(hoursArg);
  const script = fileURLToPath(import.meta.url);
  // Scheduled jobs start with a bare PATH, so include the folders that hold node and git.
  const searchPath = [path.dirname(process.execPath), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'].join(':');
  if (process.platform === 'darwin') scheduleMac(script, searchPath, hours);
  else if (isWindows) scheduleWindows(script, hours);
  else scheduleLinux(script, searchPath, hours);
}

function unschedule() {
  if (process.platform === 'darwin') unscheduleMac();
  else if (isWindows) unscheduleWindows();
  else unscheduleLinux();
}

function parseIntervalHours(raw) {
  if (raw === undefined) return 12;
  if (!/^\d+$/.test(raw) || Number(raw) < 1) {
    console.error(`Invalid interval "${raw}". Pass a whole number of hours (for example: schedule 6).`);
    exitWith(2);
  }
  return Number(raw);
}

function everyHours(hours) {
  return hours === 1 ? 'every hour' : `every ${hours} hours`;
}

function macDomain() {
  // A headless Mac where nobody has logged in to the desktop has no gui domain, only the user domain.
  const uid = os.userInfo().uid;
  return spawnSync('launchctl', ['print', `gui/${uid}`]).status === 0 ? `gui/${uid}` : `user/${uid}`;
}

function scheduleMac(script, searchPath, hours) {
  const plist = path.join(home, 'Library/LaunchAgents', `${macSyncLabel}.plist`);
  const log = path.join(repo, 'sync.log');
  const domain = macDomain();
  fs.mkdirSync(path.dirname(plist), { recursive: true });
  // `env node` instead of process.execPath: Homebrew's versioned node path disappears after an upgrade.
  fs.writeFileSync(
    plist,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${macSyncLabel}</string>
  <key>ProgramArguments</key>
  <array><string>/usr/bin/env</string><string>node</string><string>${script}</string><string>sync</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${searchPath}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>${hours * 3600}</integer>
  <key>StandardOutPath</key><string>${log}</string>
  <key>StandardErrorPath</key><string>${log}</string>
</dict>
</plist>
`,
  );
  spawnSync('launchctl', ['bootout', domain, plist]);
  const loaded = spawnSync('launchctl', ['bootstrap', domain, plist], { encoding: 'utf8' });
  if (loaded.status !== 0) {
    console.error(loaded.stderr);
    exitWith(1);
  }
  console.log(`Scheduled with launchd (${tilde(plist)}). It runs at login and ${everyHours(hours)}.`);

  // Remove older job labels last: if this runs from inside an old job, launchd stops this process
  // as soon as that job is booted out.
  for (const oldLabel of macLegacyLabels) {
    const oldPlist = path.join(home, 'Library/LaunchAgents', `${oldLabel}.plist`);
    if (exists(oldPlist)) {
      fs.rmSync(oldPlist, { force: true });
      console.log(`Removed the old ${oldLabel} job.`);
      spawnSync('launchctl', ['bootout', `${domain}/${oldLabel}`]);
    }
  }
}

function unscheduleMac() {
  const domain = macDomain();
  const removed = [];
  for (const label of [macSyncLabel, ...macLegacyLabels]) {
    const plist = path.join(home, 'Library/LaunchAgents', `${label}.plist`);
    const loaded = spawnSync('launchctl', ['print', `${domain}/${label}`]).status === 0;
    if (!exists(plist) && !loaded) continue;
    spawnSync('launchctl', ['bootout', `${domain}/${label}`]);
    if (exists(plist)) fs.rmSync(plist, { force: true });
    removed.push(`Removed launchd job ${label}.`);
  }
  for (const line of removed) console.log(line);
  if (!removed.length) console.log('No scheduled launchd job was found.');
}

function scheduleWindows(script, hours) {
  // conhost --headless keeps a console window from flashing up on every run.
  const action = `New-ScheduledTaskAction -Execute 'conhost.exe' -Argument ${psString(`--headless "${process.execPath}" "${script}" sync`)}`;
  const repeat = `New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours ${hours})`;
  // StartWhenAvailable runs a missed sync soon after boot, even if the logon trigger is refused.
  const settings = `New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)`;
  const register = (triggers) =>
    powershell(`$ErrorActionPreference = 'Stop'; Register-ScheduledTask -TaskName ${psString(winSyncTask)} -Action (${action}) -Trigger @(${triggers}) -Settings (${settings}) -Force > $null`);
  let result = register(`(New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME), (${repeat})`);
  let when = `at login and ${everyHours(hours)}`;
  if (result.status !== 0) {
    result = register(repeat);
    when = `${everyHours(hours)}, and soon after boot when a run was missed (Windows refused the login trigger without admin rights)`;
  }
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    exitWith(1);
  }
  console.log(`Scheduled as the "${winSyncTask}" task in Task Scheduler. It runs ${when}.`);

  for (const oldTask of winLegacyTasks) {
    const removed = powershell(
      `if (Get-ScheduledTask -TaskName ${psString(oldTask)} -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName ${psString(oldTask)} -Confirm:$false; Write-Output 'removed' }`,
    );
    if (removed.stdout?.trim() === 'removed') console.log(`Removed the old "${oldTask}" task.`);
  }
}

function unscheduleWindows() {
  const removed = [];
  for (const taskName of [winSyncTask, ...winLegacyTasks]) {
    const result = powershell(
      `if (Get-ScheduledTask -TaskName ${psString(taskName)} -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName ${psString(taskName)} -Confirm:$false; Write-Output 'removed' }`,
    );
    if (result.status !== 0) {
      console.error(result.stderr || result.stdout);
      exitWith(1);
    }
    if (result.stdout?.trim() === 'removed') removed.push(`Removed Task Scheduler task "${taskName}".`);
  }
  for (const line of removed) console.log(line);
  if (!removed.length) console.log('No scheduled task was found.');
}

// A systemd user timer, which Fedora and Ubuntu both have, desktop or server.
function scheduleLinux(script, searchPath, hours) {
  const units = path.join(home, '.config/systemd/user');
  fs.mkdirSync(units, { recursive: true });
  fs.writeFileSync(
    path.join(units, `${linuxSyncUnit}.service`),
    `[Unit]
Description=Sync ~/.agents with GitHub

[Service]
Type=oneshot
Environment=PATH=${searchPath}
ExecStart=/usr/bin/env node ${script} sync
`,
  );
  fs.writeFileSync(
    path.join(units, `${linuxSyncUnit}.timer`),
    `[Unit]
Description=Sync ~/.agents with GitHub at login and ${everyHours(hours)}

[Timer]
# Counts from when the timer starts, which is at login (or boot, with lingering) and when it's first enabled.
OnActiveSec=2min
OnUnitActiveSec=${hours}h

[Install]
WantedBy=timers.target
`,
  );

  for (const oldUnit of linuxLegacyUnits) {
    const oldTimer = path.join(units, `${oldUnit}.timer`);
    const oldService = path.join(units, `${oldUnit}.service`);
    if (exists(oldTimer) || exists(oldService)) {
      spawnSync('systemctl', ['--user', 'disable', '--now', `${oldUnit}.timer`]);
      fs.rmSync(oldTimer, { force: true });
      fs.rmSync(oldService, { force: true });
      console.log(`Removed the old ${oldUnit} systemd timer.`);
    }
  }

  for (const args of [['daemon-reload'], ['enable', '--now', `${linuxSyncUnit}.timer`]]) {
    const result = spawnSync('systemctl', ['--user', ...args], { encoding: 'utf8' });
    if (result.status !== 0) {
      console.error(result.stderr || result.error?.message);
      exitWith(1);
    }
  }
  console.log(`Scheduled as the ${linuxSyncUnit} systemd user timer. It runs at login and ${everyHours(hours)}.`);

  // Without lingering, user timers only run while the user is logged in, which a headless server rarely is.
  const linger = spawnSync('loginctl', ['show-user', os.userInfo().username, '--property=Linger', '--value'], { encoding: 'utf8' });
  if (linger.stdout?.trim() !== 'yes') {
    const enabled = spawnSync('loginctl', ['enable-linger', os.userInfo().username], { encoding: 'utf8' });
    if (enabled.status === 0) console.log('Turned on lingering so the timer also runs while you are logged out.');
    else console.log(`problem: lingering is off, so the timer only runs while you are logged in. Run \`sudo loginctl enable-linger ${os.userInfo().username}\` to fix it.`);
  }
}

function unscheduleLinux() {
  const units = path.join(home, '.config/systemd/user');
  const removed = [];
  for (const unit of [linuxSyncUnit, ...linuxLegacyUnits]) {
    const timer = path.join(units, `${unit}.timer`);
    const service = path.join(units, `${unit}.service`);
    if (!exists(timer) && !exists(service)) continue;
    spawnSync('systemctl', ['--user', 'disable', '--now', `${unit}.timer`]);
    fs.rmSync(timer, { force: true });
    fs.rmSync(service, { force: true });
    removed.push(`Removed systemd user timer ${unit}.`);
  }
  if (removed.length) {
    spawnSync('systemctl', ['--user', 'daemon-reload']);
    for (const line of removed) console.log(line);
  } else {
    console.log('No scheduled systemd user timer was found.');
  }
}

// ---------- small helpers ----------

function hasCommand(name) {
  if (commandCache.has(name)) return commandCache.get(name);
  const dirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  const extensions = isWindows
    ? ['', ...(process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)]
    : [''];
  let found = false;
  for (const dir of dirs) {
    for (const ext of extensions) {
      const candidate = path.join(dir, `${name}${ext}`);
      try {
        const stat = fs.statSync(candidate);
        if (!stat.isFile()) continue;
        if (!isWindows) fs.accessSync(candidate, fs.constants.X_OK);
        found = true;
        break;
      } catch {
        // Not here; keep searching PATH.
      }
    }
    if (found) break;
  }
  commandCache.set(name, found);
  return found;
}

function powershell(code) {
  return spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', code], { encoding: 'utf8' });
}

function psString(text) {
  return `'${text.replaceAll("'", "''")}'`;
}

function exists(file) {
  try {
    fs.lstatSync(file);
    return true;
  } catch {
    return false;
  }
}

function isLink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function isDirectory(file) {
  try {
    return fs.statSync(file).isDirectory();
  } catch {
    return false;
  }
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function normalizePath(p) {
  const resolved = path.resolve(p.replace(/^~(?=$|[\\/])/, home));
  return isWindows ? resolved.toLowerCase() : resolved;
}

function samePath(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return normalizePath(a) === normalizePath(b);
}

function realpathOr(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
}

function isInside(child, parent) {
  const check = (c, p) => {
    const rel = path.relative(normalizePath(p), normalizePath(c));
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  };
  return check(child, parent) || check(realpathOr(child), realpathOr(parent));
}

function tilde(file) {
  return file.startsWith(home) ? `~${file.slice(home.length)}` : file;
}

function exitWith(code) {
  process.exit(code);
}
