import { Image, appInfo, colorScheme, openUrl, Text, token, View, type Accessor } from "nsh";
import { Button as Pressable } from "nsh/base";
import { s, t } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { traySvg, type TrayMode, type TrayState } from "../lib/trayIcons";
import { licencesShown, page } from "../state/app";
import type { Appearance, CloseAction, HeatmapTheme, Hours, Language, LevelSource } from "../state/settings";
import { INTERVALS, THRESHOLDS, settings, update } from "../state/settings";
import { monitor, notifyPermission, requestNotifyPermission, sourcesOf, trayColor } from "../state/monitor";
import { launchAtLogin, setLaunchAtLogin } from "./TrayLayer";
import { DiagnoseButton, ResetButton } from "./actions";
import { THEMES, palette } from "./heatmap";
import { DropDown, Group, Icon, Page, ROLE, Row, Segmented, Strip, Switch, type Segment } from "./kit";
import { SearchField, SettingsSearch } from "./SettingsSearch";
import { UpdateButton, updateLine } from "./Update";

/**
 * The settings page: what the tray shows and follows, how often it reads,
 * what it warns at, which language and look the app has, how the usage
 * heatmap looks, how see-through the window's panes are, how it starts, its
 * update, and at the end the device's address with the report to copy. Each
 * change takes effect at once and is saved.
 *
 * The title stays at the top of the page; the rest scrolls under it.
 *
 * The choices are made as they are shown, not once at the top of the file:
 * they are words, and the language can change while the page is open.
 */

/** How the tray's three styles are named. */
const styles = (): readonly Segment<TrayMode>[] => [
  { value: "percent", label: s("percent"), tray: "percent" },
  { value: "bar", label: s("bar"), tray: "bar" },
  { value: "signal", label: s("signal"), tray: "signal" },
];

/** How the two ways of reading a charge are named. */
const SOURCE_NAME = (): Record<LevelSource, string> => ({ each: s("eachEar"), average: s("average") });

/** How a pace reads: seconds under a minute, minutes from one. */
function pace(seconds: number): string {
  return seconds < 60 ? t(`${seconds} 秒`, `${seconds} s`, `${seconds} 秒`, `${seconds}초`) : t(`${seconds / 60} 分钟`, `${seconds / 60} min`, `${seconds / 60} 分`, `${seconds / 60}분`);
}

/** The settings, each as it is now and as the person changes it. */
export function SettingsPage() {
  const config = settings;
  // The ways of reading a charge that make a difference for the device the tray shows.
  const sources = (): readonly Segment<LevelSource>[] => sourcesOf(monitor.tray().device).map((value) => ({ value, label: SOURCE_NAME()[value] }));
  const source = (): LevelSource => (sources().some((way) => way.value === config().source) ? config().source : "average");
  return (
    <Page title={() => s("settings")} shown={() => page() === "settings"} keep top={<SearchField />}>
      {/* Each part is a card: its title over it, its rows on it, a line from one row to the next that keeps the rows' own room from the card's edges. No line over a card's first row. */}
      <Group title={s("trayIconSection")} first>
        <Row title={s("style")} setting="style" hint={s("trayPreviewTitle")} first>
          <Segmented<TrayMode> label={s("trayIcon")} options={styles()} value={() => config().trayMode} onChange={(trayMode) => void update({ trayMode })} />
        </Row>
        {/* Each charge as it looks on both taskbars, right under the style that draws it: no title of its own, and no line above. */}
        <Row title="" stacked first>
          <TrayPreview />
        </Row>
        <Row title={s("followDevice")} setting="device">
          <DropDown label={s("followDevice")} items={devices()} value={() => config().pinnedDevice ?? ""} onChange={(id) => void update({ pinnedDevice: id === "" ? null : id })} />
        </Row>
        <Row title={s("whichBattery")} setting="charge">
          <Segmented<LevelSource> label={s("whichBattery")} options={sources()} value={source} onChange={(next) => void update({ source: next })} />
        </Row>
      </Group>

      <Group title={s("readSection")}>
        <Row title={s("readEvery")} setting="every" hint={s("refreshIntervalHint")} first>
          <Segmented<number> label={s("readEvery")} options={paces()} value={() => config().intervalSeconds} onChange={(intervalSeconds) => void update({ intervalSeconds })} />
        </Row>
      </Group>

      <Group title={s("lowWarning")}>
        <Row title={s("warningLine")} setting="line" hint={s("warningLineHint")} first>
          <Segmented<number> label={s("warningLine")} options={lines()} value={() => config().lowThreshold} onChange={(lowThreshold) => void update({ lowThreshold })} />
        </Row>
        <Row title={s("windowsNotify")} setting="notify" hint={notifyHint()}>
          <If when={config().lowNotify && notifyPermission() === "granted"}>
            <Text class={ROLE.meta}>{s("notifyAllowed")}</Text>
          </If>
          <Switch on={() => config().lowNotify} onChange={(on) => void setNotify(on)} label={s("windowsNotify")} />
        </Row>
      </Group>

      <Group title={s("lookSection")}>
        <Row title={s("language")} setting="language" first>
          <Segmented<string> label={s("language")} options={languages()} value={() => config().language} onChange={(language) => void update({ language: language as Language })} />
        </Row>
        <Row title={s("timeFormat")} setting="timeFormat">
          <Segmented<string> label={s("timeFormat")} options={countings()} value={() => config().hours} onChange={(hours) => void update({ hours: hours as Hours })} />
        </Row>
        <Row title={s("appearance")} setting="appearance">
          <Segmented<string> label={s("appearance")} options={appearances()} value={() => config().appearance} onChange={(appearance) => void update({ appearance: appearance as Appearance })} />
        </Row>
      </Group>

      <Group title={s("heatmapSection")}>
        <Row title={s("heatmapColor")} setting="heatColor" first>
          <ThemeChoice />
        </Row>
        <Row title={s("heatmapWeeks")} setting="heatWeeks">
            <Switch on={() => config().heatmapWeeks} onChange={(on) => void update({ heatmapWeeks: on })} label={s("heatmapWeeks")} />
        </Row>
        <Row title={s("heatmapMonths")} setting="heatMonths">
          <Switch on={() => config().heatmapMonths} onChange={(on) => void update({ heatmapMonths: on })} label={s("heatmapMonths")} />
        </Row>
        <Row title={s("heatmapScale")} setting="heatScale">
          <Switch on={() => config().heatmapScale} onChange={(on) => void update({ heatmapScale: on })} label={s("heatmapScale")} />
        </Row>
      </Group>

      <Group title={s("windowSection")}>
        <Row title={s("closeButton")} setting="close" hint={s("closeButtonHint")} first>
          <Segmented<CloseAction> label={s("closeButton")} options={closeActions()} value={() => config().closeAction} onChange={(closeAction) => void update({ closeAction })} />
        </Row>
      </Group>

      <Group title={s("startup")}>
        <Row title={s("openAtLogin")} setting="login" hint={launchAtLogin() === null ? s("openUnavailableHint") : undefined} first>
          <Switch on={() => launchAtLogin() === true} disabled={() => launchAtLogin() === null} onChange={(on) => void setLaunchAtLogin(on)} label={s("openAtLogin")} />
        </Row>
        <Row title={s("showAtStart")} setting="start">
          <Switch on={() => config().showOnStart} onChange={(showOnStart) => void update({ showOnStart })} label={s("showAtStart")} />
        </Row>
        <Row title={s("resetTitle")} setting="reset">
          <ResetButton />
        </Row>
      </Group>

      <If when={UPDATES}>
        <Group title={s("updateSection")}>
          <Row title={s("checkUpdates")} setting="updateCheck" first>
            <Switch on={() => config().checkUpdates} onChange={(checkUpdates) => void update({ checkUpdates })} label={s("checkUpdates")} />
          </Row>
          <Row title={s("updateVersion", { version: appInfo().version ?? "" })} setting="updateNow" hint={updateLine()}>
            <UpdateButton />
          </Row>
        </Group>
      </If>

      <Group title={s("diagnosticsSection")}>
        <Row title={s("address")} setting="diagnose" first>
          <Text class={ROLE.mono}>{monitor.tray().device?.address ?? "—"}</Text>
          <DiagnoseButton />
        </Row>
      </Group>

      <SettingsSearch />
      <Foot />
    </Page>
  );
}

/** The options of the segmented controls that take a number or a word. */
const paces = (): readonly Segment<number>[] => INTERVALS.map((seconds) => ({ value: seconds, label: pace(seconds) }));
const lines = (): readonly Segment<number>[] => THRESHOLDS.map((percent) => ({ value: percent, label: percent === 0 ? s("off") : `${percent}%` }));
const languages = (): readonly Segment<string>[] => [
  { value: "system", label: s("followSystem") },
  { value: "zh", label: s("chinese") },
  { value: "en", label: s("english") },
  { value: "ja", label: s("japanese") },
  { value: "ko", label: s("korean") },
];
/** How the hours may be counted in a time. */
const countings = (): readonly Segment<string>[] => [
  { value: "system", label: s("hoursSystem") },
  { value: "12", label: s("hours12") },
  { value: "24", label: s("hours24") },
];
const appearances = (): readonly Segment<string>[] => [
  { value: "system", label: s("followSystem") },
  { value: "light", label: s("light") },
  { value: "dark", label: s("dark") },
];
/** What the window's close button does. */
const closeActions = (): readonly Segment<CloseAction>[] => [
  { value: "hide", label: s("closeHide") },
  { value: "quit", label: s("quit") },
];

/** The themes' names. */
const THEME_NAME = (): Record<HeatmapTheme, string> => ({ default: s("themeDefault"), blue: s("themeBlue"), orange: s("themeOrange"), purple: s("themePurple"), red: s("themeRed") });

/** The places of a palette's colors: a day without use at the first, then more and more. */
const SHADES = [0, 1, 2, 3, 4] as const;

/** The heatmap's colors, chosen from what each looks like: the five shades of every theme side by side, the chosen one outlined. Each name and each color is read where it shows, so they follow the language, the theme and the appearance. */
function ThemeChoice() {
  const chosen = () => settings().heatmapTheme;
  return (
    <View class="flex-row gap-2" testID="heatmap-themes">
      {THEMES.map((theme) => (
        <Pressable
          onPress={() => void update({ heatmapTheme: theme })}
          selected={chosen() === theme}
          role="radio"
          accessibilityLabel={THEME_NAME()[theme]}
          testID={`heatmap-theme-${theme}`}
          class="flex-row items-center gap-[3px] rounded-md p-1.5 active:opacity-70"
          style={{ cursor: "pointer", boxShadow: `inset 0 0 0 ${chosen() === theme ? 2 : 1}px ${token(chosen() === theme ? "foreground" : "border")}` }}
        >
          {/* A palette's five places: each square reads its own color where it is drawn, and the squares are made once. */}
          {SHADES.map((at) => (
            <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: palette(theme, colorScheme() === "dark")[at] }} />
          ))}
        </Pressable>
      ))}
    </View>
  );
}

/** The device the tray follows: automatic, or one of the devices, as the drop-down lists them. */
function devices() {
  const list = monitor.devices().map((device) => ({ value: device.id, title: device.name }));
  // A device chosen and since unpaired stays listed, by its address, until another is chosen.
  const pinned = settings().pinnedDevice;
  if (pinned !== null && !list.some((item) => item.value === pinned)) list.unshift({ value: pinned, title: pinned });
  return [{ value: "", title: s("automaticDevice") }, ...list];
}

async function setNotify(on: boolean): Promise<void> {
  // Asked while the person's press is what caused it, which Windows wants.
  if (on) await requestNotifyPermission();
  await update({ lowNotify: on });
}

function notifyHint(): string {
  const permission = notifyPermission();
  if (permission === "denied") return s("noPermission");
  if (permission === "unavailable") return t("这个环境里不能发送通知。", "Notifications cannot be sent here.", "この環境では通知を送れません。", "이 환경에서는 알림을 보낼 수 없습니다.");
  return s("notifyOnceHint");
}

/** One charge as the tray shows it, on a dark and on a light taskbar. */
interface Sample {
  label: string;
  level: number | null;
  state: TrayState;
}

/**
 * The tray's icon for each charge it can show, on both taskbars: what the
 * style and the battery choice make of it. The samples are rows kept by
 * their place (the warning line adds one where it is a charge of its own),
 * and each icon and each word is read where it is drawn: the list is made
 * again as the settings change, and nothing of it is made again for that.
 */
function TrayPreview() {
  const config = settings;
  const samples = (): Sample[] => {
    const line = config().lowThreshold;
    const cols: Sample[] = [
      { label: "80%", level: 80, state: "level" },
      { label: "30%", level: 30, state: "level" },
    ];
    // The line itself, when it is a charge of its own on the scale.
    if (line > 0 && line !== 30 && line !== 80) cols.push({ label: s("previewTurnsRed", { n: line }), level: line, state: "level" });
    return [...cols, { label: s("previewNoReading"), level: null, state: "unknown" }, { label: s("disconnected"), level: null, state: "away" }];
  };
  const icon = (sample: Accessor<Sample>, light: boolean): string =>
    traySvg({ mode: config().trayMode, level: sample().level, state: sample().state, color: trayColor({ state: sample().state, level: sample().level, device: null, tooltip: "" }, config(), light) });
  const column = "w-[104px] shrink-0";
  return (
    <View class="flex-col gap-2">
      <View class="flex-row items-center gap-4">
        <View class={column} />
        <Each of={samples()} key="index">
          {(sample) => <Text class="min-w-0 flex-1 truncate text-[13px] leading-[18px] text-muted-foreground">{sample().label}</Text>}
        </Each>
      </View>
      {([false, true] as const).map((light) => (
        <View class="flex-row items-center gap-4">
          <Text class={`${column} ${ROLE.meta}`}>{light ? s("lightTaskbar") : s("darkTaskbar")}</Text>
          <Each of={samples()} key="index">
            {(sample) => (
              <View class="min-w-0 flex-1">
                <Strip light={light}>
                  <Image src={icon(sample, light)} style={{ width: 16, height: 16 }} />
                </Strip>
              </View>
            )}
          </Each>
        </View>
      ))}
    </View>
  );
}

/** The page's last line: the version, where the project lives, and the link that shows the app's licenses over the page. */
function Foot() {
  const repo = () => openUrl(REPO).catch((error: unknown) => console.warn("link:", error));
  return (
    <View class="mt-10 flex-row items-center justify-center pb-2">
      <Text class={ROLE.meta}>{`EarBuddy ${appInfo().version}`}</Text>
      <Dot />
      <FootLink onPress={repo} label={s("repo")} outward />
      <Dot />
      <FootLink onPress={() => licencesShown.set(true)} label={s("licences")} />
    </View>
  );
}

/** A few words at the foot of the page that do a thing on a press, underlined as a link is; `outward` adds the mark of a page outside the app. */
function FootLink(props: { onPress: () => void; label: string; outward?: boolean }) {
  return (
    <Pressable onPress={props.onPress} role="link" accessibilityLabel={props.label} class="h-6 flex-row items-center gap-1 rounded-md px-1 active:opacity-70">
      <Text class={ROLE.meta} style={{ color: token("foreground"), textDecorationLine: "underline", textDecorationColor: token("ink-3") }}>
        {props.label}
      </Text>
      {props.outward ? <Icon name="out" color={token("muted-foreground")} size={12} /> : null}
    </Pressable>
  );
}

function Dot() {
  return <Text class={`mx-1.5 ${ROLE.meta}`}>·</Text>;
}
