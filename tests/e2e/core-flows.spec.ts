import { expect, test } from "@playwright/test";

test("dashboard and calendar navigation", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Calendar Your week/ }).click();
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  await page.getByRole("button", { name: "Month" }).click();
  await expect(page.getByText("Mon", { exact: true })).toBeVisible();
});

test("desktop dashboard keeps every tile above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /Calendar Your week/ })).toBeVisible();

  await expect(page.getByRole("link", { name: /Your next opportunity Recruiting/ })).toBeVisible();

  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(pageHeight).toBeLessThanOrEqual(900);
});

test("Morning Brief opens from the dashboard and stays responsive", async ({ page }) => {
  const forbiddenRequests: string[] = [];
  page.on("request", (request) => {
    if (/gmail|canvas/i.test(request.url())) forbiddenRequests.push(request.url());
  });
  await page.goto("/dashboard");
  await page.getByRole("link", { name: /Morning Brief:/ }).click();
  await expect(page).toHaveURL(/\/morning-brief$/);
  await expect(page.getByRole("heading", { name: "Morning Brief" })).toBeVisible();
  await expect(page.getByText("Up next", { exact: true })).toBeVisible();
  await expect(page.getByText("Priority work", { exact: true })).toBeVisible();
  await expect(page.getByText("Movement", { exact: true })).toBeVisible();
  await expect(page.getByText("Conditions", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "At a glance" }).locator("p")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Finance & real estate" })).toBeVisible();
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(horizontalOverflow).toBe(false);
  expect(forbiddenRequests).toEqual([]);
});

test("task creation and category filtering", async ({ page }) => {
  const taskTitle = `Send application follow-up ${Date.now()}`;
  await page.goto("/work");
  await page.getByRole("button", { name: "Add task" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill(taskTitle);
  await dialog.getByLabel("Category").selectOption("recruiting");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("tab", { name: /Recruiting/ }).click();
  await expect(page.getByRole("heading", { name: taskTitle, exact: true })).toBeVisible();
});

test("fitness planner presents and tracks the adaptive week", async ({ page }) => {
  await page.goto("/fitness");
  await expect(page.getByRole("heading", { name: "Fitness planner" })).toBeVisible();
  await expect(page.getByText("This week’s training")).toBeVisible();
  await expect(page.getByText("Upper Push", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Upper Accessory", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByRole("dialog", { name: "Why are you skipping?" })).toBeVisible();
  await page.getByRole("button", { name: "Too much academic work" }).click();
  await expect(page.getByRole("dialog", { name: "Why are you skipping?" })).toBeHidden();
});

test("weather page presents the Georgetown live forecast", async ({ page }) => {
  await page.goto("/weather");
  await expect(page.getByRole("heading", { name: "Georgetown, D.C." })).toBeVisible();
  const liveForecast = page.getByText(/Live · updated/);
  const outageState = page.getByRole("heading", { name: "Live weather is temporarily unavailable" });
  await expect(liveForecast.or(outageState)).toBeVisible();
  if (await liveForecast.isVisible()) {
    await expect(page.getByRole("heading", { name: "Throughout the day" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "The week ahead" })).toBeVisible();
  }
});

test("calendar opens a usable day view on phones and restores focus after Escape", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: "Day", exact: true })).toHaveAttribute("aria-pressed", "true");
  const dayTimeline = page.getByRole("region", { name: "Daily agenda timeline" });
  expect(await dayTimeline.evaluate(element => element.scrollWidth)).toBe(await dayTimeline.evaluate(element => element.clientWidth));
  const create = page.getByRole("button", { name: "New event" });
  await create.click();
  const dialog = page.getByRole("dialog", { name: "Create event" });
  await expect(dialog.getByRole("textbox", { name: "Title" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(create).toBeFocused();
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await expect(page.getByRole("button", { name: "Week", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("the saved theme applies to both tokens and utility classes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dashboard");
  const toggle = page.getByRole("button", { name: "Toggle color theme" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(toggle.locator(".lucide-moon")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await toggle.click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(toggle.locator(".lucide-sun")).toBeVisible();
});
