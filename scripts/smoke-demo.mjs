#!/usr/bin/env node
// Prueba de humo en MODO DEMO (no toca la base real): arranca la app y recorre lo esencial.
//   node scripts/smoke-demo.mjs        → sale con código 0 si todo pasa, 1 si algo falla
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 5199;
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], {
  env: { ...process.env, VITE_DEMO_MODE: 'true' }, stdio: 'ignore',
});
const results = [];
const check = (name, ok) => { results.push(ok); console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(`http://localhost:${PORT}`)).ok) break; } catch { /* aún arrancando */ }
    await sleep(500);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${PORT}`);
  await page.waitForSelector('[aria-label="Notificaciones"]', { timeout: 15000 });
  if (await page.locator('text=Entendido').count()) await page.click('text=Entendido');

  check('el Dashboard es la pantalla principal', (await page.locator('.dashboard-overview').count()) > 0);
  await page.click('.sidebar__nav-item:has-text("Proyectos")');
  await page.waitForSelector('.kanban-column');
  check('el tablero carga con columnas', (await page.locator('.kanban-column').count()) > 5);
  await page.locator('[aria-label^="Agregar tarjeta a"]').first().click();
  await page.fill('#card-title', 'Tarjeta de humo');
  await page.fill('#card-description', 'Descripción de humo');
  await page.fill('#card-due-date', '2026-12-31');
  await page.click('.create-card-form button[type=submit]');
  check('se crea una tarjeta', (await page.locator('text=Tarjeta de humo').count()) > 0);
  await page.locator('.kanban-card:has-text("Tarjeta de humo")').first().click();
  await page.waitForSelector('.subtasks__add input');
  await page.fill('.subtasks__add input', 'Subtarea de humo');
  await page.keyboard.press('Enter');
  await sleep(400);
  check('se añade una subtarea', (await page.locator('.subtasks__item').count()) === 1);
  await page.keyboard.press('Escape');
  for (const [menu, selector, label] of [
    ['Dashboard', '.metrics', 'el Dashboard muestra métricas'],
    ['Calendario', '.calendar__grid', 'el Calendario carga'],
    ['Usuarios', '.users-panel__table', 'el panel de Usuarios carga'],
  ]) {
    await page.click(`.sidebar__nav-item:has-text("${menu}")`);
    await page.waitForSelector(selector, { timeout: 8000 }).then(() => check(label, true)).catch(() => check(label, false));
  }
  await page.click('.sidebar__help-btn');
  check('el panel desplegable de Reportes abre (admin)', (await page.locator('.sidebar .rp__tabs button').count()) === 3);
  check('sin errores de JavaScript', errors.length === 0);
  if (errors.length) console.log(errors.slice(0, 3));
  await browser.close();
} catch (err) {
  console.log('FALLA error inesperado:', err.message);
  results.push(false);
} finally {
  server.kill();
}
const allOk = results.length > 0 && results.every(Boolean);
console.log(allOk ? '\nPRUEBA DE HUMO: TODO BIEN' : '\nPRUEBA DE HUMO: HAY FALLAS');
process.exit(allOk ? 0 : 1);
