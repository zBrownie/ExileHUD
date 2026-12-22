import assert from 'node:assert/strict';

describe('ExileHUD Native Tauri E2E', () => {
  it('boots the desktop window and renders the initial build and KPIs', async () => {
    const brand = await $('.brand');
    await brand.waitForDisplayed({ timeout: 15000 });
    assert.equal(await brand.getText(), 'ExileHUD');

    const charName = await $('.char-name');
    await charName.waitForDisplayed({ timeout: 5000 });
    assert.ok((await charName.getText()).length > 0);

    const kpiCards = await $$('.kpi-card');
    assert.equal(kpiCards.length, 4);
  });

  it('switches between desktop mode and in-game overlay via real Rust IPC', async () => {
    const overlayBtn = await $('header.titlebar .titlebar-right button.btn.btn-sm');
    await overlayBtn.waitForClickable({ timeout: 5000 });
    await overlayBtn.click();

    const overlayRoot = await $('.overlay-root.steam-mode');
    await overlayRoot.waitForDisplayed({ timeout: 10000 });

    const returnBtn = await $('.steam-dock-btn[title*="Main"], .steam-dock-btn[title*="Principal"]');
    await returnBtn.waitForClickable({ timeout: 5000 });
    await returnBtn.click();

    const titlebar = await $('header.titlebar');
    await titlebar.waitForDisplayed({ timeout: 10000 });
  });
});
