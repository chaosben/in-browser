import { chmod, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeAtomic } from './json.js';

// The command `in-browser-hub`: a small script in the data folder that runs the starter with the newest Node.js
// of the computer, looked up at every start – a path written down at installing breaks once that Node version is
// updated or removed (version managers and Homebrew keep each version in a folder of its own). The services start
// it too (systemd unit, Windows task). The starter writes it at every call, so it follows the starter's updates and
// knows the Node that ran last as the way out when no other is found. Node builtins only: the starter uses it.

/** Folders where Node.js is installed: version managers (nvm, fnm, Volta, asdf, mise), Homebrew, the system */
const POSIX_CANDIDATES = [
	'"${NVM_DIR:-$HOME/.nvm}"/versions/node/*/bin/node',
	'"${FNM_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/fnm}"/node-versions/*/installation/bin/node',
	'"$HOME/Library/Application Support/fnm"/node-versions/*/installation/bin/node',
	'"$HOME/.fnm"/node-versions/*/installation/bin/node',
	'"${VOLTA_HOME:-$HOME/.volta}"/tools/image/node/*/bin/node',
	'"${ASDF_DATA_DIR:-$HOME/.asdf}"/installs/nodejs/*/bin/node',
	'"${XDG_DATA_HOME:-$HOME/.local/share}"/mise/installs/node/*/bin/node',
	'/opt/homebrew/bin/node',
	'/home/linuxbrew/.linuxbrew/bin/node',
	'/usr/local/bin/node',
	'/usr/bin/node'
];

const shString = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;
const psString = (value: string) => `'${value.replace(/'/g, "''")}'`;

/** The script for Linux and macOS (sh): the newest Node from the PATH, the folders above and the one that ran last */
export function posixLauncher(home: string, starter: string, lastNode: string, min: number): string {
	return `#!/bin/sh
# in-browser hub: runs the starter with the newest Node.js ${min}+ found here. Written by the starter – changes are lost.
# The data folder goes along, so a service finds it without the installer's environment.
IN_BROWSER_HUB_HOME=${shString(home)}
export IN_BROWSER_HUB_HOME
STARTER=${shString(starter)}
LAST=${shString(lastNode)}
best=
bestv=
newer() {
	a=$1 b=$2
	while [ -n "$a$b" ]; do
		x=\${a%%.*} y=\${b%%.*}
		[ "\${x:-0}" -gt "\${y:-0}" ] && return 0
		[ "\${x:-0}" -lt "\${y:-0}" ] && return 1
		case $a in *.*) a=\${a#*.} ;; *) a= ;; esac
		case $b in *.*) b=\${b#*.} ;; *) b= ;; esac
	done
	return 1
}
try() {
	[ -n "$1" ] && [ -x "$1" ] || return 0
	v=$("$1" -p process.versions.node 2>/dev/null) || return 0
	v=\${v%%[!0-9.]*}
	[ -n "$v" ] || return 0
	if [ -z "$bestv" ] || newer "$v" "$bestv"; then best=$1 bestv=$v; fi
}
try "$(command -v node 2>/dev/null)"
for n in ${POSIX_CANDIDATES.join(' \\\n\t')} \\
	"$LAST"; do
	try "$n"
done
if [ -z "$best" ] || [ "\${bestv%%.*}" -lt ${min} ]; then
	echo "in-browser hub: needs Node.js ${min} or newer (https://nodejs.org)\${bestv:+ – the newest found is $bestv}." >&2
	exit 1
fi
exec "$best" "$STARTER" "$@"
`;
}

/** The script for Windows (PowerShell, started by `in-browser-hub.cmd` and the task): the same search */
export function windowsLauncher(home: string, starter: string, lastNode: string, min: number): string {
	return `# in-browser hub: runs the starter with the newest Node.js ${min}+ found here. Written by the starter – changes are lost.
$env:IN_BROWSER_HUB_HOME = ${psString(home)}
$candidates = @(Get-Command node -All -CommandType Application -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })
$candidates += Join-Path $env:ProgramFiles 'nodejs\\node.exe'
if ($env:NVM_SYMLINK) { $candidates += Join-Path $env:NVM_SYMLINK 'node.exe' }
if ($env:NVM_HOME) { $candidates += @(Get-ChildItem -Path (Join-Path $env:NVM_HOME 'v*\\node.exe') -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }
foreach ($fnm in @($env:FNM_DIR, (Join-Path $env:APPDATA 'fnm'), (Join-Path $env:LOCALAPPDATA 'fnm'))) {
	if ($fnm) { $candidates += @(Get-ChildItem -Path (Join-Path $fnm 'node-versions\\*\\installation\\node.exe') -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }
}
$candidates += @(Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Volta\\tools\\image\\node\\*\\node.exe') -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
$candidates += ${psString(lastNode)}
$best = $null
$bestVersion = $null
foreach ($node in $candidates) {
	if (-not $node -or -not (Test-Path -LiteralPath $node -PathType Leaf)) { continue }
	try { $version = [version]((& $node -p 'process.versions.node' 2>$null) -replace '[^0-9.].*$', '') } catch { continue }
	if (-not $bestVersion -or $version -gt $bestVersion) { $best = $node; $bestVersion = $version }
}
if (-not $best -or $bestVersion.Major -lt ${min}) {
	[Console]::Error.WriteLine("in-browser hub: needs Node.js ${min} or newer (https://nodejs.org)$(if ($bestVersion) { " – the newest found is $bestVersion" }).")
	exit 1
}
& $best ${psString(starter)} @args
exit $LASTEXITCODE
`;
}

/** The command's files in the data folder: `in-browser-hub` (sh) or `in-browser-hub.cmd` with `launch.ps1` */
export function launcherFiles(home: string, starter: string, lastNode: string, min: number, windows = process.platform === 'win32') {
	if (windows) {
		const script = join(home, 'launch.ps1');
		return {
			command: join(home, 'in-browser-hub.cmd'),
			/** What the scheduled task runs (without arguments) */
			service: script,
			files: [
				// One line: cmd reads a batch file line by line, and `remove` deletes it while it runs
				{ path: join(home, 'in-browser-hub.cmd'), data: `@powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch.ps1" %*\r\n` },
				{ path: script, data: windowsLauncher(home, starter, lastNode, min).replace(/\n/g, '\r\n') }
			]
		};
	}
	const command = join(home, 'in-browser-hub');
	return { command, service: command, files: [{ path: command, data: posixLauncher(home, starter, lastNode, min) }] };
}

/** Writes the command's files where they changed; never fails the command that was asked for */
export async function writeLauncher(...args: Parameters<typeof launcherFiles>) {
	const launcher = launcherFiles(...args);
	for (const { path, data } of launcher.files) {
		try {
			if ((await readFile(path, 'utf8').catch(() => null)) === data) continue;
			await writeAtomic(path, data);
			await chmod(path, 0o755);
		} catch (e) {
			console.error(`Could not write ${path}: ${e instanceof Error ? e.message : e}`);
		}
	}
	return launcher;
}
