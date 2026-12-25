import type { LayerPicture } from "@/lib/burgerStack";

const files = import.meta.glob("../assets/burger/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export const layerPicture = (p: LayerPicture) => files[`../assets/burger/${p}.webp`];
export const allLayerPictures = () => Object.values(files);
