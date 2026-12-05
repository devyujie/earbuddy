import { Text, View, openUrl, token, type JSX } from "nsh";
import { Button as Pressable, Dialog } from "nsh/base";
import { LICENCES, NOUN_PROJECT, type Licence, type LicenceLine } from "../lib/credits";
import { s } from "../lib/i18n";
import { licencesShown } from "../state/app";
import { motion } from "../state/appearance";
import { Icon, ROLE } from "./kit";

/** Opens a page in the browser; a failure is said in the log. */
const open = (url: string): void => {
  openUrl(url).catch((error: unknown) => console.warn("link:", error));
};

/**
 * A few words of the dialog, underlined as a link is where they open a page
 * (`strong` for a work's title).
 */
function Line(props: { line: LicenceLine; strong?: boolean }) {
  const cls = () => (props.strong ? "text-[13px] font-medium leading-[18px]" : ROLE.meta);
  const ink = () => ({ color: token("foreground") });
  return (
    <View class="h-6 shrink-0 flex-row items-center">
      <If when={props.line.url !== undefined}>
        <Pressable onPress={() => open(props.line.url ?? "")} role="link" accessibilityLabel={props.line.text} class="h-6 shrink-0 flex-row items-center rounded-md px-1 active:opacity-70">
          <Text class={cls()} style={{ ...ink(), textDecorationLine: "underline", textDecorationColor: token("ink-3") }}>
            {props.line.text}
          </Text>
        </Pressable>
      </If>
      <If when={props.line.url === undefined}>
        <Text class={cls()} style={ink()}>
          {props.line.text}
        </Text>
      </If>
    </View>
  );
}

/** Under a work's title: its maker and Noun Project, or what the work is in the app. */
function note(item: Licence): JSX.Element[] {
  const { by, of } = item;
  if (by === undefined) return [<Text class={ROLE.meta}>{of === undefined ? "" : s(of)}</Text>];
  return [<Line line={by} />, <Text class={ROLE.meta}> · </Text>, <Line line={{ text: "Noun Project", url: NOUN_PROJECT }} />];
}

/**
 * The licences of what the app carries, over the page, from the settings
 * page's last link: a card on a dimmed window. Escape, a press beside the
 * card or its close button put it away (`nsh/base`'s dialog).
 */
export function LicenceDialog() {
  return (
    <Dialog
      open={licencesShown()}
      animation={motion() ? "fade" : "none"}
      accessibilityLabel={s("licences")}
      onOpenChange={(event) => licencesShown.set(event.open)}
      // The layer fills the window: the card centres itself in it, over the dimmed page.
      backdropClass="bg-black/30"
      class="m-auto w-[520px] flex-col p-5"
      style={{ borderRadius: 14, backgroundColor: token("popover"), boxShadow: `0 0 0 0.5px ${token("edge")}, 0 20px 50px #00000040` }}
    >
      <View class="flex-row items-center justify-between">
        <Text class={ROLE.heading}>{s("licences")}</Text>
        <Pressable onPress={() => licencesShown.set(false)} testID="licences-close" accessibilityLabel={s("close")} class="h-7 w-7 shrink-0 items-center justify-center rounded-full active:opacity-70">
          <Icon name="close" color={token("muted-foreground")} size={15} />
        </Pressable>
      </View>
      <View class="flex-col">
        {LICENCES.map((item, at) => (
          <View class={`flex-row items-center justify-between gap-4 py-3 ${at > 0 ? "border-t border-border" : ""}`}>
            <View class="min-w-0 flex-col gap-0.5">
              <Line line={item.title} strong />
              <View class="flex-row items-center">{note(item)}</View>
            </View>
            <Line line={item.licence} />
          </View>
        ))}
      </View>
    </Dialog>
  );
}
