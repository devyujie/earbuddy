import { Image, Text, View, appInfo, openUrl, token } from "nsh";
import { Button as Pressable } from "nsh/base";
import appIcon from "../../assets/icon.png";
import { s } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { licencesShown, page } from "../state/app";
import { Icon, Page, ROLE } from "./kit";
import { UpdateButton } from "./Update";

/**
 * The about page: what the app is, in the middle of the page and on the
 * paper itself, in no card (the settings page is one card after another;
 * here the marks are few and the page is left clear). Its picture, its name,
 * the one line said of it (in the language shown) and its version; then a
 * look for an update, with nothing said under it; then, as links, where its
 * code is (the repository) and what it ships (the licences, in a dialog).
 * All of this stood at the foot of the settings page until 2026-12-10: that
 * page is settings alone now.
 *
 * It is in the middle across and down: the page's scroll lays its content
 * out in a column that is the windowful tall, and this column grows to fill
 * it and centres what it holds (2026-12-11; it stood forty points under the
 * title before, with the page empty under it). In a window shorter than all
 * of it, the column is as tall as what it holds and the page scrolls, as
 * every page does.
 *
 * In a column that centres its children a width in percent comes to
 * nothing, so nothing here is said to be a share of the page: each thing
 * stands in the middle at its own width.
 */
export function About() {
  const version = appInfo().version ?? "";
  const repo = () => openUrl(REPO).catch((error: unknown) => console.warn("link:", error));
  return (
    <Page title={() => s("about")} shown={() => page() === "about"} grow>
      <View testID="about" class="flex-col items-center justify-center" style={{ flexGrow: 1, flexShrink: 0 }}>
        <Image src={appIcon} style={{ width: 96, height: 96 }} />
        <Text class="mt-5 text-[22px] font-semibold leading-7 tracking-[-0.02em]">{s("appName")}</Text>
        <Text class="mt-2 text-[15px] leading-6 text-muted-foreground">{s("tagline")}</Text>
        <View class="mt-4 rounded-full px-3 py-1" style={{ backgroundColor: token("accent") }} testID="about-version">
          <Text class="text-[13px] font-medium leading-[18px]">{s("updateVersion", { version })}</Text>
        </View>
        <If when={UPDATES}>
          {/* Nothing stands under it: what comes of a look is said in the sidebar's block (and the button becomes what can be done), or, for nothing newer, in a toast (`followUpdateNotices` in Update.tsx). */}
          <View class="mt-6 flex-row">
            <UpdateButton main tall />
          </View>
        </If>
        <View class="mt-6 flex-row items-center">
          <Link onPress={repo} label={s("repo")} outward testID="about-repo" />
          <Text class={`mx-2.5 ${ROLE.meta}`}>·</Text>
          <Link onPress={() => licencesShown.set(true)} label={s("licences")} testID="about-licences" />
        </View>
      </View>
    </Page>
  );
}

/** A few words that do a thing on a press, underlined as a link is; `outward` adds the mark of a page outside the app. */
function Link(props: { onPress: () => void; label: string; outward?: boolean; testID?: string }) {
  return (
    <Pressable onPress={props.onPress} role="link" accessibilityLabel={props.label} testID={props.testID} class="h-7 flex-row items-center gap-1 rounded-md px-1.5 active:opacity-70">
      <Text class="text-sm leading-5" style={{ color: token("foreground"), textDecorationLine: "underline", textDecorationColor: token("ink-3") }}>
        {props.label}
      </Text>
      <If when={props.outward}>
        <Icon name="out" color={token("muted-foreground")} size={13} />
      </If>
    </Pressable>
  );
}
