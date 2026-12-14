import { Scroll, Text, View, openUrl, token } from "nsh";
import { Button as Pressable } from "nsh/base";
import { LICENCES, type Licence, type LicenceLine } from "../lib/credits";
import { s, tongue } from "../lib/i18n";
import { licencesShown } from "../state/app";
import { Card, ROLE } from "./kit";

/** Opens a page in the browser; a failure is said in the log. */
const open = (url: string): void => {
  openUrl(url).catch((error: unknown) => console.warn("link:", error));
};

/** Some words of the dialog, underlined as a link is where they open a page (`strong` for a name). */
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

/** How tall one entry of the list is, and how many entries show at the most: the rest are scrolled to. */
const ENTRY_HEIGHT = 64;
const ENTRIES_SHOWN = 8;

/**
 * The licences of what the app ships, over the page, from the about page's
 * link: the app's one kind of dialog (`Card`, a card on a blurred
 * window), wider than most, for a list runs across. An entry is a work's
 * name on its first line, who made it where the licence asks that they be
 * named (Noun Project's icons), and its licence at the end of that line;
 * under the name, in the interface's language, one sentence of what it is
 * used for. Nothing more is said of any: the repository's notices have each
 * in full. The list is `src/lib/credits.ts`, made from the repository's one
 * list of third-party content (`scripts/notices.cjs`). Escape, a press
 * beside the card or its close button put it away (`nsh/base`'s dialog
 * under `Card`).
 */
export function LicenceDialog() {
  return (
    <Card id="licences" shown={licencesShown} hide={() => licencesShown.set(false)} title={() => s("licences")} label={s("licences")} width={660}>
      {/* Build the scrollable list lazily only when the dialog is actually open, keeping window startup light. */}
      <If when={licencesShown()}>
        {() => (
          <Scroll class="w-full" style={{ height: Math.min(LICENCES.length, ENTRIES_SHOWN) * ENTRY_HEIGHT }} contentClass="flex-col">
            <Each of={LICENCES} key={(item: Licence) => item.name.text}>
              {(item, at) => (
                <View class={`flex-row items-center justify-between gap-6 ${at() > 0 ? "border-t border-border" : ""}`} style={{ height: ENTRY_HEIGHT }}>
                  <View class="min-w-0 flex-1 flex-col py-2">
                    <View class="flex-row items-center gap-1.5">
                      <Line line={item().name} strong />
                      <If when={item().by !== undefined}>
                        <Text class={ROLE.meta}>·</Text>
                        <Line line={item().by ?? item().name} />
                      </If>
                      <If when={item().publisher !== undefined}>
                        <Text class={ROLE.meta}>·</Text>
                        <Line line={item().publisher ?? item().name} />
                      </If>
                    </View>
                    <Text class={`${ROLE.meta} mt-0.5 truncate`}>{item().use[tongue()]}</Text>
                  </View>
                  <Line line={item().licence} />
                </View>
              )}
            </Each>
          </Scroll>
        )}
      </If>
    </Card>
  );
}
