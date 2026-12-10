import { Image, Text, View, appInfo, openUrl, token } from "nsh";
import { Button as Pressable } from "nsh/base";
import appIcon from "../../assets/icon.png";
import { s } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { licencesShown, page } from "../state/app";
import { Icon, Page, ROLE } from "./kit";
import { UpdateButton, updateLine } from "./Update";

/**
 * The about page: what the app is, in the middle of the page and on the
 * paper itself, in no card (the settings page is one card after another;
 * here the marks are few and the page is left clear). Its picture, its name,
 * the one line said of it (in the language shown) and its version; then a
 * look for an update, with what came of the last one; then, as links, where
 * its code is (the repository) and what it ships (the licences, in a
 * dialog). All of this stood at the foot of the settings page until
 * 2026-12-10: that page is settings alone now.
 *
 * The page's scroll lays its content out in a column. In a column that
 * centres its children a width in percent comes to nothing, so nothing here
 * is said to be a share of the page: what may run long (a line on the
 * update) is given the most it may be, and is centred inside that.
 */
export function About() {
  const version = appInfo().version ?? "";
  const repo = () => openUrl(REPO).catch((error: unknown) => console.warn("link:", error));
  return (
    <Page title={() => s("about")} shown={() => page() === "about"}>
      <View testID="about" class="mt-10 flex-col items-center pb-6">
        <Image src={appIcon} style={{ width: 96, height: 96 }} />
        <Text class="mt-5 text-[22px] font-semibold leading-7 tracking-[-0.02em]">{s("appName")}</Text>
        <Text class="mt-2 text-[15px] leading-6 text-muted-foreground">{s("tagline")}</Text>
        <View class="mt-4 rounded-full px-3 py-1" style={{ backgroundColor: token("accent") }} testID="about-version">
          <Text class="text-[13px] font-medium leading-[18px]">{s("updateVersion", { version })}</Text>
        </View>
        <If when={UPDATES}>
          <View class="mt-6 flex-col items-center" style={{ maxWidth: 480 }}>
            <View class="flex-row">
              <UpdateButton main tall />
            </View>
            {/* What came of the last look, once there was one: nothing is said until the person asks. */}
            <If when={updateLine() !== ""}>
              <Text class={`mt-3 text-center ${ROLE.meta}`}>{updateLine()}</Text>
            </If>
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
