import { expect, test } from '@playwright/test';

test('browser-only demo opens with two sample campaigns, and Reset demo restores them', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Spring Roast launch')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Resort linen capsule')).toBeVisible();
  await expect(page.getByText('Demo', { exact: true }).first()).toBeVisible();

  // The worked example has a full graph, concept images and an in-progress client review.
  await page.locator('button', { hasText: 'Spring Roast launch' }).first().click();
  await expect(page.locator('.react-flow__node')).toHaveCount(9);

  // Reload: samples persist and are not duplicated.
  await page.goto('/');
  await expect(page.getByText('Spring Roast launch')).toHaveCount(1);

  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: /Reset demo/ }).click();
  await expect(page.getByText('Spring Roast launch')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Spring Roast launch')).toHaveCount(1);
});
