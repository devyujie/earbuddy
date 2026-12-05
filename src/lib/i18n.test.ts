// `nsh test` runs this file in a headless runner: the interface reads in the
// language that was chosen, and in Windows' own until one is.
import { locale } from "nsh";
import { expect, test } from "nsh/test";
import { s, strings, t, zh } from "./i18n";
import { DEFAULT_SETTINGS, update, withSaved } from "../state/settings";

test("the words follow the language chosen", async () => {
  await update({ language: "zh" });
  expect(zh()).toBe(true);
  expect(s("home")).toBe("首页");
  expect(t("左耳", "Left")).toBe("左耳");
  // A language is named in itself, so someone who reads no Chinese finds it.
  expect(s("chinese")).toBe("简体中文");

  await update({ language: "en" });
  expect(zh()).toBe(false);
  expect(s("home")).toBe("Home");
  expect(t("左耳", "Left")).toBe("Left");
  expect(s("english")).toBe("English");

  await update({ language: "system" });
  expect(s("home")).toBe(/^zh\b/i.test(locale()) ? "首页" : "Home");
});

test("what was saved is read, and what does not read is left as it was", () => {
  expect(withSaved({ language: "en" }).language).toBe("en");
  expect(withSaved({ language: "zh" }).language).toBe("zh");
  expect(withSaved({ language: "fr" }).language).toBe(DEFAULT_SETTINGS.language);
  expect(withSaved(null).language).toBe("system");
});

test("every string has a Chinese and an English line, and a placeholder in one is in the other", () => {
  const places = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  const wrong: string[] = [];
  for (const [key, entry] of Object.entries(strings)) {
    if (entry.zh.length === 0) wrong.push(`${key}: no Chinese`);
    if (entry.en.length === 0) wrong.push(`${key}: no English`);
    if (places(entry.zh).join() !== places(entry.en).join()) wrong.push(`${key}: placeholders differ`);
  }
  expect(wrong).toEqual([]);
});
