import { createMotion, Text, View } from "nsh";
import { s } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { GLASS } from "./material";
import { lensStyle } from "./glass";
import { busy, checkForUpdates, getUpdate, restartToUpdate, updateState, type UpdateState } from "../state/updater";
import { Bar, Button } from "./kit";

/**
 * What the interface says of the update, in a sentence and with what can be
 * done about it: the block above what the tray follows in the sidebar, and
 * the about page. Both read the same state, so they agree.
 */

/** What there is to say of the update; nothing when there is nothing. `short` is for the sidebar's narrow block. */
export function updateLine(state: UpdateState = updateState(), short = false): string {
  const version = state.version ?? "";
  switch (state.phase) {
    case "checking":
      return s("updateChecking");
    case "downloading":
      return s("updateDownloading", { version });
    case "ready":
      return short ? s("updateReadyShort", { version }) : s("updateReady", { version });
    case "current":
      return s("updateCurrent");
    case "manual":
      return short ? s("updateManualShort", { version }) : s("updateManual", { version });
    case "failed":
      if (state.failed === "unreached") return s("updateUnreached");
      if (state.failed === "check") return s("updateCheckFailed");
      if (state.failed === "install") return s("updateInstallFailed");
      return s("updateDownloadFailed");
    default:
      return "";
  }
}

/** How far the download is: its percent, where its whole is said; nothing while it is not (the sidebar's bar sweeps on its own meanwhile), and nothing elsewhere. */
export function updateMeasure(state: UpdateState = updateState()): string {
  if (state.phase !== "downloading" || !state.total) return "";
  return `${Math.min(100, Math.floor((state.received / state.total) * 100))}%`;
}

/** What the person can do about the update now. */
interface Action {
  label: string;
  onPress: () => void;
  /** The page's one main action. */
  filled?: boolean;
  icon?: "out";
}

function action(state: UpdateState): Action {
  switch (state.phase) {
    case "ready":
      return { label: s("updateRestart"), onPress: () => void restartToUpdate(), filled: true };
    case "manual":
      return { label: s("updateGet"), onPress: () => void getUpdate(), icon: "out" };
    case "failed":
      // What could not be put in place is not tried again from here; the rest is.
      return state.failed === "install"
        ? { label: s("updateGet"), onPress: () => void getUpdate(), icon: "out" }
        : { label: s("retry"), onPress: () => void checkForUpdates(true) };
    default:
      return { label: s("checkNow"), onPress: () => void checkForUpdates(true) };
  }
}

/** The about page's button on the update: what can be done now, busy while a look or a download is going on. `main` makes it the page's one main action, filled whatever can be done; `tall`, a larger one. */
export function UpdateButton(props: { main?: boolean; tall?: boolean } = {}) {
  const state = updateState;
  const label = () => {
    if (!busy()) return action(state()).label;
    return state().phase === "checking" ? s("updateChecking") : s("updateDownloadingShort");
  };
  const now = () => action(state());
  return <Button label={label()} onPress={now().onPress} filled={props.main || now().filled} icon={now().icon} busy={busy()} tall={props.tall} testID="update-action" />;
}

/**
 * In the sidebar, above what the tray follows: an update on its way, one
 * waiting for a restart, one to be fetched by hand, or one that did not
 * come. Nothing while there is nothing to say.
 */
/** Whether there is something to say: the block is made then, and goes when there is not. */
export function UpdateCard() {
  const phase = () => updateState().phase;
  return <If when={UPDATES && (phase() === "downloading" || phase() === "ready" || phase() === "manual" || phase() === "failed")}>{() => <Block />}</If>;
}

/** The block itself, while there is something to say: it drops in as it is made. */
function Block() {
  const line = () => updateLine(updateState(), true);
  const measure = () => updateMeasure();
  const phase = () => updateState().phase;
  // The bar is the download's from its start: with the whole not said yet (as some servers keep it), it sweeps; the measure says what came.
  const downloading = () => phase() === "downloading";
  const whole = () => updateState().total;
  const share = () => {
    const total = whole();
    return downloading() && total ? updateState().received / total : 0;
  };
  const done = () => (downloading() ? null : action(updateState()));
  // It is made at this moment, and it drops in now; the motion is made with it, and only then.
  const appear = createMotion({ enter: "fadeInDown" });
  return (
    <View
      class={`flex-col ${GLASS ? "mb-2 rounded-lg px-2.5 pb-2.5 pt-3" : "border-t border-border pb-3 pl-0.5 pr-0.5 pt-3"}`}
      style={{ ...appear.style, ...(GLASS ? lensStyle() : undefined) }}
      testID="update-card"
    >
      <Text class="min-w-0 text-[13px] font-medium leading-[18px]">{line()}</Text>
      <If when={downloading()}>
        {/* The bar takes the width under the line, with how far it is at its end where that is known: a line that never shares its row with anything, so it does not wrap. */}
        <View class="mt-2 flex-row items-center gap-2">
          <View class="min-w-0 flex-1">
            <Bar unknown={!whole()} value={share() * 100} label={line()} testID="update-progress" />
          </View>
          <If when={measure() !== ""}>
            <Text class="shrink-0 text-[13px] leading-[18px] tabular-nums text-muted-foreground">{measure()}</Text>
          </If>
        </View>
      </If>
      <If when={done() !== null}>{() => <View class="mt-2.5"><Button small filled={done()?.filled} icon={done()?.icon} label={done()?.label ?? ""} onPress={() => done()?.onPress()} /></View>}</If>
    </View>
  );
}
