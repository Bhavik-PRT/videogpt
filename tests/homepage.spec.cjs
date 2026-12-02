const { test, expect, devices } = require('@playwright/test');

const article = 'Why AI Video Creators Need Access to a Large Music Library';
const articlePath = '/blog/why-ai-video-creators-need-access-to-a-large-music-library';
const footer = [
  ['Terms & Conditions', '/privacy#terms-of-service'],
  ['Privacy Policy', '/privacy#privacy-policy'],
  ['Step By Step Guide', '/blog/step-by-step-guide-to-create-stunning-ai-generated-anime-videos-with-videogpt'],
];

async function clickAndFind(page, control, destination, assertion = expect) {
  const context = page.context();
  let openedPage;
  const onPage = (tab) => { openedPage = tab; };
  context.on('page', onPage);
  try {
    const initialURL = page.url();
    await control.click();
    await assertion.poll(() => {
      const url = (openedPage || page).url();
      return url !== initialURL && destination.test(url);
    }, { message: 'The control should open its expected destination' }).toBe(true);
    const target = openedPage || page;
    return target.url() !== initialURL && destination.test(target.url()) ? target : undefined;
  } finally {
    context.off('page', onPage);
  }
}

const headerItem = (page, name) => page.locator('.header-link-button').filter({ hasText: name }).filter({ visible: true });
const pricingHeading = (page) => page.getByRole('heading', { name: 'Pricing', exact: true });
const hero = (page) => page.getByRole('heading', { name: 'AI Video Generator', exact: true });
const tryItFree = (page) => page.getByText('Try it Free', { exact: true }).filter({ visible: true });

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response?.ok(), 'Homepage response should be successful').toBe(true);
});

test('HP-01 homepage loads and shows the hero', async ({ page, headless }) => {
  await expect(hero(page)).toBeVisible();
  await expect(tryItFree(page)).toBeVisible();

  if (!headless) {
    await test.step('Keep the homepage visible for five seconds', async () => {
      await page.waitForTimeout(5000);
    });
  }
});

test('HP-02 Try it Free opens the intended destination', async ({ page }) => {
  const expected = process.env.VIDEOGPT_TRY_FREE_URL;
  const target = expected ? new RegExp('^' + escapeRegex(expected) + '(?:[/?#]|$)') : /^https?:/;
  const destination = await clickAndFind(page, tryItFree(page), target);
  await expect(destination.locator('body')).toBeVisible();
});

test('HP-03 header navigation scrolls to each section', async ({ page }) => {
  const sections = [
    ['Features', page.getByRole('heading', { name: 'Generate video stories with VideoGPT' })],
    ['Testimonials', page.locator('#testimonials')],
    ['Pricing', pricingHeading(page)],
  ];
  for (const [label, heading] of sections) {
    await test.step(label, async () => {
      await headerItem(page, label).click();
      await expect.soft(heading).toBeInViewport();
    });
  }
});

test('HP-04 Music Videos opens the music video generator', async ({ page }) => {
  await page.getByRole('link', { name: 'Music Videos', exact: true }).click();
  await expect(page).toHaveURL(/\/ai-music-video-generator\/?(?:[?#].*)?$/);
  await expect(page.getByRole('heading', { name: /AI Music Video Generator/i }).first()).toBeVisible();
});

test('HP-05 the FAQ answer expands and collapses', async ({ page }) => {
  const heading = page.getByRole('heading', { name: 'What is VideoGPT?', exact: true });
  const control = page.getByRole('button', { name: 'What is VideoGPT?', exact: true }).or(heading).first();
  const answer = page.getByText(/^VideoGPT is an AI video generator\./).first();
  await expect(answer, 'The answer should start collapsed').toBeHidden();
  await control.click();
  await expect(answer).toBeVisible();
  await control.click();
  await expect(answer).toBeHidden();
});

test.describe('mobile', () => {
  const { defaultBrowserType, ...mobileOptions } = devices['Pixel 7'];
  test.use(mobileOptions);

  test('HP-06 mobile hero and pricing are reachable without horizontal overflow', async ({ page }) => {
    await expect(hero(page)).toBeVisible();
    await expect(tryItFree(page)).toBeVisible();
    await tryItFree(page).click({ trial: true });
    await page.locator('.mobile-header-actions .nav-icon3').click();
    await page.locator('.header-buttons-group-mobile').getByRole('button', { name: 'Pricing', exact: true }).click();
    await expect(pricingHeading(page)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
});

test('HP-07 Free, Weekly and Yearly select their matching plans', async ({ page }) => {
  const plans = [
    ['Free', /Generate up to 3 videos per day/],
    ['Weekly', /\/\s*week/i],
    ['Yearly', /\/\s*year/i],
  ];
  for (const [label, billing] of plans) {
    await test.step(label, async () => {
      await page.locator('.pricing-button:visible .content').getByText(label, { exact: true }).or(
        page.locator('.pricing-button:visible .content').filter({ hasText: new RegExp('^\\s*' + label + '\\s*$') })
      ).first().click();
      const card = page.locator('.pricing-card-wrapper:not([inert])').filter({ visible: true });
      await expect(card.getByText(billing).first()).toBeVisible();
    });
  }
});

test('HP-08 both Apply Now controls open the application entry point', async ({ page }) => {
  const expected = process.env.VIDEOGPT_AMBASSADOR_URL;
  const applicationURL = expected ? new RegExp('^' + escapeRegex(expected) + '(?:[/?#]|$)') : /^https?:/;
  for (const index of [0, 1]) {
    await test.step('Apply Now control ' + (index + 1), async () => {
      await page.goto('/');
      await headerItem(page, 'Become Ambassador').click();
      await expect(page.getByRole('heading', { name: 'Become Ambassador', exact: true })).toBeInViewport();
      const buttons = page.locator('.ambassador-apply-btn').filter({ visible: true });
      await expect(buttons).toHaveCount(2);
      const target = await clickAndFind(page, buttons.nth(index), applicationURL, expect.configure({ soft: true }));
      if (target) {
        await expect(target.locator('body')).toBeVisible();
        if (target !== page) await target.close();
      }
    });
  }
});

test('HP-09 footer links point to working destinations', async ({ page }) => {
  const support = page.getByRole('link', { name: 'Support', exact: true });
  await expect(support).toHaveAttribute('href', /^mailto:help@videogpt\.io(?:\?|$)/i);
  for (const [label, path] of footer) {
    await test.step(label, async () => {
      const link = page.getByRole('link', { name: label, exact: true });
      await expect(link).toHaveAttribute('href', path);
      const destination = await clickAndFind(page, link, new RegExp(escapeRegex(path) + '$'));
      await expect(destination.locator('body')).toBeVisible();
      if (destination !== page) await destination.close();
      else await page.goto('/');
    });
  }
});

test('HP-10 a homepage blog article opens with its title', async ({ page }) => {
  const link = page.locator('.footer-blog-link').filter({ hasText: article }).filter({ visible: true });
  const destination = await clickAndFind(page, link, new RegExp(escapeRegex(articlePath) + '/?$'));
  await expect(destination.getByRole('heading', { level: 1, name: article, exact: true })).toBeVisible();
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
