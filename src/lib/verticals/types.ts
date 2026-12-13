import type {
  BridgeFindingArea,
  BusinessVertical,
  FindingSeverity,
  SiloRole,
} from "@/lib/types";

export type VerticalId = BusinessVertical | "generico";

export interface VerticalSiloTemplate {
  name: string;
  slug: string;
  role: SiloRole;
  hub_url: string;
  schema_rule: string;
  description: string;
}

export interface VerticalExpectedSchemas {
  home: string[];
  internal: string[];
  optional?: string[];
  notes: string;
}

export interface ExtractedLink {
  href: string;
  text: string;
}

export interface ExtractedPageData {
  url: string; // normalized relative path, e.g. "/" or "/servicos/"
  fullUrl: string;
  isHome: boolean;
  isBlogPost: boolean;
  fromSitemap: boolean;
  siloSlug: string | null;
  httpStatus: number;
  title: string;
  metaDescription: string;
  canonical: string | null;
  metaRobots: string;
  h1s: string[];
  h2s: string[];
  h3s: string[];
  schemaTypes: string[];
  jsonLdObjects: Record<string, unknown>[];
  hasAuthorInJsonLd: boolean;
  links: ExtractedLink[];
  formsCount: number;
  listsCount: number;
  tablesCount: number;
  hasFaqAccordionOrQa: boolean;
  hasWhatsAppLink: boolean;
  hasTelOrMailLink: boolean;
  hasGa4OrGtm: boolean;
  bodyText: string;
  wordCount: number;
}

export interface ExtractedSiteFiles {
  robotsStatus: number | null;
  robotsTxt: string | null;
  llmsStatus: number | null;
  llmsTxt: string | null;
  sitemapUrl: string | null;
  sitemapStatus: number | null;
  sitemapUrlsCount: number;
}

export interface VerticalAuditContext {
  domain: string;
  siteName: string;
  mode: "site_core" | "single_url";
  pages: ExtractedPageData[];
  siteFiles: ExtractedSiteFiles;
}

export interface VerticalAuditFinding {
  ruleKey: string;
  area: BridgeFindingArea;
  severity: FindingSeverity;
  category: string;
  url: string;
  title: string;
  details: string;
  recommendation: string;
}

export interface VerticalDefinition {
  id: VerticalId;
  label: string;
  shortLabel: string;
  description: string;
  defaultSilos: VerticalSiloTemplate[];
  outboundPains: string[];
  expectedSchemas: VerticalExpectedSchemas;
  auditRules: (context: VerticalAuditContext) => VerticalAuditFinding[];
}
