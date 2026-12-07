import { expect, test } from './fixtures.js';
import { shot } from './pdf.js';

// Screen Capture in one flow, without a recording (no screen capture in a test): an empty project is created where
// the save dialog says, opens in the editor, and is then a card on the suite's start page with the complete menu –
// deleted into the trash and brought back with “Undo”. Then a screenshot pasted on the start page becomes a project
// in the folder for screenshots, without a timeline, and “Copy picture” puts it back into the clipboard. Timeline,
// rendering and export are covered by the tool's specs.

test('creates an empty project, lists it on the start page, deletes it into the trash and undoes that; pastes a screenshot', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.setViewportSize({ width: 1400, height: 900 });
	await page.goto('/screen-capture');
	await expect(page.getByText('No projects yet.')).toBeVisible();

	await page.getByRole('button', { name: 'Empty project' }).click();
	await page.getByRole('dialog').getByLabel('Name').fill('Demo');
	await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();

	// The editor of that project, with the suite's frame
	await expect(page).toHaveURL(/\/screen-capture\/editor\?path=/);
	await expect(page.getByTestId('ribbon')).toBeVisible();

	// Adding is placing: a step hangs at the pointer and lands with its middle where the preview is clicked; the
	// command stays chosen, so the next click places step 2; Esc ends it
	await page.getByRole('tab', { name: 'Insert' }).click();
	await page.locator('[data-command="add-step"]').first().click();
	const placingLayer = page.locator('[data-placing]');
	const area = (await placingLayer.boundingBox())!;
	const at = { x: area.x + area.width * 0.3, y: area.y + area.height * 0.4 };
	await page.mouse.move(at.x, at.y);
	await shot(page, 'screen-capture-placing');
	await page.mouse.click(at.x, at.y);
	const placed = (await page.locator('[data-preview-area] .border-selection').boundingBox())!;
	expect(Math.abs(placed.x + placed.width / 2 - at.x)).toBeLessThan(8);
	expect(Math.abs(placed.y + placed.height / 2 - at.y)).toBeLessThan(8);
	await page.mouse.click(area.x + area.width * 0.7, area.y + area.height * 0.6);
	await page.getByRole('tab', { name: 'Properties' }).click();
	await page.getByRole('button', { name: 'Content', exact: true }).first().click();
	await expect(page.locator(':popover-open').getByLabel('Number', { exact: true })).toHaveValue('2');
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await expect(placingLayer).toHaveCount(0);

	// A new text is placed and typed into on the preview right away; leaving keeps it, “Edit text” types into it again,
	// Esc leaves
	await page.getByRole('tab', { name: 'Insert' }).click();
	await page.locator('[data-command="add-text"]').first().click();
	await page.mouse.click(area.x + area.width / 2, area.y + area.height / 2);
	const field = page.getByRole('textbox', { name: 'Text of the text box' });
	await expect(field).toBeFocused();
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.type('Hello there');
	await field.evaluate((el) => (el as HTMLElement).blur());
	await expect(field).toBeHidden();
	// Its properties are the ribbon's now (no inspector)
	await expect(page.getByRole('tab', { name: 'Properties' })).toBeVisible();
	await shot(page, 'screen-capture-editor');
	await page.getByRole('tab', { name: 'Text box' }).click();
	await page.locator('[data-command="editText"]').first().click();
	await expect(field).toHaveText('Hello there');
	await page.keyboard.press('Escape');
	await expect(field).toBeHidden();

	// Back on the start page it is a card; its menu holds everything that can be done with it
	await page.goto('/screen-capture');
	const card = page.getByRole('link', { name: /Demo/ });
	await expect(card).toBeVisible();
	await shot(page, 'screen-capture-start');
	await card.click({ button: 'right' });
	await expect(page.getByRole('menuitem', { name: 'Open' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Show in Files' })).toBeVisible();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await expect(card).toBeHidden();

	await page.getByRole('status').filter({ hasText: 'is in the trash' }).getByRole('button', { name: 'Undo' }).click();
	await expect(card).toBeVisible();

	// A screenshot of the operating system, pasted with Ctrl+V: a project in “/Screenshots” at once, as large as the
	// picture and without a timeline
	await expect(page.getByText('pastes a screenshot from the clipboard as a new project in “/Screenshots”')).toBeVisible();
	await page.evaluate(async () => {
		const canvas = new OffscreenCanvas(320, 200);
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#3070c0';
		ctx.fillRect(0, 0, 320, 200);
		const png = await canvas.convertToBlob({ type: 'image/png' });
		const data = new DataTransfer();
		data.items.add(new File([png], 'image.png', { type: 'image/png' }));
		document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
	});
	await expect(page).toHaveURL(/\/screen-capture\/editor\?path=%2FScreenshots%2FScreenshot/);
	await expect(page.getByText('320 × 200 px')).toBeVisible();
	await expect(page.locator('[data-timeline]')).toHaveCount(0);

	// The picture goes back out as PNG
	await page.getByRole('tab', { name: 'File' }).click();
	await page.locator('[data-command="copyPicture"]').first().click();
	await expect(page.getByRole('status').filter({ hasText: 'Picture copied' })).toBeVisible();
	const types = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap((item) => item.types));
	expect(types).toContain('image/png');
});
