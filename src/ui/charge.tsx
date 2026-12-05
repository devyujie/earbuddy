import { Image, Text, View, token, type Accessor } from "nsh";
import { s } from "../lib/i18n";
import { stateOf } from "../state/monitor";
import { glyphSrc, ringSrc, type GlyphName } from "./glyphs";

/**
 * A device's charge as rings, the way Windows' own battery flyout draws
 * them: a broad grey track, a colored arc as long as the charge, and the
 * part's mark in the middle. Green is enough, amber is low, red is under
 * the line, and each ring says so under it. The earbuds each have theirs;
 * the charging case has one where the device tells of its charge.
 */

/** One battery of a device, as a ring shows it. */
export interface ChargeRing {
  label: string;
  level: number | null;
  glyph: GlyphName;
}

/** A ring's outside, how broad its band is, and the square a mark is drawn in beside them. */
const SIDE = 88;
const BAND = 9;
const MARK = 44;

/** The rings of a device, one per battery, side by side. */
export function ChargeRings(props: { rings: Accessor<ChargeRing[]>; threshold: Accessor<number>; away: Accessor<boolean> }) {
  return (
    <View class="mt-6 flex-row gap-5" style={props.away() ? { opacity: 0.55 } : undefined}>
      <Each of={props.rings()} key={(ring) => ring.label}>
        {(ring) => <Ring ring={ring} threshold={props.threshold} />}
      </Each>
    </View>
  );
}

function Ring(props: { ring: Accessor<ChargeRing>; threshold: Accessor<number> }) {
  const level = () => props.ring().level;
  const state = () => stateOf(level(), props.threshold());
  const arc = () => (state() === "ok" ? token("ok-fill") : state() === "warn" ? token("warn-mark") : token("bad-mark"));
  const ring = () => ringSrc(SIDE, BAND, token("ring-track"), arc(), (level() ?? 0) / 100);
  const mark = () => glyphSrc(props.ring().glyph, token("foreground"), MARK);
  return (
    <View class="items-center" style={{ width: SIDE + 20 }}>
      <View style={{ width: SIDE, height: SIDE }}>
        <Image src={ring()} style={{ width: SIDE, height: SIDE }} />
        <View class="absolute items-center justify-center" style={{ top: 0, left: 0, right: 0, bottom: 0, opacity: level() === null ? 0.4 : 1 }}>
          <Image src={mark()} style={{ width: MARK, height: MARK }} />
        </View>
      </View>
      <Text class="mt-2.5 whitespace-nowrap text-[13px] leading-[18px] text-muted-foreground">{props.ring().label}</Text>
      <Text class="text-lg font-medium leading-6 tabular-nums">{level() === null ? "–" : `${level()}%`}</Text>
      <Text class="h-4 text-xs leading-4" style={{ color: state() === "bad" ? token("bad-text") : token("warn-text") }}>
        {state() === "bad" ? s("belowLine") : state() === "warn" ? s("lowShort") : ""}
      </Text>
    </View>
  );
}
