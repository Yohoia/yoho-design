import data from "./catalog.json";

export type Variant = "clean" | "classic" | "default";
export type CatalogItem = {
  slug: string;
  title: string;
  description: string;
  group: string;
  category: string;
  folder: string;
  variants: Variant[];
};

export const DEFAULT_SITE_URL = "https://design.yohoia.cn";
export const GITHUB_URL = "https://github.com/Yohoia/yoho-design";
export const siteOrigin =
  typeof window !== "undefined" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
    ? window.location.origin
    : DEFAULT_SITE_URL;

export const catalog = data as CatalogItem[];
export const categories = Array.from(new Map(catalog.map(({ group, category }) => [group, category])), ([id, label]) => ({ id, label }));
export const variantCount = catalog.reduce((count, item) => count + item.variants.length, 0);
export const getItem = (slug: string) => catalog.find((item) => item.slug === slug);
export const fileName = (item: CatalogItem, variant: Variant) => `${item.slug}${variant === "clean" ? "-clean" : ""}`;
export const sourcePath = (item: CatalogItem, variant: Variant) => `${item.folder}/${fileName(item, variant)}.tsx`;
