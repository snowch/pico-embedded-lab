export async function openWalkthrough(page) {
  const summary = page.locator('details.lesson-walkthrough:not([open]) > summary');
  if (await summary.count()) await summary.click();
}
