#!/usr/bin/env node
// Points every agent harness on this machine at ~/.agents and keeps ~/.agents in step with GitHub.
//
//   node ~/.agents/agents-mgmt.mjs link      create or repair links (the default)
//   node ~/.agents/agents-mgmt.mjs check     report what `link` would change; exits 1 if anything
//   node ~/.agents/agents-mgmt.mjs pull      pull from GitHub, relink, push any unpushed commits
//   node ~/.agents/agents-mgmt.mjs schedule  run `pull` at login and every 12 hours
//
// Harnesses that aren't installed are skipped: a link is only made when its folder already exists.
// Files this replaces are copied to ~/.agents/backups first.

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

// Files that should be the shared AGENTS.md. Codex and OpenCode read ~/.agents/skills on their own.
const instructionLinks = [
  '.codex/AGENTS.md',
  '.config/opencode/AGENTS.md',
  '.gemini/AGENTS.md',
  '.gemini/config/AGENTS.md',
  ...t3AntigravityRuntimes().map((dir) => path.join(dir, 'AGENTS.md')),
];
// Claude Code doesn't read AGENTS.md, so its CLAUDE.md only imports the shared file.
const claudeImport = '.claude/CLAUDE.md';
// Folders that need one link per shared skill. Each stays a real folder, so other tools
// (Cua adds cua-driver, Claude Code adds synced/) can keep their own skills next to ours.
const skillFolders = ['.claude/skills', '.gemini/config/skills'];
// Antigravity also finds skills through this list.
const antigravitySkillList = '.gemini/config/skills.json';

const command = process.argv[2] ?? 'link';
const commands = { link: () => link(false), check: () => link(true), pull, schedule };
if (!commands[command]) {
  console.error(`Unknown command "${command}". Use link, check, pull or schedule.`);
  process.exit(2);
}
await commands[command]();

// ---------- link / check ----------

function link(dryRun) {
  const changes = [];
  const problems = [];
  const change = (description, apply) => {
    changes.push(description);
    if (!dryRun) apply();
  };

  for (const relative of instructionLinks) {
    const file = path.join(home, relative);
    if (!isDirectory(path.dirname(file)) || pointsTo(file, sharedInstructions)) continue;
    change(`link ${tilde(file)} -> AGENTS.md`, () => {
      backUpAndRemove(file);
      linkFile(file, sharedInstructions);
    });
  }

  const claudeFile = path.join(home, claudeImport);
  if (isDirectory(path.dirname(claudeFile))) {
    const wanted = `@${sharedInstructions.replaceAll('\\', '/')}\n`;
    if (readText(claudeFile) !== wanted) {
      change(`write ${tilde(claudeFile)} as an import of AGENTS.md`, () => {
        backUpAndRemove(claudeFile);
        fs.writeFileSync(claudeFile, wanted);
      });
    }
  }

  const skills = listSkills();
  for (const relative of skillFolders) {
    const folder = path.join(home, relative);
    if (!isDirectory(path.dirname(folder))) continue;

    // An older setup linked the whole folder to ~/.agents/skills, which let other tools write into the repo.
    if (isLink(folder)) {
      change(`replace the folder link ${tilde(folder)} with a real folder`, () => fs.unlinkSync(folder));
    }
    if (!isDirectory(folder) || isLink(folder)) {
      change(`create ${tilde(folder)}`, () => fs.mkdirSync(folder, { recursive: true }));
    }

    for (const name of skills) {
      const entry = path.join(folder, name);
      const target = path.join(sharedSkills, name);
      if (pointsTo(entry, target)) continue;
      if (exists(entry) && !isLink(entry)) {
        problems.push(`${tilde(entry)} is a real folder, so the shared ${name} skill isn't linked there. Remove it if it's an old copy.`);
        continue;
      }
      change(`link ${tilde(entry)} -> skills/${name}`, () => {
        if (exists(entry)) fs.unlinkSync(entry);
        linkFolder(entry, target);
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

  const listFile = path.join(home, antigravitySkillList);
  if (isDirectory(path.dirname(listFile))) {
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

function listSkills() {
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
// which `pull` remakes after every update because Git replaces the file.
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

// ---------- pull ----------

function pull() {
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

  if (problems.length) return fail('Pulled, but some harness links need attention.', { output: problems.join('\n') });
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
  const note = `# Agents sync failed\n\n${new Date().toString()}\n\n${summary}\n\n\`\`\`\n${result.output.trim()}\n\`\`\`\n\nFix it, then run \`node ~/.agents/agents-mgmt.mjs pull\`. This file is deleted after the next clean run.\n`;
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

// ---------- schedule ----------

function schedule() {
  const script = fileURLToPath(import.meta.url);
  // Scheduled jobs start with a bare PATH, so include the folders that hold node and git.
  const searchPath = [path.dirname(process.execPath), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'].join(':');
  if (process.platform === 'darwin') scheduleMac(script, searchPath);
  else if (isWindows) scheduleWindows(script);
  else scheduleLinux(script, searchPath);
}

function scheduleMac(script, searchPath) {
  const label = 'com.github.emiabo.agents-mgmt.pull';
  const plist = path.join(home, 'Library/LaunchAgents', `${label}.plist`);
  const log = path.join(repo, 'sync.log');
  // A headless Mac where nobody has logged in to the desktop has no gui domain, only the user domain.
  const uid = os.userInfo().uid;
  const domain = spawnSync('launchctl', ['print', `gui/${uid}`]).status === 0 ? `gui/${uid}` : `user/${uid}`;
  fs.mkdirSync(path.dirname(plist), { recursive: true });
  // `env node` instead of process.execPath: Homebrew's versioned node path disappears after an upgrade.
  fs.writeFileSync(
    plist,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array><string>/usr/bin/env</string><string>node</string><string>${script}</string><string>pull</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${searchPath}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>43200</integer>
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
  console.log(`Scheduled with launchd (${tilde(plist)}). It runs at login and every 12 hours.`);

  // The job used to run agents.mjs under this label. Remove it last: when this runs from inside
  // that old job, launchd stops this process as soon as the job is booted out.
  const oldPlist = path.join(home, 'Library/LaunchAgents/com.github.emiabo.agents.pull.plist');
  if (exists(oldPlist)) {
    fs.rmSync(oldPlist);
    console.log('Removed the old com.github.emiabo.agents.pull job.');
    spawnSync('launchctl', ['bootout', `${domain}/com.github.emiabo.agents.pull`]);
  }
}

function scheduleWindows(script) {
  // conhost --headless keeps a console window from flashing up on every run.
  const action = `New-ScheduledTaskAction -Execute 'conhost.exe' -Argument ${psString(`--headless "${process.execPath}" "${script}" pull`)}`;
  const repeat = `New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 12)`;
  // StartWhenAvailable runs a missed 12-hour run soon after boot, even if the logon trigger is refused.
  const settings = `New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)`;
  // -Force replaces the task of the same name, including one that ran agents.mjs.
  const register = (triggers) =>
    powershell(`$ErrorActionPreference = 'Stop'; Register-ScheduledTask -TaskName 'Agents pull' -Action (${action}) -Trigger @(${triggers}) -Settings (${settings}) -Force > $null`);
  let result = register(`(New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME), (${repeat})`);
  let when = 'at login and every 12 hours';
  if (result.status !== 0) {
    result = register(repeat);
    when = 'every 12 hours, and soon after boot when a run was missed (Windows refused the login trigger without admin rights)';
  }
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    exitWith(1);
  }
  console.log(`Scheduled as the "Agents pull" task in Task Scheduler. It runs ${when}.`);
}

// A systemd user timer, which Fedora and Ubuntu both have, desktop or server.
function scheduleLinux(script, searchPath) {
  const units = path.join(home, '.config/systemd/user');
  fs.mkdirSync(units, { recursive: true });
  fs.writeFileSync(
    path.join(units, 'agents-mgmt-pull.service'),
    `[Unit]
Description=Sync ~/.agents with GitHub

[Service]
Type=oneshot
Environment=PATH=${searchPath}
ExecStart=/usr/bin/env node ${script} pull
`,
  );
  fs.writeFileSync(
    path.join(units, 'agents-mgmt-pull.timer'),
    `[Unit]
Description=Sync ~/.agents with GitHub at login and every 12 hours

[Timer]
# Counts from when the timer starts, which is at login (or boot, with lingering) and when it's first enabled.
OnActiveSec=2min
OnUnitActiveSec=12h

[Install]
WantedBy=timers.target
`,
  );
  for (const args of [['daemon-reload'], ['enable', '--now', 'agents-mgmt-pull.timer']]) {
    const result = spawnSync('systemctl', ['--user', ...args], { encoding: 'utf8' });
    if (result.status !== 0) {
      console.error(result.stderr || result.error?.message);
      exitWith(1);
    }
  }
  console.log('Scheduled as the agents-mgmt-pull systemd user timer. It runs at login and every 12 hours.');

  // Without lingering, user timers only run while the user is logged in, which a headless server rarely is.
  const linger = spawnSync('loginctl', ['show-user', os.userInfo().username, '--property=Linger', '--value'], { encoding: 'utf8' });
  if (linger.stdout?.trim() !== 'yes') {
    const enabled = spawnSync('loginctl', ['enable-linger', os.userInfo().username], { encoding: 'utf8' });
    if (enabled.status === 0) console.log('Turned on lingering so the timer also runs while you are logged out.');
    else console.log(`problem: lingering is off, so the timer only runs while you are logged in. Run \`sudo loginctl enable-linger ${os.userInfo().username}\` to fix it.`);
  }
}

// ---------- small helpers ----------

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

function samePath(a, b) {
  if (typeof a !== 'string') return false;
  const normalize = (p) => path.resolve(p.replace(/^~(?=$|[\\/])/, home));
  return isWindows ? normalize(a).toLowerCase() === normalize(b).toLowerCase() : normalize(a) === normalize(b);
}

function tilde(file) {
  return file.startsWith(home) ? `~${file.slice(home.length)}` : file;
}

function exitWith(code) {
  process.exit(code);
}
