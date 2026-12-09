import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const FRONTEND_DIR = resolve(process.cwd());
const BACKEND_DIR = resolve(FRONTEND_DIR, '..', 'backend');
const PYTHON_EXE =
  process.env.PLAYWRIGHT_PYTHON ||
  (process.platform === 'win32'
    ? join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
    : join(BACKEND_DIR, '.venv', 'bin', 'python'));

function freePort() {
  return new Promise((res, rej) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close((err) => (err ? rej(err) : res(port)));
    });
  });
}

async function waitForHttp(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function stopProcess(proc) {
  return new Promise((res) => {
    if (!proc || proc.exitCode !== null) return res();
    proc.once('exit', () => res());
    proc.kill('SIGTERM');
    setTimeout(() => {
      if (proc.exitCode === null) proc.kill('SIGKILL');
      res();
    }, 3000);
  });
}

async function loginThroughUi(page, baseUrl, username, password) {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test.describe.serial('TableTurn Full-Stack E2E (React + FastAPI + SQLite)', () => {
  let tempDir;
  let dbPath;
  let backendPort;
  let frontendPort;
  let backendUrl;
  let frontendUrl;
  let backendProc;
  let frontendProc;

  const jwtSecret = randomBytes(32).toString('hex');
  const passwords = {
    meera: `pw-h-${randomBytes(6).toString('hex')}`,
    joseph: `pw-s-${randomBytes(6).toString('hex')}`,
    ravi: `pw-m-${randomBytes(6).toString('hex')}`,
  };

  async function startBackend() {
    backendProc = spawn(PYTHON_EXE, ['-m', 'tableturn'], {
      cwd: BACKEND_DIR,
      env: {
        ...process.env,
        DATABASE_URL: `sqlite:///${dbPath.replace(/\\/g, '/')}`,
        HOST: '127.0.0.1',
        PORT: String(backendPort),
        CORS_ORIGINS: frontendUrl,
        SEED_DIR: join(BACKEND_DIR, 'seed'),
        JWT_SECRET_KEY: jwtSecret,
        SEED_DEMO_USERS: 'true',
        DEMO_HOST_PASSWORD: passwords.meera,
        DEMO_STAFF_PASSWORD: passwords.joseph,
        DEMO_MANAGER_PASSWORD: passwords.ravi,
        RATE_LIMIT_PER_MINUTE: '1000',
      },
      stdio: 'pipe',
    });
    await waitForHttp(`${backendUrl}/ready`, 25_000);
  }

  test.beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'tableturn-e2e-'));
    dbPath = join(tempDir, 'e2e.db');
    backendPort = await freePort();
    frontendPort = await freePort();
    backendUrl = `http://127.0.0.1:${backendPort}`;
    frontendUrl = `http://127.0.0.1:${frontendPort}`;

    await startBackend();

    const viteBin = join(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
    frontendProc = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', String(frontendPort)], {
      cwd: FRONTEND_DIR,
      env: {
        ...process.env,
        VITE_API_BASE_URL: backendUrl,
        VITE_ENABLE_DEMO_LOGIN: 'false',
      },
      stdio: 'pipe',
    });
    await waitForHttp(frontendUrl, 25_000);
  });

  test.afterAll(async () => {
    await stopProcess(frontendProc);
    await stopProcess(backendProc);
    try {
      rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // Windows file handle cleanup best effort
    }
  });

  test('role access guards block guest from staff and staff from manager settings', async ({ browser }) => {
    const guestCtx = await browser.newContext();
    const guestPage = await guestCtx.newPage();
    await guestPage.goto(`${frontendUrl}/host/floor`);
    await expect(guestPage).toHaveURL(/\/login\?next=%2Fhost%2Ffloor/);
    await guestCtx.close();

    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await loginThroughUi(staffPage, frontendUrl, 'joseph', passwords.joseph);
    await expect(staffPage).toHaveURL(`${frontendUrl}/staff`);
    await staffPage.goto(`${frontendUrl}/manager/settings`);
    await expect(staffPage.getByText('Access restricted')).toBeVisible();
    await staffCtx.close();
  });

  test('waitlist -> assign -> seat -> leave -> clear -> backend restart persists data', async ({ page }) => {
    await loginThroughUi(page, frontendUrl, 'meera', passwords.meera);
    await expect(page).toHaveURL(`${frontendUrl}/host/floor`);

    // 1. Add Deshmukh (4 covers, notes) + hand off slip
    await page.getByRole('link', { name: /^Waitlist/ }).click();
    await expect(page).toHaveURL(`${frontendUrl}/host/waitlist`);
    await page.getByLabel(/Name/).fill('Deshmukh');
    await page.locator('#party-covers').fill('4');
    await page.getByLabel(/Notes/).fill('Birthday table');
    await page.getByRole('button', { name: 'Add to the list' }).click();
    await page.getByRole('button', { name: /Deshmukh party/ }).click();
    await page.getByRole('button', { name: 'OK, next party' }).click();

    // Add second waiting party Apte so we also verify waiting party persists across restart
    await page.getByLabel(/Name/).fill('Apte');
    await page.locator('#party-covers').fill('2');
    await page.getByRole('button', { name: 'Add to the list' }).click();
    await page.getByRole('button', { name: /Apte party/ }).click();
    await page.getByRole('button', { name: 'OK, next party' }).click();

    // 2. Floor: assign W001 Deshmukh to T11, then confirm seated
    await page.getByRole('link', { name: /^The floor/ }).click();
    await page.getByRole('button', { name: /^Table T11,/ }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByRole('button', { name: /^Party to seat/ }).click();
    await page.getByRole('option', { name: /W001.*Deshmukh/ }).click();
    await drawer.getByRole('button', { name: 'Assign' }).click();
    await expect(drawer.getByText(/W001 assigned to T11/)).toBeVisible();
    await drawer.getByRole('button', { name: 'Confirm seated' }).click();
    await expect(drawer.getByText(/W001 seated at T11/)).toBeVisible();
    await drawer.getByRole('button', { name: 'Close' }).click();

    // 3. Staff signs in, marks T11 Leave -> Clear
    await page.getByRole('button', { name: 'Sign out' }).click();
    await loginThroughUi(page, frontendUrl, 'joseph', passwords.joseph);
    await expect(page).toHaveURL(`${frontendUrl}/staff`);
    await page.getByRole('button', { name: /^Table T11,/ }).click();
    await drawer.getByRole('button', { name: 'Leave' }).click();
    await expect(drawer.getByText(/The table needs clearing now/)).toBeVisible();
    await drawer.getByRole('button', { name: 'Clear' }).click();
    await expect(drawer.getByText(/T11 is free/)).toBeVisible();
    await drawer.getByRole('button', { name: 'Close' }).click();

    // 4. Restart the backend process cleanly and verify persisted SQLite state
    await stopProcess(backendProc);
    await startBackend();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await loginThroughUi(page, frontendUrl, 'ravi', passwords.ravi);
    await expect(page).toHaveURL(`${frontendUrl}/manager/board`);
    await expect(page.getByText('Deshmukh')).toBeVisible();
    await expect(page.getByText('Apte')).toBeVisible();
    await page.getByRole('link', { name: /^Event history/ }).click();
    await expect(page.getByRole('cell', { name: 'cleared' }).first()).toBeVisible();
  });

  test('two-session real-time SSE sync propagates table changes without reload', async ({ browser }) => {
    const hostCtx = await browser.newContext();
    const staffCtx = await browser.newContext();
    const hostPage = await hostCtx.newPage();
    const staffPage = await staffCtx.newPage();

    try {
      await loginThroughUi(hostPage, frontendUrl, 'meera', passwords.meera);
      await loginThroughUi(staffPage, frontendUrl, 'joseph', passwords.joseph);
      await expect(hostPage.getByLabel('Live sync live')).toBeVisible();
      await expect(staffPage.getByLabel('Live sync live')).toBeVisible();

      // Host seats waiting W002 Apte at T01 -> Staff's screen updates live without reloading
      await hostPage.getByRole('button', { name: /^Table T01,/ }).click();
      const drawer = hostPage.getByRole('dialog');
      await drawer.getByRole('button', { name: 'Seat', exact: true }).click();
      await expect(drawer.getByText(/seated at T01/)).toBeVisible();

      const staffT01 = staffPage.getByRole('button', { name: 'Table T01, 2 seats, seated' });
      await expect(staffT01).toBeVisible();
      await expect(staffT01).toContainText('W002');
    } finally {
      await hostCtx.close();
      await staffCtx.close();
    }
  });

  test('backend-down scenario displays Backend unreachable banner', async ({ page }) => {
    await loginThroughUi(page, frontendUrl, 'meera', passwords.meera);
    await expect(page).toHaveURL(`${frontendUrl}/host/floor`);
    await stopProcess(backendProc);
    await page.reload();
    await expect(page.getByText('Backend unreachable')).toBeVisible({ timeout: 15_000 });
  });
});
