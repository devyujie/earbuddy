// `nsh test` runs this file in a headless runner: the interface reads in the
// language that was chosen, and in Windows' own until one is.
import { locale } from "nsh";
import { expect, test } from "nsh/test";
import { MONTHS, s, strings, t, tongue, WEEKDAYS } from "./i18n";
import { DEFAULT_SETTINGS, update, withSaved } from "../state/settings";

test("the words follow the language chosen", async () => {
  await update({ language: "zh" });
  expect(tongue()).toBe("zh");
  expect(s("home")).toBe("首页");
  expect(t("左耳", "Left", "左", "왼쪽")).toBe("左耳");
  // A language is named in itself, so someone who reads no other finds it.
  expect(s("chinese")).toBe("简体中文");
  expect(WEEKDAYS[tongue()][0]).toBe("一");

  await update({ language: "en" });
  expect(tongue()).toBe("en");
  expect(s("home")).toBe("Home");
  expect(t("左耳", "Left", "左", "왼쪽")).toBe("Left");
  expect(s("english")).toBe("English");
  expect(WEEKDAYS[tongue()][0]).toBe("Mon");

  await update({ language: "ja" });
  expect(s("home")).toBe("ホーム");
  expect(s("japanese")).toBe("日本語");
  expect(WEEKDAYS[tongue()][0]).toBe("月");

  await update({ language: "ko" });
  expect(s("home")).toBe("홈");
  expect(s("korean")).toBe("한국어");
  expect(WEEKDAYS[tongue()][0]).toBe("월");

  await update({ language: "system" });
  // Windows' own language where the app has it, English for one it has not.
  const words = /^zh\b/i.test(locale()) ? "首页" : /^ja\b/i.test(locale()) ? "ホーム" : /^ko\b/i.test(locale()) ? "홈" : "Home";
  expect(s("home")).toBe(words);
});

test("what was saved is read, and what does not read is left as it was", () => {
  expect(withSaved({ language: "en" }).language).toBe("en");
  expect(withSaved({ language: "ja" }).language).toBe("ja");
  expect(withSaved({ language: "ko" }).language).toBe("ko");
  expect(withSaved({ language: "zh" }).language).toBe("zh");
  expect(withSaved({ language: "fr" }).language).toBe(DEFAULT_SETTINGS.language);
  expect(withSaved(null).language).toBe("system");
  // The count of the hours: the system's until one is chosen, and one that does not read is the system's.
  expect(withSaved({ hours: "12" }).hours).toBe("12");
  expect(withSaved({ hours: "24" }).hours).toBe("24");
  expect(withSaved({ hours: "36" }).hours).toBe(DEFAULT_SETTINGS.hours);
});

test("every string has a line in each language, and a placeholder in one is in the others", () => {
  const places = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  const wrong: string[] = [];
  for (const [key, entry] of Object.entries(strings)) {
    for (const language of ["zh", "en", "ja", "ko"] as const) {
      if (entry[language].length === 0) wrong.push(`${key}: no ${language}`);
      if (places(entry.zh).join() !== places(entry[language]).join()) wrong.push(`${key}: placeholders differ in ${language}`);
    }
  }
  expect(wrong).toEqual([]);
  expect(MONTHS).toHaveLength(12);
  for (const language of ["zh", "en", "ja", "ko"] as const) expect(WEEKDAYS[language]).toHaveLength(7);
});
