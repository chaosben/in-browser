import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ICE_PORTS } from './ports.js';

// Running instances in the background: on Linux one systemd user unit template `in-browser-p2p-node@.service`
// (an instance per name), on Windows one scheduled task per name at logon.

export const UNIT = 'in-browser-p2p-node@.service';
export const unitName = (name: string) => `in-browser-p2p-node@${name}.service`;
export const taskName = (name: string) => `in-browser p2p-node (${name})`;

/** systemd needs paths with spaces quoted and `%` doubled */
const systemdArg = (arg: string) => `"${arg.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/%/g, '%%')}"`;

export function unitFile(node: string, starter: string): string {
	return [
		'[Unit]',
		'Description=in-browser p2p-node (%i)',
		'Wants=network-online.target',
		'After=network-online.target',
		'',
		'[Service]',
		`ExecStart=${systemdArg(node)} ${systemdArg(starter)} run %i`,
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

/** PowerShell command line of the scheduled task: starts the instance without a console window */
export function taskCommand(node: string, starter: string, name: string): string {
	return `powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Process -WindowStyle Hidden -FilePath ${psString(node)} -ArgumentList ${psString(`"${starter}" run ${name}`)}"`;
}

const run = (command: string, args: string[]) => execFileSync(command, args, { stdio: 'inherit' });
/** Runs quietly; true when it exits with 0 */
const succeeds = (command: string, args: string[]) => spawnSync(command, args, { stdio: 'ignore' }).status === 0;

// The firewall of this computer: the router forwards the ports (UPnP), but a firewall of its own drops what comes
// in unasked – browsers behind a strict NAT can only reach the node that way. `install` allows the range once (it
// asks for the admin password); a rule that is there already is kept.

export const FIREWALL_RULE = 'in-browser p2p-node';
const [FROM, TO] = ICE_PORTS;

/** PowerShell command adding the Windows firewall rule: only for this Node, only the range, in every network profile
 * (home networks are often classified as public) */
export function windowsRule(node: string): string {
	return `New-NetFirewallRule -DisplayName ${psString(FIREWALL_RULE)} -Direction Inbound -Protocol UDP -LocalPort ${FROM}-${TO} -Program ${psString(node)} -Action Allow -Profile Any | Out-Null`;
}

/** Linux: the commands for the firewall that runs (ufw or firewalld), none without one */
export function linuxRule(active: (service: string) => boolean): string[][] {
	if (active('ufw')) return [['ufw', 'allow', `${FROM}:${TO}/udp`, 'comment', FIREWALL_RULE]];
	if (active('firewalld')) return [['firewall-cmd', '--permanent', `--add-port=${FROM}-${TO}/udp`], ['firewall-cmd', '--reload']];
	return [];
}

const windowsRuleExists = () =>
	succeeds('powershell.exe', ['-NoProfile', '-Command', `if (Get-NetFirewallRule -DisplayName ${psString(FIREWALL_RULE)} -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }`]);

/** Allows the node's UDP range in the firewall of this computer; never fails the installation */
export function openFirewall() {
	const range = `UDP ${FROM}-${TO}`;
	if (process.platform === 'win32') {
		if (windowsRuleExists()) return;
		console.log(`Allowing ${range} in the Windows firewall, so devices outside your home network can reach this node – Windows asks for permission.`);
		// Elevated: a second PowerShell behind the UAC prompt, the command encoded so no quoting gets in the way
		const encoded = Buffer.from(windowsRule(process.execPath), 'utf16le').toString('base64');
		succeeds('powershell.exe', ['-NoProfile', '-Command', `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'`]);
		if (windowsRuleExists()) console.log(`Firewall: ${range} allowed (rule "${FIREWALL_RULE}").`);
		else console.log(`Firewall: not changed. As administrator in PowerShell: ${windowsRule(process.execPath)}`);
		return;
	}
	if (process.platform !== 'linux') return;
	const commands = linuxRule((service) => succeeds('systemctl', ['is-active', '--quiet', service]));
	if (!commands.length) return;
	const root = process.getuid?.() === 0;
	const shown = commands.map((c) => (root ? '' : 'sudo ') + c.join(' ')).join(' && ');
	console.log(`Allowing ${range} in the firewall (${commands[0][0]}), so devices outside your home network can reach this node${root ? '' : ' – sudo asks for your password'}:`);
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
	const [command] = linuxRule((service) => succeeds('systemctl', ['is-active', '--quiet', service]));
	if (!command) return;
	const remove = command[0] === 'ufw' ? `sudo ufw delete allow ${FROM}:${TO}/udp` : `sudo firewall-cmd --permanent --remove-port=${FROM}-${TO}/udp && sudo firewall-cmd --reload`;
	console.log(`The firewall keeps UDP ${FROM}-${TO} open for other instances. Without any: ${remove}`);
}

export async function install(name: string, starter: string) {
	if (process.platform === 'win32') {
		run('schtasks', ['/Create', '/F', '/SC', 'ONLOGON', '/RL', 'LIMITED', '/TN', taskName(name), '/TR', taskCommand(process.execPath, starter, name)]);
		run('schtasks', ['/Run', '/TN', taskName(name)]);
		console.log(`Runs now and at every logon (scheduled task "${taskName(name)}").`);
		openFirewall();
		return;
	}
	if (process.platform !== 'linux' || !existsSync('/run/systemd/system')) {
		console.log(`No systemd here: start it yourself, e.g. at login: node "${starter}" run ${name}`);
		openFirewall();
		return;
	}
	const dir = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'systemd', 'user');
	await mkdir(dir, { recursive: true });
	await writeFile(join(dir, UNIT), unitFile(process.execPath, starter));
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
	if (process.platform !== 'linux' || !existsSync('/run/systemd/system')) return;
	run('systemctl', ['--user', 'disable', '--now', unitName(name)]);
	firewallHint();
}

