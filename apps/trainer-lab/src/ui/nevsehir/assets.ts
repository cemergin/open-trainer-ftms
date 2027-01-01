import roadUrl from "./road.webp";
import valleyUrl from "./valley.webp";
import jerseyUrl from "./jersey.webp";
import roadsideUrl from "./roadside.webp";
import marketUrl from "./market.webp";

async function photo(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export type Art = Record<"valley" | "road" | "jersey" | "roadside" | "market", HTMLImageElement>;
async function load(): Promise<Art> {
  const [valley, road, jersey, roadside, market] = await Promise.all([
    photo(valleyUrl),
    photo(roadUrl),
    photo(jerseyUrl),
    photo(roadsideUrl),
    photo(marketUrl),
  ]);
  return { valley, road, jersey, roadside, market };
}

let pending: Promise<Art> | undefined;
export function courseArt(): Promise<Art> {
  pending ??= load().catch((error: unknown) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
