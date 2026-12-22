import { expect, test } from '@playwright/test';
import { encodePob2XmlToCode, installTauriMock } from './fixtures/tauriMock';

const SAMPLE_CROSSBOW = `Item Class: Crossbows
Rarity: Rare
Doom Volley
Dyad Crossbow
--------
Physical Damage: 80-160 (augmented)
Critical Hit Chance: 6.50%
Attacks per Second: 1.70
--------
Requirements:
Level: 65
--------
Item Level: 82
--------
+95 to Maximum Life
+40% to Fire Resistance
25% increased Attack Speed
`;

const SAMPLE_POB_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding>
  <Build level="82" className="Mercenary" ascendClassName="Witchhunter" characterName="BoltHunter" mainSocketGroup="1" />
  <Tree>
    <Spec nodes="101,102,103,104" />
  </Tree>
  <Skills>
    <SkillSet>
      <Skill>
        <Gem nameSpec="Galvanic Shards" enabled="true" />
        <Gem nameSpec="Martial Tempo" enabled="true" />
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: Rare
Iron Fang
Dyad Crossbow
--------
Physical Damage: 60-120
Attacks per Second: 1.60
--------
+70 to Maximum Life
    </Item>
    <ItemSet id="1">
      <Slot name="Weapon 1" itemId="1" />
    </ItemSet>
  </Items>
</PathOfBuilding>`;

test.describe('ExileHUD Web E2E', () => {
  test('loads initial sample build and renders KPIs without runtime errors', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await installTauriMock(page);
    await page.goto('/');

    await expect(page.locator('.brand')).toHaveText('ExileHUD');
    await expect(page.locator('.char-name')).toBeVisible();
    await expect(page.locator('.kpi-card')).toHaveCount(4);
    await expect(page.getByText('Maximum Life')).toBeVisible();
    await expect(page.getByText('Weapon DPS')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('simulates item comparison via manual paste and applies to base build', async ({
    page,
  }) => {
    await installTauriMock(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Paste text' }).click();
    await expect(page.getByText('Paste item text (PoE 2)')).toBeVisible();

    await page
      .getByPlaceholder('Paste the text copied with Ctrl+C in Path of Exile 2 here...')
      .fill(SAMPLE_CROSSBOW);
    await page.getByRole('button', { name: 'Analyze item' }).click();

    await expect(page.getByText('1 slot modified in simulation')).toBeVisible();
    await expect(page.locator('.panel.sim')).toContainText('Doom Volley');
    await expect(page.locator('.deltas-strip')).toBeVisible();

    await page.getByRole('button', { name: 'Equip to base' }).click();
    await expect(page.getByText('No temporary changes')).toBeVisible();
    await expect(page.locator('.panel').first()).toContainText('Doom Volley');
  });

  test('imports a PoB2 Base64 code and updates character sidebar', async ({ page }) => {
    await installTauriMock(page);
    await page.goto('/');

    const pobCode = encodePob2XmlToCode(SAMPLE_POB_XML);
    const pobInput = page.getByPlaceholder('PoB2 code...');
    await pobInput.fill(pobCode);
    await pobInput.press('Enter');

    await expect(page.locator('.char-name')).toHaveText('BoltHunter');
    await expect(page.locator('.char-meta').first()).toContainText('Lv 82 • Witchhunter');
    await expect(page.locator('.char-meta').first()).toContainText('4 passives');
    await expect(page.locator('.banner')).toContainText('BoltHunter');
  });

  test('saves an item set and persists language switch to pt-BR', async ({ page }) => {
    await installTauriMock(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Save Set' }).click();
    await page.getByPlaceholder('Set name (e.g., Boss DPS, T15 Map Resist)...').fill('Boss Setup');
    await page.locator('.modal-actions').getByRole('button', { name: 'Save Set' }).click();

    await page.getByRole('button', { name: 'Saved Sets' }).click();
    await expect(page.locator('.modal')).toContainText('Boss Setup');
    await page.locator('.modal-header button').click();

    await page.getByTitle('App Settings').click();
    await page.getByRole('button', { name: 'Português (Brasil)' }).click();
    await page.locator('.modal-header button').click();

    await expect(page.getByRole('button', { name: /Ler do Clipboard/i })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: /Ler do Clipboard/i })).toBeVisible();
  });
});
