import { Text, View, openUrl, token, type JSX } from "nsh";
import { Button as Pressable } from "nsh/base";
import { LICENCES, NOUN_PROJECT, type Licence, type LicenceLine } from "../lib/credits";
import { s } from "../lib/i18n";
import { licencesShown } from "../state/app";
import { Card, ROLE } from "./kit";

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
 * page's last link: the app's one kind of dialog (`Card`, a card on a
 * dimmed window). Escape, a press beside the card or its close button put
 * it away (`nsh/base`'s dialog under `Card`).
 */
export function LicenceDialog() {
  return (
    <Card id="licences" shown={licencesShown} hide={() => licencesShown.set(false)} title={() => s("licences")} label={s("licences")}>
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
    </Card>
  );
}
