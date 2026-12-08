import { signal, Text, View } from "nsh";
import { s } from "../lib/i18n";
import { copyReport } from "../state/diagnostics";
import { refreshDevices } from "../state/monitor";
import { Button, Card, type IconName } from "./kit";

/** What became of a press on "copy". */
type Copied = "idle" | "copied" | "failed";

/** How long a button says what it did, before it says what it does again. */
const SAID_MS = 1600;

/**
 * The report of the app and its devices, copied to the clipboard once the
 * person agrees: a press asks first, in the app's one kind of dialog, and
 * says what the report has and what it has not, so that nothing leaves the
 * computer unasked for.
 */
export function DiagnoseButton() {
  const copied = signal<Copied>("idle");
  const asking = signal(false);
  let back: number | undefined;
  const copy = async () => {
    copied.set((await copyReport()) ? "copied" : "failed");
    if (back !== undefined) clearTimeout(back);
    back = setTimeout(() => copied.set("idle"), SAID_MS);
  };
  const icon = (): IconName => (copied() === "copied" ? "check" : "copy");
  const label = () => (copied() === "copied" ? s("copiedShort") : copied() === "failed" ? s("copyFailedShort") : s("diagnose"));
  return (
    <View class="flex-row items-center">
      <Button label={label()} icon={icon()} testID="diagnose" onPress={() => asking.set(true)} />
      <Card id="diagnose" shown={asking} hide={() => asking.set(false)} title={() => s("diagnoseAskTitle")} label={s("diagnose")}>
        <Text class="mt-2 text-sm leading-6 text-muted-foreground">{s("diagnoseAskBody")}</Text>
        <View class="mt-5 flex-row justify-end gap-2">
          <Button label={s("cancel")} testID="diagnose-cancel" onPress={() => asking.set(false)} />
          <Button
            label={s("confirmCopy")}
            filled
            testID="diagnose-confirm"
            onPress={() => {
              asking.set(false);
              void copy();
            }}
          />
        </View>
      </Card>
    </View>
  );
}

/** Asks for the devices to be read again now; `label` is its verb, and `done` what it says while it reads. */
export function ReadButton(props: { label: string; done: string; filled?: boolean }) {
  const busy = signal(false);
  const read = async () => {
    busy.set(true);
    try {
      await refreshDevices();
    } finally {
      busy.set(false);
    }
  };
  return <Button label={busy() ? props.done : props.label} filled={props.filled} busy={busy()} onPress={() => void read()} />;
}
