import { signal } from "nsh";
import { Bluetooth } from "earbuddy-native";
import { s } from "../lib/i18n";
import { copyReport } from "../state/diagnostics";
import { Button, type IconName } from "./kit";

/** What became of a press on "copy". */
type Copied = "idle" | "copied" | "failed";

/** How long a button says what it did, before it says what it does again. */
const SAID_MS = 1600;

/** Puts the report of every device on the clipboard; its label says what became of it. */
export function DiagnoseButton() {
  const copied = signal<Copied>("idle");
  let back: number | undefined;
  const copy = async () => {
    copied.set((await copyReport()) ? "copied" : "failed");
    if (back !== undefined) clearTimeout(back);
    back = setTimeout(() => copied.set("idle"), SAID_MS);
  };
  const icon = (): IconName => (copied() === "copied" ? "check" : "copy");
  const label = () => (copied() === "copied" ? s("copiedShort") : copied() === "failed" ? s("copyFailedShort") : s("diagnose"));
  return <Button label={label()} icon={icon()} onPress={() => void copy()} />;
}

/** Asks for the devices to be read again now; `label` is its verb, and `done` what it says while it reads. */
export function ReadButton(props: { label: string; done: string; filled?: boolean }) {
  const busy = signal(false);
  const read = async () => {
    busy.set(true);
    try {
      await Bluetooth.refresh();
    } catch (error) {
      console.warn("refresh:", error);
    } finally {
      busy.set(false);
    }
  };
  return <Button label={busy() ? props.done : props.label} filled={props.filled} busy={busy()} onPress={() => void read()} />;
}
