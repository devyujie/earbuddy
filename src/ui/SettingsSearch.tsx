import { Button, Command, Dialog } from "nsh/base";
import { cleanup, keymap, signal, Text, token, View } from "nsh";
import { s } from "../lib/i18n";
import { mainShown } from "../state/app";
import { motion } from "../state/appearance";
import { FIELD_CLASS, fieldStyle } from "./glass";
import { BEHIND, Icon } from "./kit";
import { locate, releaseSearch, searching, settings } from "./settingsIndex";

/**
 * The search over the settings: a field at the top of the settings page
 * (and `Ctrl+K`, wherever the person is) opens a dialog with `nsh/base`'s
 * `Command`, which finds the settings as they are typed, natively, and
 * names the sections they are in. One chosen closes the dialog and goes to
 * its row (`locate`).
 */

/** What has been typed, kept from one opening to the next: each starts empty. */
const query = signal("");

/** The keys that open the search, as the platform writes them. */
const KEYS = "mod+k";

/** Shows the search, or puts it away. */
function show(open: boolean): void {
  if (open) query.set("");
  searching.set(open);
}

// The keys open the search from anywhere while the main window is shown.
keymap.bind(KEYS, () => {
  if (mainShown() === true) show(true);
});

/** The field at the top of the settings page that opens the search. */
export function SearchField() {
  return (
    <Button testID="settings-search" onPress={() => show(true)} accessibilityLabel={s("searchSettings")} class={`h-8 w-[236px] flex-row items-center gap-2 pl-3 pr-1.5 ${FIELD_CLASS}`} style={{ ...fieldStyle(), cursor: "text" }}>
      <Icon name="search" color={token("muted-foreground")} size={15} />
      <Text class="min-w-0 flex-1 truncate text-[13px] leading-[18px] text-muted-foreground">{s("searchSettings")}</Text>
      <View class="h-5 flex-row items-center rounded border border-border px-1.5" style={{ backgroundColor: token("background") }}>
        <Text class="text-[11px] leading-4 text-muted-foreground">{keymap.label(KEYS)}</Text>
      </View>
    </Button>
  );
}

/** The search itself, over the window: a field to type in, the settings that match under their sections, and the keys at the foot. */
export function SettingsSearch() {
  cleanup(() => releaseSearch());
  return (
    <Dialog
      open={searching()}
      animation={motion() ? "fade" : "none"}
      accessibilityLabel={s("searchSettings")}
      onOpenChange={(event) => show(event.open)}
      testID="settings-search-dialog"
      // What is behind is blurred and dimmed, as behind every dialog of the app.
      backdropStyle={BEHIND}
      class="m-auto w-[560px] max-w-[92%] flex-col"
      style={{ borderRadius: 14, backgroundColor: token("popover"), boxShadow: `0 0 0 0.5px ${token("edge")}, 0 20px 50px #00000040`, overflow: "hidden" }}
    >
      {/* Mount the command palette lazily only while the dialog is open, keeping SettingsPage startup light. */}
      <If when={searching()}>
        {() => (
          <Command
            items={settings()}
            query={query()}
            onQueryChange={(event) => query.set(event.query)}
            onCancel={() => show(false)}
            autoFocus
            placeholder={s("searchPlaceholder")}
            accessibilityLabel={s("searchSettings")}
            searchAccessibilityLabel={s("searchSettings")}
            onSelect={({ id }) => locate(id)}
            searchBarClass="h-11 flex-row items-center gap-2 border-b border-border px-3"
            searchClass="h-11 flex-1 text-[15px]"
            searchStyle={{ color: token("foreground"), placeholderColor: token("muted-foreground") }}
            listClass="max-h-[320px] p-1"
            itemClass="h-9 flex-row items-center rounded-md px-2.5 focus:bg-accent"
            itemStyle={{ color: token("foreground"), fontSize: 13, lineHeight: 18 }}
            groupClass="px-2.5 pb-1 pt-2"
            groupStyle={{ color: token("muted-foreground"), fontSize: 12, fontWeight: 500, lineHeight: 16 }}
            separatorClass="mx-2 h-px bg-border"
            searchPrefix={<Icon name="search" color={token("muted-foreground")} />}
            empty={<Text class="py-6 text-center text-[13px] leading-[18px] text-muted-foreground">{s("searchEmpty")}</Text>}
            footer={
              <View class="h-8 flex-row items-center border-t border-border px-3">
                <Text class="text-[11px] leading-4 text-muted-foreground">{s("searchKeys")}</Text>
              </View>
            }
          />
        )}
      </If>
    </Dialog>
  );
}
