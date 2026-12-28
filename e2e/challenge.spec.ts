import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const program = (path: string): string =>
  readFileSync(new URL(`../python/${path}`, import.meta.url), 'utf8');

/* ---------- This lab ---------- */

const LAB = {
  kind: 'Recover',
  level: 'Advanced',
  kit: 'lattice-gentle-python-kit.zip',
  reading: '#further-reading',
  readingItems: 3,
  define: 'def recover(oracle) -> list[int]:',
  /** Programs that break a rule of the game, and words the error must contain. */
  misuse: [
    { body: 'return oracle.info("please")', says: /info\(\) with nothing between the parentheses/ },
    { body: 'return [oracle.info() for _ in range(9)]', says: /at most 8 calls/ },
    { body: 'return 7', says: /must return a list of 5 whole numbers, for example \[1, 0, -2, 0, 3\]/ },
    { body: 'return bytes(5)', says: /must return a list of 5 whole numbers/ },
    { body: 'return [1, 0, -2, 0]', says: /Your list has 4 items/ },
    { body: 'return [1, 0, 0.5, 0, 3]', says: /The item at index 2 is not a whole number/ },
  ],
};

/**
 * Each control is the solution without its key idea.
 * SIS without "short": the search tries only 0 and 13. It finds (0, 0, 0, 0, 13), which solves every matrix
 * modulo 13 and is always too long.
 * LWE without "error": the search accepts only exact equations. No game has an exact solution, so the program ends
 * with its last line and returns three zeros.
 * The LWE starter also returns three zeros. They fit a new game with probability 1 in 43,000, so ten games give
 * a win in fewer than 1 of 4,000 runs. All other results are certain.
 */
const EXERCISES = [
  {
    id: 'sis',
    starter: program('starters/sis.py'),
    solution: program('solutions/sis.py'),
    control: program('solutions/sis.py').replace('range(-bound, bound + 1)', '(0, q)'),
    controlSays: 'The vector is too long',
  },
  {
    id: 'lwe',
    starter: program('starters/lwe.py'),
    solution: program('solutions/lwe.py'),
    control: program('solutions/lwe.py').replace('<= bound for row', '<= 0 for row'),
    controlSays: 'This secret does not fit',
  },
];

test('the controls really differ from the solutions', () => {
  for (const { solution, control } of EXERCISES) expect(control).not.toBe(solution);
});

test('the quick reference names the return type of this lab', async ({ page }) => {
  await page.goto('./#challenge');
  await page.locator('#student-python-reference summary').click();
  const reference = page.locator('#student-python-reference ul');
  await expect(reference).toContainText('recover(oracle) returns a list of whole numbers: five for SIS');
  await expect(reference).not.toContainText('returns bytes');
  await expect(reference).not.toContainText('byte format on the card');
});

test('an LWE secret outside 0 to 46 is refused, and the message says how to repair it', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./#challenge');
  await page.locator('#student-exercise').selectOption('lwe');
  await expectError(page, `${LAB.define}\n    return [2, 15, -35]\n`, /must be from 0 to 46, but the item at index 2 is -35\. Use % 47/);
});

test('a Challenge link lands on the panel, and the panel stays in every step and in both reading modes', async ({ page }) => {
  await page.goto('./#challenge');
  const title = page.locator('#challenge h2').first();
  await expect(title).toBeInViewport();
  // The sticky header must not cover the title.
  const header = await page.locator('.cl-topbar').boundingBox();
  expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
  // A Challenge link opens Reference mode; the steps are walked in Guided mode.
  await expect(page.locator('#mode-reference')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Guided', exact: true }).click();

  await page.locator('#student-code').fill('# my program');
  const last = page.locator('#exit-check');
  for (const step of ['2 · SVP/CVP', '3 · Reduce', '4 · LWE & SIS', '5 · Schemes', '6 · Check']) {
    await page.getByRole('button', { name: `Next: ${step} ›` }).click();
    await expect(page.locator('#challenge')).toBeVisible();
  }
  await expect(last).toBeVisible();
  await page.getByRole('button', { name: 'Reference', exact: true }).click();
  await expect(page.locator('#exhibit-1')).toBeVisible();
  await expect(page.locator('#challenge')).toBeVisible();
  await expect(page.locator('#student-code')).toHaveValue('# my program');
  await page.locator('.challenge-callout a').click();
  await expect(title).toBeInViewport();
});

for (const anchor of ['challenge', 'student-adversary', 'attack-challenge']) {
  test(`#${anchor} in Guided mode opens Reference, with the Challenge in view below the top bar`, async ({ page }) => {
    const guided = page.locator('#mode-guided');
    const reference = page.locator('#mode-reference');
    const title = page.locator('#challenge h2').first();
    const toGuided = async (): Promise<void> => {
      await guided.click();
      await expect(guided).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#exhibit-3')).toBeHidden();
    };
    const expectReferenceAtChallenge = async (): Promise<void> => {
      await expect(page).toHaveURL(/#challenge$/);
      await expect(reference).toHaveAttribute('aria-pressed', 'true');
      await expect(guided).toHaveAttribute('aria-pressed', 'false');
      // The whole page shows: a step that Guided mode hides is on the page again.
      await expect(page.locator('#exhibit-3')).toBeVisible();
      await expect(title).toBeInViewport();
      const header = await page.locator('.cl-topbar').boundingBox();
      expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
    };

    // Following the anchor on a page that is open in Guided mode.
    await page.goto('.');
    await toGuided();
    await page.evaluate((hash) => { location.hash = hash; }, `#${anchor}`);
    await expectReferenceAtChallenge();

    // Opening the anchor in a new load, with Guided mode the stored reading mode.
    await toGuided();
    await page.goto('about:blank');
    await page.goto(`./#${anchor}`);
    await expectReferenceAtChallenge();
  });
}

/* ---------- The same in every lab ---------- */

const FIRST = EXERCISES[0]!;
const RUNTIME = { timeout: 120_000 };

/** Start a run and wait for that run, not an earlier one, to finish. */
async function run(page: Page, source: string, trials = 10): Promise<string> {
  const state = page.locator('#student-state');
  const previous = await state.getAttribute('data-run-id');
  await page.locator('#student-code').fill(source);
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(state).not.toHaveAttribute('data-run-id', previous ?? '', RUNTIME);
  await expect(state).toHaveAttribute('data-state', /^(complete|error)$/, RUNTIME);
  return (await state.getAttribute('data-state'))!;
}

async function wins(page: Page, source: string, trials = 10): Promise<number> {
  const state = await run(page, source, trials);
  expect(state, await page.locator('#student-state').innerText()).toBe('complete');
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

async function expectError(page: Page, source: string, says: string | RegExp): Promise<void> {
  expect(await run(page, source)).toBe('error');
  await expect(page.locator('#student-state')).toContainText(says);
  await expect(page.locator('#student-wins')).toHaveText('0');
}

test.describe('Python Challenge', () => {
  test.describe.configure({ timeout: 180_000 });

  test('the panel has the shared layout and loads no Python before the first run', async ({ page }) => {
    const runtimeRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/pyodide/')) runtimeRequests.push(request.url());
    });
    await page.goto('.');
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveText(
      '🎯 Challenge — write your own attack in Python and measure it →',
    );
    await page.locator('.challenge-callout a').click();
    await expect(page).toHaveURL(/#challenge$/);
    await expect(page.locator('#challenge h2').first()).toHaveText('Challenge');
    await expect(page.locator('#challenge h2').first()).toBeInViewport();
    await expect(page.locator('.challenge-kind')).toHaveText(LAB.kind);
    await expect(page.locator('.challenge-level')).toHaveText(LAB.level);
    // The panel stands after every exhibit and before the page's footer and its reading list.
    expect(await page.evaluate((reading) => {
      const panel = document.querySelector('#challenge')!;
      const before = (selector: string) =>
        Boolean(panel.compareDocumentPosition(document.querySelector(selector)!) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { count: document.querySelectorAll('#challenge').length, footer: before('footer'), reading: before(reading) };
    }, LAB.reading)).toEqual({ count: 1, footer: true, reading: true });
    // The reading list keeps every entry that it had. Later additions are welcome.
    expect(await page.locator(`${LAB.reading} li`).count()).toBeGreaterThanOrEqual(LAB.readingItems);
    await expect(page.locator('#challenge')).toHaveAttribute('data-runner-release', '2026.12.10.1');
    await expect(page.locator('#challenge')).toHaveAttribute('data-pyodide-version', '314.0.8');
    expect(
      await page.locator('[data-challenge-part]').evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).dataset.challengePart),
      ),
    ).toEqual(['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit']);

    for (const exercise of EXERCISES) {
      if (EXERCISES.length > 1) await page.locator('#student-exercise').selectOption(exercise.id);
      await expect(page.locator('#student-code')).toHaveValue(exercise.starter);
      expect(exercise.starter).toContain(LAB.define);
    }
    const kit = page.locator('#student-python-kit a');
    await expect(kit).toHaveAttribute('href', LAB.kit);
    const file = await page.request.get(new URL(LAB.kit, page.url()).href);
    expect(file.status()).toBe(200);
    expect((await file.body()).subarray(0, 2).toString()).toBe('PK');
    expect(runtimeRequests).toEqual([]);
  });

  test('earlier Challenge links open the same panel', async ({ page }) => {
    for (const anchor of ['student-adversary', 'attack-challenge']) {
      await page.goto(`./#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(page.locator('#challenge h2').first()).toBeInViewport();
    }
    await page.evaluate(() => { location.hash = '#attack-challenge'; });
    await expect(page).toHaveURL(/#challenge$/);
  });

  for (const exercise of EXERCISES) {
    test(`${exercise.id}: the solution wins every game, the starter and the control win none`, async ({ page }) => {
      await page.goto('./#challenge');
      if (EXERCISES.length > 1) await page.locator('#student-exercise').selectOption(exercise.id);
      expect(await wins(page, exercise.starter)).toBe(0);
      expect(await wins(page, exercise.control)).toBe(0);
      await expect(page.locator('#student-trial')).toContainText(exercise.controlSays);
      expect(await wins(page, exercise.solution)).toBe(10);
      await expect(page.locator('#student-success')).toHaveText(/100/);

      // The solution on the page is the program that was just measured.
      await page.locator('#student-worked summary').click();
      await expect(page.locator('#student-worked-code')).toHaveText(exercise.solution);
      await page.locator('#student-load-worked').click();
      await expect(page.locator('#student-code')).toHaveValue(exercise.solution);
    });
  }

  test('a result stays until the program really changes, and every run is new', async ({ page }) => {
    await page.goto('./#challenge');
    const state = page.locator('#student-state');
    expect(await wins(page, FIRST.solution)).toBe(10);
    const first = (await state.getAttribute('data-run-id'))!;
    await page.locator('#student-code').dispatchEvent('input');
    await page.locator('#student-trials').dispatchEvent('input');
    await expect(state).toHaveAttribute('data-state', 'complete');
    await expect(state).toHaveAttribute('data-run-id', first);

    await page.locator('#student-code').fill(`${FIRST.solution}\n# a real change\n`);
    await expect(state).toHaveAttribute('data-state', 'retired');
    await expect(state).toContainText('Run again');

    await page.locator('#student-run').click();
    await expect(state).not.toHaveAttribute('data-run-id', first);
    const second = (await state.getAttribute('data-run-id'))!;
    await page.locator('#student-run').dispatchEvent('click');
    await expect(state).toHaveAttribute('data-state', 'complete', RUNTIME);
    await expect(state).toHaveAttribute('data-run-id', second);
  });

  test('breaking a rule of the game is an error, never a win, and the next run is clean', async ({ page }) => {
    await page.goto('./#challenge');
    for (const { body, says } of LAB.misuse) {
      await expectError(page, `${LAB.define}\n    ${body}\n`, says);
    }
    expect(await wins(page, FIRST.solution)).toBe(10);
  });

  test('exceptions, missing answers and endless loops are named, and the next run is clean', async ({ page }) => {
    await page.goto('./#challenge');
    await expectError(page, `${LAB.define}\n    raise RuntimeError("student marker")\n`, 'student marker');
    await expectError(page, `${LAB.define}\n    pass\n`, 'finished without returning anything');
    await expectError(page, `${LAB.define}\n    while True:\n        pass\n`, 'exceeded its 4000 ms time limit');
    expect(await wins(page, FIRST.solution)).toBe(10);
  });

  test('when Python cannot load, the page says so and still offers the kit', async ({ page }) => {
    await page.route('**/pyodide/**', (route) => route.abort());
    await page.goto('./#challenge');
    await expectError(page, FIRST.solution, 'Python could not be loaded');
    await expect(page.locator('#student-python-kit a')).toBeVisible();
  });

  test('shared links carry the program without running it, and bad links are refused', async ({ page, context }) => {
    await page.goto('./#challenge');
    await page.locator('#student-code').fill(FIRST.control);
    await page.locator('#student-share').click();
    const link = await page.locator('#student-share-link').evaluate((node) =>
      (node as HTMLInputElement).value || (node as HTMLAnchorElement).href || node.textContent || '',
    );
    expect(link).toContain('#share=');

    await page.locator('#student-code').fill(`# ${'x'.repeat(9000)}\n${FIRST.control}`);
    await page.locator('#student-share').click();
    await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
    await expect(page.locator('#student-share-link')).toBeHidden();

    for (const [url, opened] of [[link, true], [`${page.url().split('#')[0]}#share=not-really-base64!!`, false]] as const) {
      const other = await context.newPage();
      const requested: string[] = [];
      other.on('request', (request) => requested.push(request.url()));
      await other.goto(url);
      if (opened) await expect(other.locator('#student-code')).toHaveValue(FIRST.control);
      else await expect(other.locator('#student-share-status')).toContainText('damaged');
      await expect(other.locator('#student-completed')).toHaveText('0');
      expect(requested.some((request) => request.includes('/pyodide/'))).toBe(false);
      await other.close();
    }
  });

  for (const [name, width] of [['desktop', 1280], ['phone', 380], ['small phone', 320]] as const) {
    test(`the finished panel passes axe and fits a ${name} screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('./#challenge');
      expect(await wins(page, FIRST.solution)).toBe(10);
      await page.locator('#student-worked summary').click();
      const results = await new AxeBuilder({ page }).include('#challenge').include(LAB.reading).analyze();
      expect(results.violations).toEqual([]);
      const tooWide = await page.locator(`#challenge, ${LAB.reading}`).evaluateAll((nodes) =>
        nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.id),
      );
      expect(tooWide).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});

test('Exhibit 4 offers the Challenge, and its link lands on the panel', async ({ page }) => {
  await page.goto('./#exhibit-4');
  const link = page.locator('#exhibit-4').getByRole('link', { name: 'Challenge', exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.locator('#challenge h2').first()).toBeInViewport();
});
