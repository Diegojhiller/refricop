import { expect } from '@playwright/test';

export const PASSWORD = 'Prueba123';

export const login = async (page, email) => {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(PASSWORD);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard/);
};

// Ningún elemento debe salirse del ancho de la pantalla
export const horizontalOverflow = (page) => page.evaluate(() => {
  const width = window.innerWidth;
  return [...document.querySelectorAll('body *')]
    .filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.right > width + 1 && getComputedStyle(el).position !== 'fixed';
    })
    .slice(0, 3)
    .map(el => `${el.tagName}.${el.className}`.slice(0, 60));
});

export const toast = (page) => page.locator('.Toastify__toast').last();
