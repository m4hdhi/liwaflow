import type { MetadataRoute } from "next";
import { productionUrl } from "../lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${productionUrl}/` }];
}
