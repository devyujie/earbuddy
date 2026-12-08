import { Image, appInfo, colorScheme, openUrl, signal, Text, token, View } from "nsh";
import { Button as Pressable, Collapsible } from "nsh/base";
import { s, t } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { traySvg, type TrayMode, type TrayState } from "../lib/trayIcons";
import { licencesShown, page } from "../state/app";
import type { Appearance, CloseAction, HeatmapTheme, Hours, Language, LevelSource, TrayInk } from "../state/settings";
import { FROST_FULL, FROST_LEAST, INTERVALS, THRESHOLDS, resetSettings, settings, update } from "../state/settings";
import { monitor, notifyPermission, requestNotifyPermission, sourcesOf, trayColor } from "../state/monitor";
import { launchAtLogin, setLaunchAtLogin } from "./TrayLayer";
import { proxyLine, routeLine } from "../state/diagnostics";
import { looked, updateState } from "../state/updater";
import { motion } from "../state/appearance";
import { Facts } from "./kit";
import { DiagnoseButton } from "./actions";
import { GLASS } from "./material";
import { THEMES, palette } from "./heatmap";
import { Button, DropDown, Icon, Page, Range, ROLE, Row, Section, Segmented, Strip, Switch, type Segment } from "./kit";
import { rowOf } from "./settingsIndex";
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

/** What color the tray's icon is drawn in, as the choices name it. */
const inks = (): readonly Segment<TrayInk>[] => [
  { value: "taskbar", label: s("inkTaskbar") },
  { value: "dark", label: s("inkDark") },
  { value: "light", label: s("inkLight") },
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
      <Section title={s("trayIconSection")}>
        <Row title={s("trayPreviewTitle")} setting="preview" stacked first>
          <TrayPreview />
        </Row>
        <Row title={s("style")} setting="style">
          <Segmented<TrayMode> label={s("trayIcon")} options={styles()} value={() => config().trayMode} onChange={(trayMode) => void update({ trayMode })} />
        </Row>
        <Row title={s("trayInk")} setting="trayInk" hint={s("trayInkHint")}>
          <Segmented<TrayInk> label={s("trayInk")} options={inks()} value={() => config().trayInk} onChange={(trayInk) => void update({ trayInk })} />
        </Row>
        <Row title={s("whichBattery")} setting="charge">
          <Segmented<LevelSource> label={s("whichBattery")} options={sources()} value={source} onChange={(next) => void update({ source: next })} />
        </Row>
        <Row title={s("followDevice")} setting="device" hint={s("followDeviceHint")}>
          <DropDown label={s("followDevice")} items={devices()} value={() => config().pinnedDevice ?? ""} onChange={(id) => void update({ pinnedDevice: id === "" ? null : id })} />
        </Row>
      </Section>

      <Section title={s("readSection")}>
        <Row title={s("readEvery")} setting="every" hint={s("refreshIntervalHint")}>
          <Segmented<number> label={s("readEvery")} options={paces()} value={() => config().intervalSeconds} onChange={(intervalSeconds) => void update({ intervalSeconds })} />
        </Row>
      </Section>

      <Section title={s("lowWarning")}>
        <Row title={s("warningLine")} setting="line" hint={s("warningLineHint")}>
          <Segmented<number> label={s("warningLine")} options={lines()} value={() => config().lowThreshold} onChange={(lowThreshold) => void update({ lowThreshold })} />
        </Row>
        <Row title={s("windowsNotify")} setting="notify" hint={notifyHint()}>
          <If when={config().lowNotify && notifyPermission() === "granted"}>
            <Text class={ROLE.meta}>{s("notifyAllowed")}</Text>
          </If>
          <Switch on={() => config().lowNotify} onChange={(on) => void setNotify(on)} label={s("windowsNotify")} />
        </Row>
      </Section>

      <Section title={s("lookSection")}>
        <Row title={s("language")} setting="language">
          <Segmented<string> label={s("language")} options={languages()} value={() => config().language} onChange={(language) => void update({ language: language as Language })} />
        </Row>
        <Row title={s("timeFormat")} setting="timeFormat" hint={s("timeFormatHint")}>
          <Segmented<string> label={s("timeFormat")} options={countings()} value={() => config().hours} onChange={(hours) => void update({ hours: hours as Hours })} />
        </Row>
        <Row title={s("appearance")} setting="appearance">
          <Segmented<string> label={s("appearance")} options={appearances()} value={() => config().appearance} onChange={(appearance) => void update({ appearance: appearance as Appearance })} />
        </Row>
      </Section>

      <Section title={s("heatmapSection")}>
        <Row title={s("heatmapColor")} setting="heatColor">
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
      </Section>

      <Section title={s("windowSection")}>
        <Row title={s("closeButton")} setting="close" hint={s("closeButtonHint")}>
          <Segmented<CloseAction> label={s("closeButton")} options={closeActions()} value={() => config().closeAction} onChange={(closeAction) => void update({ closeAction })} />
        </Row>
      </Section>

      <If when={GLASS}>
        <Section title={s("paneSection")}>
          <Row title={s("frost")} setting="frost" hint={s("frostHint")}>
            <View class="flex-row items-center gap-3">
            <Range label={s("frost")} value={config().frost} least={FROST_LEAST} most={FROST_FULL} onChange={(frost) => void update({ frost })} testID="frost" />
            <Text class="w-9 shrink-0 text-right text-[13px] leading-[18px] text-muted-foreground tabular-nums" testID="frost-value">{config().frost}%</Text>
          </View>
          </Row>
        </Section>
      </If>

      <Section title={s("startup")}>
        <Row title={s("openAtLogin")} setting="login" hint={launchAtLogin() === null ? s("openUnavailableHint") : s("openAtLoginHint")}>
          <Switch on={() => launchAtLogin() === true} disabled={() => launchAtLogin() === null} onChange={(on) => void setLaunchAtLogin(on)} label={s("openAtLogin")} />
        </Row>
        <Row title={s("showAtStart")} setting="start" hint={s("showAtStartHint")}>
          <Switch on={() => config().showOnStart} onChange={(showOnStart) => void update({ showOnStart })} label={s("showAtStart")} />
        </Row>
        <Row title={s("resetTitle")} setting="reset">
          <Button label={s("reset")} small testID="reset" onPress={() => void resetSettings()} />
        </Row>
      </Section>

      <If when={UPDATES}>
        <Section title={s("updateSection")}>
          <Row title={s("checkUpdates")} setting="updateCheck" hint={s("checkUpdatesHint")}>
            <Switch on={() => config().checkUpdates} onChange={(checkUpdates) => void update({ checkUpdates })} label={s("checkUpdates")} />
          </Row>
          <Row title={s("updateVersion", { version: appInfo().version ?? "" })} setting="updateNow" hint={updateLine()}>
            <UpdateButton />
          </Row>
          <Row title={s("network")} setting="updateRoute" hint={network(routeLine)}>
            <Text class={ROLE.meta}>{network(proxyLine)}</Text>
          </Row>
        </Section>
      </If>

      <Permissions />

      <Section title={s("diagnosticsSection")}>
        <Row title={s("address")} setting="diagnose">
          <Text class={ROLE.mono}>{monitor.tray().device?.address ?? "—"}</Text>
          <DiagnoseButton />
        </Row>
      </Section>

      <SettingsSearch />
      <Foot />
    </Page>
  );
}

/** The options of the segmented controls that take a number or a word. */
const paces = (): readonly Segment<number>[] => INTERVALS.map((seconds) => ({ value: seconds, label: pace(seconds) }));
/**
 * A line of the network, read again as a look for an update goes on and as
 * it is over: which way a request reached the web is the Rust side's word,
 * which no signal tells of.
 */
function network<T>(read: () => T): T {
  void updateState();
  void looked();
  return read();
}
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

/** The heatmap's colors, chosen from what each looks like: the five shades of every theme side by side, the chosen one outlined. */
function ThemeChoice() {
  const chosen = () => settings().heatmapTheme;
  const name = THEME_NAME();
  return (
    <View class="flex-row gap-2" testID="heatmap-themes">
      {THEMES.map((theme) => (
        <Pressable
          onPress={() => void update({ heatmapTheme: theme })}
          selected={chosen() === theme}
          role="radio"
          accessibilityLabel={name[theme]}
          testID={`heatmap-theme-${theme}`}
          class="flex-row items-center gap-[3px] rounded-md p-1.5 active:opacity-70"
          style={{ cursor: "pointer", boxShadow: `inset 0 0 0 ${chosen() === theme ? 2 : 1}px ${token(chosen() === theme ? "foreground" : "border")}` }}
        >
          {palette(theme, colorScheme() === "dark").map((shade) => (
            <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: shade }} />
          ))}
        </Pressable>
      ))}
    </View>
  );
}

/** Whether the permissions are listed open. */
const permissionsOpen = signal(false);

/**
 * What the app asks of the system, and how each stands: listed, and nothing
 * to switch here, for each is Windows' to give. It folds: the page is long
 * already, and this is read once in a while (`nsh/base`'s collapsible).
 */
function Permissions() {
  const notify = (): string => {
    const permission = notifyPermission();
    if (permission === "granted") return s("notifyAllowed");
    if (permission === "denied") return s("notifyDenied");
    if (permission === "unavailable") return s("stateUnavailable");
    return s("stateNotAsked");
  };
  const startup = (): string => {
    const known = launchAtLogin();
    return known === null ? s("openUnavailableHint") : known ? s("stateOn") : s("stateOff");
  };
  return (
    <Collapsible
      open={permissionsOpen()}
      reveal={motion()}
      style={{ marginTop: 32 }}
      accessibilityLabel={s("permissionsSection")}
      content={
        <View class="mt-3 flex-col gap-3" testID="permissions">
          <Text class={ROLE.meta}>{s("permissionsIntro")}</Text>
          {/* A wider lane than the dialogs': these labels say what is asked of the system, and would fold in two or three lines otherwise. */}
          <Facts
            lane={240}
            rows={[
              [s("permBluetooth"), () => s("permNoAsk")],
              [s("permNotify"), notify],
              [s("permNetwork"), () => (settings().checkUpdates ? s("stateOn") : s("stateOff"))],
              [s("permStartup"), startup],
            ]}
          />
        </View>
      }
    >
      <Pressable onPress={() => permissionsOpen.update((open) => !open)} role="button" expanded={permissionsOpen()} accessibilityLabel={s("permissionsSection")} class="active:opacity-70" style={{ cursor: "pointer" }}>
        <View ref={rowOf("permissions")} class="flex-row items-center gap-2">
          <Text class={ROLE.heading}>{s("permissionsSection")}</Text>
          {/* Turned down closed and up open, as it turns where things move. */}
          <View style={{ rotate: permissionsOpen() ? "180deg" : "0deg", transitionProperty: "rotate", transitionDuration: motion() ? 180 : 0 }}>
            <Icon name="chevron" color={token("muted-foreground")} />
          </View>
        </View>
      </Pressable>
    </Collapsible>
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

/** The tray's icon for each charge it can show, on both taskbars: what the style and the battery choice make of it. */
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
  // Each taskbar as the tray draws on it: in the color the setting has, where it has one, on both alike; else as each calls for.
  const dark = (light: boolean): boolean => (config().trayInk === "taskbar" ? light : monitor.taskbarLight());
  const icon = (sample: Sample, light: boolean): string =>
    traySvg({ mode: config().trayMode, level: sample.level, state: sample.state, color: trayColor({ state: sample.state, level: sample.level, device: null, tooltip: "" }, config(), dark(light)) });
  const column = "w-[104px] shrink-0";
  return (
    <View class="flex-col gap-2">
      <View class="flex-row items-center gap-4">
        <View class={column} />
        {samples().map((sample) => (
          <Text class={`min-w-0 flex-1 truncate text-[13px] leading-[18px] text-muted-foreground`}>{sample.label}</Text>
        ))}
      </View>
      <View class="flex-row items-center gap-4">
        <Text class={`${column} ${ROLE.meta}`}>{s("darkTaskbar")}</Text>
        {samples().map((sample) => (
          <View class="min-w-0 flex-1">
            <Strip light={false}>
              <Image src={icon(sample, false)} style={{ width: 16, height: 16 }} />
            </Strip>
          </View>
        ))}
      </View>
      <View class="flex-row items-center gap-4">
        <Text class={`${column} ${ROLE.meta}`}>{s("lightTaskbar")}</Text>
        {samples().map((sample) => (
          <View class="min-w-0 flex-1">
            <Strip light={true}>
              <Image src={icon(sample, true)} style={{ width: 16, height: 16 }} />
            </Strip>
          </View>
        ))}
      </View>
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
