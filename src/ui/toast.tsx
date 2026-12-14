import { Overlay, signal, Sound, Text, View, token, cleanup, type Accessor, type ViewStyle } from "nsh";
import { Toast, type ToastEntry, ToastManager, ToastStack } from "nsh/base";
import successSound from "../../assets/sounds/success.wav";
import { motion } from "../state/appearance";
import { Bar, Button, CARD, Icon, ROLE } from "./kit";
import type { IconName } from "./icons";
import { CURVES } from "./material";

/**
 * The app's toasts: `toast({ title, kind })` from anywhere, shown by
 * `<Toaster />`, placed once over the window. A note that closes by itself,
 * by its action or by a swipe, in the bottom right corner, over whichever
 * page is shown: a change of page does not touch it.
 *
 * A styled layer on `nsh/base`'s unstyled parts, as the gallery's toasts are
 * (`examples/gallery/toast.tsx` of the nsh repository): a `ToastManager` keeps
 * the toasts and their time, a `ToastStack` lays them out, a `Toast` is each
 * one's root. The look is the app's: the dialogs' surface with a card's
 * corner, and the mark of a state in its color.
 *
 * One thing sends a toast today: a look for an update that the person asked
 * for and found nothing newer (`followUpdateNotices` in Update.tsx), the one
 * result that neither the sidebar's block nor the about page's button
 * changes for. The other results are said there, each once; a look of the
 * app's own is told nowhere until there is an update (as it always was).
 */

/** What a toast is about: the mark and the tone it shows. A success is heard too; nothing else is, that a sound stays what it means: something went well. */
export type ToastKind = "success" | "error" | "info" | "loading";

/** What a toast shows. */
export interface ToastContent {
  /** Names it: showing another with the same `id` takes its place, and `updateToast` changes this one where it is. */
  id?: string;
  title: string;
  description?: string;
  kind: ToastKind;
  /** A bar under the words, 0 to 1: how far the work it reports is. `null` while its whole is not known yet: the bar sweeps. Left out where there is no work to count. */
  progress?: number | null;
  /** A button that closes the toast and does `onPress`. */
  action?: string;
  onPress?: () => void;
  /** Milliseconds it stays (5000); `Infinity` until it is changed or dismissed. */
  duration?: number;
}

/** How many show at once; the older ones wait their turn. */
const LIMIT = 3;
/** How wide a toast is, in points. */
const WIDTH = 340;
/** How often the time of the toasts is read, in milliseconds. */
const TICK = 50;
/** How long a toast takes to come in and to go, in milliseconds. */
const MOVE_MS = 200;

/** The toasts and their time. It is made anew as each `Toaster` is mounted (see `fresh`). */
let manager = new ToastManager();
const shown = signal<ToastEntry[]>([]);
/** Whether the stack is spread out (the pointer rests on it): the toasts' time stands still meanwhile. */
const expanded = signal(false);
/** What each toast shows now: `updateToast` changes it in place. */
const contents = signal<Record<string, ToastContent>>({});
/** The time left of toasts `updateToast` gave a new duration to: the manager keeps a toast's time from when it was pushed, so these count here, and stand still with the stack as the manager's do. */
const lingering = new Map<string, number>();
let ticking: ReturnType<typeof setInterval> | undefined;

/** A success's sound, loaded ahead of the first one (where sound plays here at all). At the volume nsh's gallery gives its sounds: a sound accompanies what is seen, it never leads it. */
let chime: Sound | null = null;
void Sound.available()
  .then((available) => (available ? Sound.load(successSound) : null))
  .then(
    (sound) => {
      chime = sound;
    },
    () => {},
  );
const heard = (content: ToastContent): void => {
  if (content.kind === "success") chime?.play({ volume: 0.6 });
};

function sync(): void {
  shown.set(manager.visible(LIMIT));
}

function tick(): void {
  if (!expanded()) {
    for (const [id, left] of lingering) {
      if (left - TICK > 0) lingering.set(id, left - TICK);
      else {
        lingering.delete(id);
        manager.dismiss(id);
      }
    }
  }
  const advanced = manager.advance(expanded());
  for (const gone of advanced.removed) {
    const { [gone.id]: _, ...rest } = contents();
    contents.set(rest);
  }
  if (advanced.changed) sync();
  if (manager.isEmpty() && ticking !== undefined) {
    clearInterval(ticking);
    ticking = undefined;
  }
}

function run(): void {
  sync();
  ticking ??= setInterval(tick, TICK);
}

/** Shows a toast. */
export function toast(content: ToastContent): void {
  const id = content.id ?? `toast-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  lingering.delete(id);
  contents.set({ ...contents(), [id]: content });
  // The manager holds the id alone: what the toast shows stays in `contents`, where `updateToast` changes it.
  manager.push(id, id, { timeout: content.duration ?? 5000 });
  heard(content);
  run();
}

/**
 * Changes the toast `id` where it is, without showing it again (a loading toast becoming its result, its progress moving); a `duration` starts its time over. False when no such toast shows.
 */
export function updateToast(id: string, change: Partial<ToastContent>): boolean {
  const content = contents()[id];
  if (!content) return false;
  const next = { ...content, ...change };
  contents.set({ ...contents(), [id]: next });
  // A toast that becomes a success sounds as a new one would.
  if (change.kind !== undefined && change.kind !== content.kind) heard(next);
  if (change.duration !== undefined) {
    if (Number.isFinite(change.duration)) lingering.set(id, change.duration);
    else lingering.delete(id);
  }
  return true;
}

/** Closes the toast `id`, or every toast without one. */
export function dismissToast(id?: string): void {
  if (id === undefined) manager.dismissAll();
  else manager.dismiss(id);
  run();
}

/** Each kind's mark, in the color the interface gives that state (with its word in the toast). */
const MARK: Record<ToastKind, { icon: IconName; tone: () => string }> = {
  success: { icon: "check-circle", tone: () => token("ok-text") },
  error: { icon: "x-circle", tone: () => token("bad-text") },
  info: { icon: "info", tone: () => token("foreground") },
  loading: { icon: "loader", tone: () => token("muted-foreground") },
};

/** The mark of a toast's kind; a loading one turns (as the sidebar's refresh mark does) until the toast is changed. */
function Mark(props: { kind: Accessor<ToastKind> }) {
  const mark = () => MARK[props.kind()];
  return (
    <View
      class="flex-row items-center justify-center"
      style={{ width: 16, height: 16, animationName: props.kind() === "loading" && motion() ? "spin" : "none", animationDuration: "0.9s", animationIterationCount: "infinite", animationTimingFunction: "linear" }}
    >
      <Icon name={mark().icon} color={mark().tone()} />
    </View>
  );
}

/** A toast's surface: the dialogs' (`Card` in kit.tsx), with a card's corner and a smaller drop, for it is small and near the edge. */
function surface(): ViewStyle {
  return {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    paddingBottom: 12,
    paddingLeft: 14,
    paddingRight: 14,
    borderRadius: CARD.radius,
    backgroundColor: token("popover"),
    boxShadow: `0 0 0 0.5px ${token("edge")}, 0 12px 32px #00000040`,
    transitionProperty: "opacity, transform",
    transitionDuration: motion() ? MOVE_MS : 0,
    transitionTimingFunction: CURVES.out,
  };
}

/** One toast, the app's look. */
function Item(props: { entry: ToastEntry }) {
  const content = (): ToastContent => contents()[props.entry.id] ?? { title: "", kind: "info" };
  // The action closes the toast first, so that what it starts does not speak over it.
  const act = () => {
    dismissToast(props.entry.id);
    content().onPress?.();
  };
  return (
    <Toast
      transitionStatus={props.entry.status}
      accessibilityLabel={[content().title, content().description].filter(Boolean).join(". ")}
      onDismissRequest={() => dismissToast(props.entry.id)}
      startingClass="opacity-0 translate-y-4"
      endingClass="opacity-0 scale-95"
      swipingClass="transition-none"
      swipeDirection="right"
      style={surface()}
    >
      <Mark kind={() => content().kind} />
      <View class="min-w-0 flex-1 flex-col">
        <Text class="text-sm font-medium leading-5 text-foreground">{content().title}</Text>
        <If when={content().description}>
          <Text class={ROLE.meta}>{content().description}</Text>
        </If>
        <If when={content().progress !== undefined}>
          <View class="mt-2">
            <Bar unknown={content().progress === null} value={(content().progress ?? 0) * 100} label={content().title} testID="toast-progress" />
          </View>
        </If>
      </View>
      <If when={content().action}>
        <Button small filled label={content().action ?? ""} onPress={act} testID="toast-action" />
      </If>
    </Toast>
  );
}

/**
 * Where the toasts show: over the whole window, in its bottom right corner,
 * inside the room the frame keeps at its edges. Nothing of the page under it
 * is kept from the hand where no toast is.
 *
 * Mounted, it starts with no toast: a `Toaster` mounted where the modules go
 * on from before (each app a test opens after the last) takes up nothing of
 * what was up, and does not assume the timer of the one before is running.
 */
export function Toaster() {
  try {
    manager.dispose();
  } catch {
    // Freed already, with what mounted the toaster before.
  }
  manager = new ToastManager();
  contents.set({});
  shown.set([]);
  expanded.set(false);
  lingering.clear();
  if (ticking !== undefined) {
    clearInterval(ticking);
    ticking = undefined;
  }
  // The timer and manager belong to this toaster: release both when the window closes to the tray.
  cleanup(() => {
    if (ticking !== undefined) {
      clearInterval(ticking);
      ticking = undefined;
    }
    lingering.clear();
    try {
      manager.dispose();
    } catch {
      // Disposed already.
    }
  });
  return (
    <Overlay style={{ pointerEvents: "box-none", left: 0, right: 0, bottom: 0, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 16, alignItems: "flex-end" }}>
      <ToastStack
        placement="bottomRight"
        style={{ width: WIDTH, maxWidth: "100%" }}
        onExpandedChange={(event) => expanded.set(event.expanded)}
        onCancel={() => {
          const newest = shown().filter((entry) => entry.status !== "ending").at(-1);
          if (newest) dismissToast(newest.id);
        }}
      >
        <Each of={shown()} key={(entry: ToastEntry) => entry.id}>
          {(entry) => <Item entry={entry()} />}
        </Each>
      </ToastStack>
    </Overlay>
  );
}
