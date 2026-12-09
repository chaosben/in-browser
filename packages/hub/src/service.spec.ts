import { describe, expect, it } from 'vitest';
import { taskCommand, unitFile } from './service.js';

// Paths with spaces, quotes and % must survive the service definitions
describe('service', () => {
	it('writes one systemd template for all instances', () => {
		const unit = unitFile('/home/a b/.local/share/100%/in-browser-hub');
		expect(unit).toContain('ExecStart="/home/a b/.local/share/100%%/in-browser-hub" run %i');
		expect(unit).toContain('Restart=on-failure');
	});

	it('starts the Windows task without a window', () => {
		const command = taskCommand("C:\\Users\\O'Neil\\AppData\\Local\\in-browser-hub\\launch.ps1", 'home');
		expect(command).toContain('-WindowStyle Hidden');
		expect(command).toContain(`-File "C:\\Users\\O'Neil\\AppData\\Local\\in-browser-hub\\launch.ps1" run home`);
	});
});
