import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ICE_PORTS } from './ports.js';

// Running instances in the background: on Linux one systemd user unit template `in-browser-hub@.service`
// (an instance per name), on Windows one scheduled task per name at logon. Both start the command
// `in-browser-hub` (`launcher.ts`), which looks for the newest Node.js at every start.

export const UNIT = 'in-browser-hub@.service';
export const unitName = (name: string) => `in-browser-hub@${name}.service`;
export const taskName = (name: string) => `in-browser hub (${name})`;

/** systemd needs paths with spaces quoted and `%` doubled */
const systemdArg = (arg: string) => `"${arg.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/%/g, '%%')}"`;

export function unitFile(command: string): string {
	return [
		'[Unit]',
		'Description=in-browser hub (%i)',
		'Wants=network-online.target',
		'After=network-online.target',
		'',
		'[Service]',
		`ExecStart=${systemdArg(command)} run %i`,
		'Restart=on-failure',
		'RestartSec=10',
		// Nothing it starts ever gains rights (setuid programs)
		'NoNewPrivileges=yes',
		'',
		'[Install]',
		'WantedBy=default.target',
		''
	].join('\n');
}

/** PowerShell string literal */
const psString = (arg: string) => `'${arg.replace(/'/g, "''")}'`;

/** Command line of the scheduled task: the launcher's script, without a console window */
export function taskCommand(script: string, name: string): string {
	return `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${script}" run ${name}`;
}

const run = (command: string, args: string[]) => execFileSync(command, args, { stdio: 'inherit' });
/** Runs quietly; true when it exits with 0 */
const succeeds = (command: string, args: string[]) => spawnSync(command, args, { stdio: 'ignore' }).status === 0;

// The firewall of this computer: the router forwards the ports (UPnP), but a firewall of its own drops what comes
// in unasked – browsers behind a strict NAT can only reach the hub that way. `install` allows the range once (it
// asks for the admin password); a rule that is there already is kept. On Windows the rule names the Node program,
// which can move with an update of Node: then `install` replaces it, and `run` says so.

export const FIREWALL_RULE = 'in-browser hub';
const [FROM, TO] = ICE_PORTS;

/** PowerShell command adding the Windows firewall rule: only for this Node, only the range, in every network profile
 * (home networks are often classified as public) */
export function windowsRule(node: string): string {
	return `New-NetFirewallRule -DisplayName ${psString(FIREWALL_RULE)} -Direction Inbound -Protocol UDP -LocalPort ${FROM}-${TO} -Program ${psString(node)} -Action Allow -Profile Any | Out-Null`;
}

const removeWindowsRule = `Get-NetFirewallRule -DisplayName ${psString(FIREWALL_RULE)} -ErrorAction SilentlyContinue | Remove-NetFirewallRule`;

/** Linux: the commands for the firewall that runs (ufw or firewalld), none without one; `remove` takes the range back */
export function linuxRule(active: (service: string) => boolean, remove = false): string[][] {
	if (active('ufw')) return [remove ? ['ufw', 'delete', 'allow', `${FROM}:${TO}/udp`] : ['ufw', 'allow', `${FROM}:${TO}/udp`, 'comment', FIREWALL_RULE]];
	if (active('firewalld')) return [['firewall-cmd', '--permanent', `--${remove ? 'remove' : 'add'}-port=${FROM}-${TO}/udp`], ['firewall-cmd', '--reload']];
	return [];
}

/** The programs the Windows rules name; `null` without a rule */
function windowsRulePrograms(): string[] | null {
	const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', `$r = @(Get-NetFirewallRule -DisplayName ${psString(FIREWALL_RULE)} -ErrorAction SilentlyContinue); if (-not $r.Count) { exit 1 }; $r | Get-NetFirewallApplicationFilter | ForEach-Object { $_.Program }`], { encoding: 'utf8' });
	return result.status === 0 ? result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : null;
}
const windowsRuleExists = () => windowsRulePrograms() !== null;
const sameProgram = (programs: string[]) => programs.some((program) => program.toLowerCase() === process.execPath.toLowerCase());

/** Runs PowerShell commands as administrator (UAC prompt), encoded so no quoting gets in the way */
function elevated(command: string) {
	const encoded = Buffer.from(command, 'utf16le').toString('base64');
	succeeds('powershell.exe', ['-NoProfile', '-Command', `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'`]);
}

/** Windows: a hint when the firewall rule names another Node than the one running (empty otherwise) */
export function firewallNote(name: string): string {
	if (process.platform !== 'win32') return '';
	const programs = windowsRulePrograms();
	if (!programs || sameProgram(programs)) return '';
	return `The firewall rule "${FIREWALL_RULE}" is for another Node.js (${programs.join(', ')}). To let devices outside your home network in again: in-browser-hub install ${name}`;
}

/** Allows the hub's UDP range in the firewall of this computer; never fails the installation */
export function openFirewall() {
	const range = `UDP ${FROM}-${TO}`;
	if (process.platform === 'win32') {
		const programs = windowsRulePrograms();
		if (programs && sameProgram(programs)) return;
		console.log(`Allowing ${range} in the Windows firewall${programs ? ' for this Node.js' : ''}, so devices outside your home network can reach this hub – Windows asks for permission.`);
		// A rule for a Node that moved (an update of Node) gives way to one for this one
		elevated(`${programs ? `${removeWindowsRule}; ` : ''}${windowsRule(process.execPath)}`);
		const now = windowsRulePrograms();
		if (now && sameProgram(now)) console.log(`Firewall: ${range} allowed (rule "${FIREWALL_RULE}").`);
		else console.log(`Firewall: not changed. As administrator in PowerShell: ${windowsRule(process.execPath)}`);
		return;
	}
	if (process.platform !== 'linux') return;
	const commands = linuxRule((service) => succeeds('systemctl', ['is-active', '--quiet', service]));
	if (!commands.length) return;
	const root = process.getuid?.() === 0;
	const shown = commands.map((c) => (root ? '' : 'sudo ') + c.join(' ')).join(' && ');
	console.log(`Allowing ${range} in the firewall (${commands[0][0]}), so devices outside your home network can reach this hub${root ? '' : ' – sudo asks for your password'}:`);
	console.log(`  ${shown}`);
	try {
		for (const command of commands) run(root ? command[0] : 'sudo', root ? command.slice(1) : command);
	} catch {
		console.log(`Firewall: not changed. Run it yourself: ${shown}`);
	}
}

/** How to remove the rule (`uninstall` keeps it: other instances use the same ports) */
function firewallHint() {
	if (process.platform === 'win32') {
		if (windowsRuleExists()) console.log(`The firewall rule "${FIREWALL_RULE}" stays for other instances. Without any: Remove-NetFirewallRule -DisplayName ${psString(FIREWALL_RULE)} (as administrator)`);
		return;
	}
	if (process.platform !== 'linux') return;
	const commands = linuxRule((service) => succeeds('systemctl', ['is-active', '--quiet', service]), true);
	if (!commands.length) return;
	console.log(`The firewall keeps UDP ${FROM}-${TO} open for other instances. Without any: ${commands.map((c) => `sudo ${c.join(' ')}`).join(' && ')}`);
}

/** Takes the range back from the firewall (`remove`); never fails */
function closeFirewall() {
	const range = `UDP ${FROM}-${TO}`;
	if (process.platform === 'win32') {
		if (!windowsRuleExists()) return;
		console.log(`Removing the firewall rule "${FIREWALL_RULE}" – Windows asks for permission.`);
		elevated(removeWindowsRule);
		if (windowsRuleExists()) console.log(`Firewall: not changed. As administrator in PowerShell: ${removeWindowsRule}`);
		return;
	}
	if (process.platform !== 'linux') return;
	const commands = linuxRule((service) => succeeds('systemctl', ['is-active', '--quiet', service]), true);
	if (!commands.length) return;
	const root = process.getuid?.() === 0;
	const shown = commands.map((c) => (root ? '' : 'sudo ') + c.join(' ')).join(' && ');
	console.log(`Closing ${range} in the firewall (${commands[0][0]})${root ? '' : ' – sudo asks for your password'}:`);
	console.log(`  ${shown}`);
	try {
		for (const command of commands) run(root ? command[0] : 'sudo', root ? command.slice(1) : command);
	} catch {
		console.log(`Firewall: not changed. Run it yourself: ${shown}`);
	}
}

const systemd = () => process.platform === 'linux' && existsSync('/run/systemd/system');
const unitDir = () => join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'systemd', 'user');

/** `command`: what the service starts – the launcher (`launcherFiles().service`) */
export async function install(name: string, command: string) {
	if (process.platform === 'win32') {
		run('schtasks', ['/Create', '/F', '/SC', 'ONLOGON', '/RL', 'LIMITED', '/TN', taskName(name), '/TR', taskCommand(command, name)]);
		run('schtasks', ['/Run', '/TN', taskName(name)]);
		console.log(`Runs now and at every logon (scheduled task "${taskName(name)}").`);
		openFirewall();
		return;
	}
	if (!systemd()) {
		console.log(`No systemd here: start it yourself, e.g. at login: "${command}" run ${name}`);
		openFirewall();
		return;
	}
	const dir = unitDir();
	await mkdir(dir, { recursive: true });
	await writeFile(join(dir, UNIT), unitFile(command));
	run('systemctl', ['--user', 'daemon-reload']);
	run('systemctl', ['--user', 'enable', '--now', unitName(name)]);
	console.log(`Runs now and at every login (${unitName(name)}).`);
	console.log(`To keep it running while you are logged out: loginctl enable-linger ${process.env.USER ?? '$USER'}`);
	console.log(`Log: journalctl --user -u ${unitName(name)} -f`);
	openFirewall();
}

export async function uninstall(name: string) {
	if (process.platform === 'win32') {
		run('schtasks', ['/End', '/TN', taskName(name)]);
		run('schtasks', ['/Delete', '/F', '/TN', taskName(name)]);
		firewallHint();
		return;
	}
	if (!systemd()) return;
	run('systemctl', ['--user', 'disable', '--now', unitName(name)]);
	firewallHint();
}

/** `remove`: stops and deletes the services of all instances, the unit file and the firewall rule; never fails */
export async function removeServices(names: string[]) {
	const quiet = (command: string, args: string[]) => succeeds(command, args);
	if (process.platform === 'win32') {
		for (const name of names) {
			quiet('schtasks', ['/End', '/TN', taskName(name)]);
			if (quiet('schtasks', ['/Delete', '/F', '/TN', taskName(name)])) console.log(`Removed the task "${taskName(name)}".`);
		}
	} else if (systemd()) {
		for (const name of names) quiet('systemctl', ['--user', 'disable', '--now', unitName(name)]);
		const unit = join(unitDir(), UNIT);
		if (existsSync(unit)) {
			await rm(unit, { force: true });
			quiet('systemctl', ['--user', 'daemon-reload']);
			console.log(`Removed the service ${unit}.`);
		}
	}
	closeFirewall();
}

