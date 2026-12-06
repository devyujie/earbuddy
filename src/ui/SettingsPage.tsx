import { Image, Scroll, appInfo, openUrl, token } from "nsh";
import { Button as Pressable } from "nsh/base";
import { s, t } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { traySvg, type TrayMode, type TrayState } from "../lib/trayIcons";
import { licencesShown } from "../state/app";
import type { Appearance, CloseAction, Language, LevelSource } from "../state/settings";
import { INTERVALS, THRESHOLDS, resetSettings, settings, update } from "../state/settings";
import { monitor, notifyPermission, requestNotifyPermission, trayColor } from "../state/monitor";
import { launchAtLogin, setLaunchAtLogin } from "./TrayLayer";
import { Button, DropDown, Icon, Lede, ROLE, Row, Section, Segmented, Strip, Switch, Text, View, type Segment } from "./kit";
import { UpdateButton, updateLine } from "./Update";

/**
 * The settings page: what the tray shows and follows, how often it reads,
 * what it warns at, which language and look the app has, how it starts, and
 * its update. Each change takes effect at once and is saved.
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

/** Which battery the tray shows. */
const sources = (): readonly Segment<LevelSource>[] => [
  { value: "lowest", label: s("lowest") },
  { value: "left", label: s("left") },
  { value: "right", label: s("right") },
  { value: "case", label: s("case") },
  { value: "average", label: s("average") },
];

/** How a pace reads: seconds under a minute, minutes from one. */
function pace(seconds: number): string {
  return seconds < 60 ? t(`${seconds} 秒`, `${seconds} s`) : t(`${seconds / 60} 分钟`, `${seconds / 60} min`);
}

/** What each battery is called in a sentence. */
function sourceNote(source: LevelSource): string {
  switch (source) {
    case "left":
      return t("左耳", "left");
    case "right":
      return t("右耳", "right");
    case "case":
      return t("充电盒", "the charging case");
    case "average":
      return t("平均", "average");
    default:
      return t("最低的", "lowest");
  }
}

/** The settings, each as it is now and as the person changes it. */
export function SettingsPage() {
  const config = settings;
  return (
    <Scroll class="min-h-0 flex-1" contentClass="flex-col px-8 py-6">
      <Text class={ROLE.title}>{s("settings")}</Text>
      <Lede>
        <Text class={ROLE.lede}>{s("settingsSub")}</Text>
      </Lede>

      <Section title={s("trayIconSection")}>
        <Row title={s("trayPreviewTitle")} hint={s("trayPreviewNote", { source: sourceNote(config().source) })} stacked first>
          <TrayPreview />
        </Row>
        <Row title={s("style")}>
          <Segmented<TrayMode> label={s("trayIcon")} options={styles()} value={() => config().trayMode} onChange={(trayMode) => void update({ trayMode })} />
        </Row>
        <Row title={s("whichBattery")}>
          <Segmented<LevelSource> label={s("whichBattery")} options={sources()} value={() => config().source} onChange={(source) => void update({ source })} />
        </Row>
        <Row title={s("followDevice")} hint={s("followDeviceHint")}>
          <DropDown label={s("followDevice")} items={devices()} value={() => config().pinnedDevice ?? ""} onChange={(id) => void update({ pinnedDevice: id === "" ? null : id })} />
        </Row>
      </Section>

      <Section title={s("readSection")}>
        <Row title={s("readEvery")} hint={s("refreshIntervalHint")}>
          <Segmented<number> label={s("readEvery")} options={paces()} value={() => config().intervalSeconds} onChange={(intervalSeconds) => void update({ intervalSeconds })} />
        </Row>
        <Row title={s("audioOnlyShort")} hint={s("audioOnlyHint")}>
          <Switch on={() => config().audioOnly} onChange={(audioOnly) => void update({ audioOnly })} label={s("audioOnly")} />
        </Row>
      </Section>

      <Section title={s("lowWarning")}>
        <Row title={s("warningLine")} hint={s("warningLineHint")}>
          <Segmented<number> label={s("warningLine")} options={lines()} value={() => config().lowThreshold} onChange={(lowThreshold) => void update({ lowThreshold })} />
        </Row>
        <Row title={s("windowsNotify")} hint={notifyHint()}>
          <If when={config().lowNotify && notifyPermission() === "granted"}>
            <Text class={ROLE.meta}>{s("notifyAllowed")}</Text>
          </If>
          <Switch on={() => config().lowNotify} onChange={(on) => void setNotify(on)} label={s("windowsNotify")} />
        </Row>
      </Section>

      <Section title={s("lookSection")}>
        <Row title={s("language")} hint={s("languageHint")}>
          <Segmented<string> label={s("language")} options={languages()} value={() => config().language} onChange={(language) => void update({ language: language as Language })} />
        </Row>
        <Row title={s("appearance")} hint={s("appearanceHint")}>
          <Segmented<string> label={s("appearance")} options={appearances()} value={() => config().appearance} onChange={(appearance) => void update({ appearance: appearance as Appearance })} />
        </Row>
        <Row title={s("motion")} hint={s("motionHint")}>
          <Switch on={() => config().animate} onChange={(animate) => void update({ animate })} label={s("motion")} />
        </Row>
      </Section>

      <Section title={s("windowSection")}>
        <Row title={s("closeButton")} hint={s("closeButtonHint")}>
          <Segmented<CloseAction> label={s("closeButton")} options={closeActions()} value={() => config().closeAction} onChange={(closeAction) => void update({ closeAction })} />
        </Row>
      </Section>

      <Section title={s("startup")}>
        <Row title={s("openAtLogin")} hint={launchAtLogin() === null ? s("openUnavailableHint") : s("openAtLoginHint")}>
          <Switch on={() => launchAtLogin() === true} disabled={() => launchAtLogin() === null} onChange={(on) => void setLaunchAtLogin(on)} label={s("openAtLogin")} />
        </Row>
        <Row title={s("showAtStart")} hint={s("showAtStartHint")}>
          <Switch on={() => config().showOnStart} onChange={(showOnStart) => void update({ showOnStart })} label={s("showAtStart")} />
        </Row>
        <Row title={s("resetTitle")}>
          <Button label={s("reset")} small testID="reset" onPress={() => void resetSettings()} />
        </Row>
      </Section>

      <If when={UPDATES}>
        <Section title={s("updateSection")}>
          <Row title={s("checkUpdates")} hint={s("checkUpdatesHint")}>
            <Switch on={() => config().checkUpdates} onChange={(checkUpdates) => void update({ checkUpdates })} label={s("checkUpdates")} />
          </Row>
          <Row title={s("updateVersion", { version: appInfo().version ?? "" })} hint={updateLine()}>
            <UpdateButton />
          </Row>
        </Section>
      </If>

      <Foot />
    </Scroll>
  );
}

/** The options of the segmented controls that take a number or a word. */
const paces = (): readonly Segment<number>[] => INTERVALS.map((seconds) => ({ value: seconds, label: pace(seconds) }));
const lines = (): readonly Segment<number>[] => THRESHOLDS.map((percent) => ({ value: percent, label: percent === 0 ? s("off") : `${percent}%` }));
const languages = (): readonly Segment<string>[] => [
  { value: "system", label: s("followSystem") },
  { value: "zh", label: s("chinese") },
  { value: "en", label: s("english") },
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
  if (permission === "unavailable") return t("这个环境里不能发送通知。", "Notifications cannot be sent here.");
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
  const icon = (sample: Sample, light: boolean): string =>
    traySvg({ mode: config().trayMode, level: sample.level, state: sample.state, color: trayColor({ state: sample.state, level: sample.level, device: null, tooltip: "" }, config(), light) });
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
