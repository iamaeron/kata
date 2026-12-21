// Run against a local dev server and its database. Only disposable fixtures are changed.
// KATA_PLAYWRIGHT_MODULE points to an installed Playwright module (not a production dependency).
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
if (!process.env.KATA_TEST_BASE_URL || !process.env.KATA_PLAYWRIGHT_MODULE)
	throw Error('Set KATA_TEST_BASE_URL and KATA_PLAYWRIGHT_MODULE');
const { db, sqlClient } = await import('../src/lib/server/db');
const { user, account } = await import('../src/lib/server/db/schema');
const { createProject } = await import('../src/lib/server/projects');
const { chromium } = await import(process.env.KATA_PLAYWRIGHT_MODULE);
const owner = randomUUID(),
	email = `${owner}@example.test`,
	password = randomUUID();
let browser: any;
let page: any;
try {
	await db
		.insert(user)
		.values({ id: owner, name: 'Disposable cache test', email, emailVerified: true });
	await db.insert(account).values({
		id: randomUUID(),
		accountId: owner,
		providerId: 'credential',
		userId: owner,
		password: await hashPassword(password)
	});
	const a = await createProject(owner, 'Cache Project A');
	const b = await createProject(owner, 'Cache Project B');
	browser = await chromium.launch({
		headless: true,
		executablePath: process.env.KATA_CHROMIUM_PATH || '/usr/bin/chromium',
		args: ['--no-sandbox']
	});
	const context = await browser.newContext({ baseURL: process.env.KATA_TEST_BASE_URL });
	const login = await context.request.post('/api/auth/sign-in/email', {
		data: { email, password },
		headers: { Origin: process.env.KATA_TEST_BASE_URL }
	});
	assert.equal(login.status(), 200);
	page = await context.newPage();
	page.setDefaultTimeout(10000);
	const errors: string[] = [];
	page.on('pageerror', (error: Error) => {
		errors.push(error.message);
		console.log('Browser error:', error.message);
	});
	const requests: string[] = [];
	page.on('request', (req: any) => {
		if (
			req.method() === 'GET' &&
			/\/api\/projects(?:\/[^/]+\/keys)?$/.test(new URL(req.url()).pathname)
		)
			requests.push(new URL(req.url()).pathname);
	});
	const count = (id: string) => requests.filter((p) => p === `/api/projects/${id}/keys`).length;
	const response = await page.goto(process.env.KATA_TEST_PAGE_URL || '/dashboard');
	assert.equal(response.status(), 200, 'authenticated dashboard must render on the server');
	const html = await response.text();
	assert.ok(
		html.includes(a.name) && html.includes(b.name),
		'initial HTML must contain the project list before hydration'
	);
	await page
		.getByRole('heading', { name: /Your projects/ })
		.waitFor()
		.catch(async (e: unknown) => {
			console.log(
				'Dashboard diagnostics:',
				page.url(),
				errors,
				await page.locator('body').innerText()
			);
			throw e;
		});
	await page.waitForTimeout(1200);
	console.log('Dashboard loaded', errors);
	async function openKeys(name: string) {
		console.log('Opening keys:', name);
		await page.getByRole('button', { name: `Actions for ${name}`, exact: true }).click();
		await page
			.getByRole('menuitem', { name: 'Connect MCP', exact: true })
			.click()
			.catch(async (e: unknown) => {
				console.log('Menu diagnostics:', await page.locator('body').innerText());
				throw e;
			});
		await page.getByRole('button', { name: 'Generate key', exact: true }).waitFor();
		await page.waitForTimeout(180);
	}
	await openKeys(a.name);
	assert.equal(count(a.id), 1);
	await page.getByRole('button', { name: 'Close MCP settings' }).click();
	await openKeys(a.name);
	assert.equal(count(a.id), 1, 'fresh dialog reopen must reuse cached metadata');
	await page.getByRole('textbox', { name: 'Key name', exact: true }).fill('Cache test key');
	await page.getByRole('button', { name: 'Generate key', exact: true }).click();
	await page.getByRole('region', { name: 'New project key', exact: true }).waitFor();
	await page.getByRole('button', { name: 'Revoke Cache test key', exact: true }).waitFor();
	assert.equal(count(a.id), 2, 'generate must refresh metadata');
	await page.getByRole('button', { name: 'Close MCP settings' }).click();
	await openKeys(a.name);
	assert.equal(count(a.id), 2);
	assert.equal(
		await page.getByRole('region', { name: 'New project key', exact: true }).count(),
		0,
		'secret must disappear on close'
	);
	await page.getByRole('button', { name: 'Revoke Cache test key', exact: true }).click();
	await page.getByRole('button', { name: 'Revoke key', exact: true }).click();
	await page.getByText(/Revoked$/).waitFor();
	assert.equal(count(a.id), 3, 'revoke must refresh metadata');
	await page.getByRole('button', { name: 'Close MCP settings' }).click();
	await openKeys(b.name);
	assert.equal(count(b.id), 1, 'different projects must fetch separate key lists');
	assert.equal(
		await page.getByText('Cache test key', { exact: true }).count(),
		0,
		'project A keys must not appear in B'
	);
	await page.getByRole('button', { name: 'Close MCP settings' }).click();
	await page.locator(`a.project-card[href='/projects/${a.id}']`).click();
	await page.getByTitle(`Switch project: ${a.name}`).click();
	await page.getByRole('menuitem', { name: b.name, exact: true }).waitFor();
	assert.equal(
		requests.filter((p) => p === '/api/projects').length,
		0,
		'switcher must reuse server-seeded dashboard list'
	);
	await page.keyboard.press('Escape');
	await page.getByRole('link', { name: 'Projects', exact: true }).click();
	await page.getByRole('button', { name: 'New project', exact: true }).click();
	await page
		.getByRole('textbox', { name: 'Project name', exact: true })
		.fill('Created by mutation');
	await page.getByRole('button', { name: 'Create project', exact: true }).click();
	await page.waitForURL(/\/projects\//);
	await page.getByTitle('Switch project: Created by mutation').click();
	await page.getByRole('menuitem', { name: 'Created by mutation', exact: true }).waitFor();
	await page.keyboard.press('Escape');
	await page.getByRole('link', { name: 'Projects', exact: true }).click();
	await page.getByRole('button', { name: 'Actions for Created by mutation', exact: true }).click();
	await page.getByRole('menuitem', { name: 'Delete project', exact: true }).click();
	await page.getByRole('button', { name: 'Delete project', exact: true }).click();
	await page.waitForTimeout(300);
	assert.equal(
		await page.getByRole('heading', { name: 'Created by mutation', exact: true }).count(),
		0
	);
	await page.locator('input[type=file]').setInputFiles({
		name: 'cache-test.json',
		mimeType: 'application/json',
		buffer: Buffer.from(
			JSON.stringify([
				{
					id: 'fixture-icon',
					name: 'Fixture icon',
					size: 24,
					variants: [{ id: 'regular', name: 'Regular', shapes: [] }]
				}
			])
		)
	});
	await page.getByRole('radio', { name: 'Save as a separate project' }).check();
	await page
		.getByRole('textbox', { name: 'Project name', exact: true })
		.fill('Imported by mutation');
	await page.getByRole('button', { name: 'Import icons', exact: true }).click();
	await page.waitForURL(/\/projects\//);
	await page.getByTitle('Switch project: Imported by mutation').click();
	await page.getByRole('menuitem', { name: 'Imported by mutation', exact: true }).waitFor();
	await page.keyboard.press('Escape');
	await page.getByRole('link', { name: 'Projects', exact: true }).click();
	await page.getByRole('button', { name: 'Log out', exact: true }).click();
	await page.waitForURL('**/login');
	assert.deepEqual(errors, []);
	console.log(
		'Passed: cached reopens, key generation/revocation refresh, secret clearing, project isolation, shared dashboard/switcher cache, create/delete/import mutations, logout, no browser errors.'
	);
} catch (error) {
	console.log('Failure page:', page?.url(), await page?.locator('body').innerText());
	if (page)
		console.log(
			'Dev overlay:',
			await page
				.locator('vite-error-overlay')
				.evaluateAll((items: Element[]) =>
					items.map((item) => item.shadowRoot?.querySelector('.message-body')?.textContent)
				)
		);
	throw error;
} finally {
	await browser?.close();
	await db.delete(user).where(eq(user.id, owner));
	await sqlClient.end();
}
