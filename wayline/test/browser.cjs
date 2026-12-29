"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");

async function check(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, offline: true });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL(resolve(__dirname, "../index.html")).href);
  const details = page.locator("#details");
  const fitsScreen = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.equal(await fitsScreen(), true);
  assert.equal(await page.locator("#stations text").count(), 17);
  assert.match(await details.innerText(), /Arrive at 08:24/);
  assert.equal(await page.locator("#choices button").count(), 2);
  await page.screenshot({ path: `wayline-${width}.png`, fullPage: true });

  await page.getByRole("button", { name: /Direct/ }).click();
  assert.match(await details.innerText(), /08:32/);
  assert.match(await details.innerText(), /Bayside/);
  await page.locator("#transfer").selectOption("5");
  assert.equal(await page.locator("#choices button").count(), 1);
  await page.locator("#transfer").selectOption("3");
  await page.locator('[data-line="B"]').click();
  assert.match(await details.innerText(), /08:32/);
  assert.equal(await page.locator("#status").innerText(), "1 suspended");
  await page.locator('[data-line="D"]').click();
  await page.locator('[data-line="A"]').click();
  assert.match(await details.innerText(), /No connection/);
  await page.locator("#reset").click();
  await page.locator("#swap").click();
  assert.equal(await page.locator("#from").inputValue(), "airport");
  assert.equal(await page.locator("#to").inputValue(), "west");
  await page.locator("#leave").fill("23:59");
  assert.match(await details.innerText(), /No connection/);
  await page.locator("#from").selectOption("west");
  assert.match(await details.innerText(), /already there/);
  await page.locator("#reset").click();
  assert.match(await details.innerText(), /08:24/);
  await page.locator("#guide").click();
  assert.equal(await page.locator("#help").isVisible(), true);
  await page.keyboard.press("Escape");
  if (width < 600) {
    await page.locator("#zoom").click();
    assert.ok(await page.locator(".viewport").evaluate(el => el.scrollWidth > el.clientWidth));
    assert.equal(await fitsScreen(), true);
    await page.locator("#zoom").click();
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log(`Offline browser checks passed at ${width} x ${height}`);
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await check(browser, 1366, 960);
    await check(browser, 390, 844);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
