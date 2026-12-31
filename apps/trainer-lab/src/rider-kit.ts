import { isPose } from "./rider-poses";
export const kitFields = {
  jersey: "Jersey",
  shorts: "Shorts",
  helmet: "Helmet",
  bike: "Bike frame",
  skin: "Skin tone",
};

export type KitField = keyof typeof kitFields;
export type RiderKit = Record<KitField, string> & { number: number; pose?: number };

export const defaultKit: RiderKit = {
  jersey: "#d6fa54",
  shorts: "#34344f",
  helmet: "#fff9e4",
  bike: "#ff643f",
  skin: "#e49965",
  number: 17,
};

const fabrics = {
  Lime: "#d6fa54",
  Poppy: "#ff643f",
  Rose: "#fc97b5",
  Glacier: "#99e5fa",
  Cobalt: "#4967fa",
  Lilac: "#b198fb",
  Chalk: "#fff9e4",
  Ink: "#34344f",
};
const tones = {
  "Tone 1": "#ffe0c5",
  "Tone 2": "#f6c39c",
  "Tone 3": "#e49965",
  "Tone 4": "#c07c55",
  "Tone 5": "#a36342",
  "Tone 6": "#85452c",
  "Tone 7": "#623321",
  "Tone 8": "#41241e",
};
export function palette(field: KitField): Record<string, string> {
  return field === "skin" ? tones : fabrics;
}

export function isKitField(field: string): field is KitField {
  return Object.hasOwn(kitFields, field);
}

export function isRiderKit(value: unknown): value is RiderKit {
  if (!value || typeof value !== "object") return false;
  const kit = value as Partial<RiderKit>;
  if (kit.pose !== undefined && !isPose(kit.pose)) return false;
  const bib = kit.number;
  if (typeof bib !== "number" || !Number.isInteger(bib) || bib < 1 || bib > 99) return false;
  return Object.keys(kitFields)
    .filter(isKitField)
    .every((key) => Object.values(palette(key)).includes(kit[key] ?? ""));
}

export function bibLabel(kit: RiderKit): string {
  return String(kit.number).padStart(2, "0");
}

// Reserve the player's number without changing rival identities or pacing.
const peloton = [
  ["#ff6096", "#b96948", 25],
  ["#5ceeff", "#ffcd98", 42],
  ["#ffa647", "#995241", 8],
  ["#b28aff", "#e38d62", 36],
  ["#fc6971", "#ffcd98", 90],
] as const;
export function rivalKits(playerNumber: number): RiderKit[] {
  return peloton.map(([jersey, skin, number], index) => ({
    jersey,
    skin,
    bike: jersey,
    shorts: "#2c2a52",
    helmet: index % 2 ? jersey : "#fffbe6",
    number: number === playerNumber ? defaultKit.number : number,
  }));
}
