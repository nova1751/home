// The portrait crop retains the full height and the same centred cover framing.
export const PORTRAIT_MEDIA = "(max-aspect-ratio: 3/4)";
export const PORTRAIT_DIR = "/images/portrait";
export const portraitWallpaper = (original: string) => original.replace("/images", PORTRAIT_DIR);
