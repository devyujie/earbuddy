import { REPO } from "./repo";

/**
 * The licences of what the app carries: its own code, and third-party work
 * shown in it. The settings page ends in a link that shows them in a dialog
 * (`src/ui/Licences.tsx`), and THIRD_PARTY_NOTICES.md in the repository has
 * each in full.
 *
 * Noun Project's free icons are CC BY 3.0, which asks whoever shows them to
 * name the icon, its maker, and Noun Project: each of the three is a link
 * here.
 */
export const NOUN_PROJECT = "https://thenounproject.com";
export const CC_BY = "https://creativecommons.org/licenses/by/3.0/";
const LUCIDE_LICENCE = "https://github.com/lucide-icons/lucide/blob/main/LICENSE";
const TABLER_LICENCE = "https://github.com/tabler/tabler-icons/blob/main/LICENSE";

/** Some words, a link to where they are said in full. */
export interface LicenceLine {
  text: string;
  url?: string;
}

/** A line of the licences dialog. */
export interface Licence {
  /** The work, by its name: a link to its page where it has one. */
  title: LicenceLine;
  /** `by`: who made it. `of`: what it is in the app, a line of `src/lib/i18n.ts`. */
  by?: LicenceLine;
  of?: "licencesCode" | "licencesIcons";
  /** The licence, a link to its text. */
  licence: LicenceLine;
}

export const LICENCES: readonly Licence[] = [
  { title: { text: "EarBuddy", url: REPO }, of: "licencesCode", licence: { text: "MIT", url: `${REPO}/blob/main/LICENSE` } },
  { title: { text: "Lucide", url: "https://lucide.dev" }, of: "licencesIcons", licence: { text: "ISC", url: LUCIDE_LICENCE } },
  // "airpods pro", by the title Noun Project gives it.
  { title: { text: "“airpods pro”", url: "https://thenounproject.com/icon/airpods-pro-6389827" }, by: { text: "Jerry Cannary", url: "https://thenounproject.com/creator/clashingparadox" }, licence: { text: "CC BY 3.0", url: CC_BY } },
  // The tray's digits, 0 to 9.
  { title: { text: "Tabler Icons", url: "https://tabler.io/icons" }, of: "licencesIcons", licence: { text: "MIT", url: TABLER_LICENCE } },
];
