// `nsh test` runs this file in a headless runner it builds with the crate:
// the app opens on its home page, its settings page names the tray's looks
// and the appearance, and what is chosen is kept.
import { expect, open, test } from "nsh/test";

// As the app is: a desktop's, as wide as its window, on Windows.
const DESKTOP = { width: 1040, height: 720, platform: "windows" } as const;

test("opens, and its settings name what the tray can show", async () => {
  const app = await open("./App.tsx", DESKTOP);
  const chinese = app.texts().includes("首页");
  const word = (zh: string, en: string) => (chinese ? zh : en);
  const saved = () => JSON.parse(app.storage()["earbuddy.settings.v1"] ?? "{}");
  // A press returns before the setting is written, so what was kept is waited for.
  const until = async (kept: () => boolean) => {
    for (let tries = 0; tries < 100 && !kept(); tries++) await new Promise((resolve) => setTimeout(resolve, 20));
    expect(kept()).toBe(true);
  };
  expect(app.texts()).toContain(word("首页", "Home"));

  await app.press(word("设置", "Settings"));
  expect(app.texts()).toContain(word("信号塔", "Signal"));
  expect(app.texts()).toContain(word("百分比", "Percent"));

  // What is chosen is kept, for the tray to read it the next time the app starts…
  await app.press(word("电量条", "Bar"));
  await until(() => saved().trayMode === "bar");

  // …as is the appearance, and the page's last line says where the project lives.
  await app.scroll(word("信号塔", "Signal"), 800);
  await app.press(word("深色", "Dark"));
  await until(() => saved().appearance === "dark");
  expect(app.texts()).toContain(word("GitHub 仓库", "GitHub repository"));

  // …as is the language: the page and the sidebar with it read in what was chosen, and back again.
  await app.press(chinese ? "English" : "简体中文");
  await until(() => saved().language === (chinese ? "en" : "zh"));
  expect(app.texts()).toContain(chinese ? "Settings" : "设置");
  expect(app.texts()).toContain(chinese ? "Devices" : "设备");
  await app.press(chinese ? "简体中文" : "English");
  await until(() => saved().language === (chinese ? "zh" : "en"));
  expect(app.texts()).toContain(word("设置", "Settings"));

  // …as are the defaults, put back from the end of the page.
  await app.press("id:reset");
  await until(() => saved().trayMode === "percent");
  expect(saved().appearance).toBe("system");
  expect(saved().language).toBe("system");
});
