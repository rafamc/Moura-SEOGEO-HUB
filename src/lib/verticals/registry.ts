import type { BusinessVertical } from "@/lib/types";
import { b2bServicosProdutosVertical } from "./b2b-servicos-produtos";
import { clinicaEspecialistaVertical } from "./clinica-especialista";
import { genericFallbackVertical } from "./fallback";
import { portfolioSeniorVertical } from "./portfolio-senior";
import { midiaEditorialVertical } from "./midia-editorial";
import { diretorioMarketplaceVertical } from "./diretorio-marketplace";
import type { VerticalDefinition, VerticalSiloTemplate } from "./types";
import type { VerticalContentTemplate } from "./content-template";
import { portfolioSeniorContent } from "./content/portfolio-senior";
import { clinicaEspecialistaContent } from "./content/clinica-especialista";
import { b2bServicosProdutosContent } from "./content/b2b-servicos-produtos";
import { genericFallbackContent } from "./content/fallback";
import { midiaEditorialContent } from "./content/midia-editorial";
import { diretorioMarketplaceContent } from "./content/diretorio-marketplace";

export const VERTICAL_REGISTRY: Record<BusinessVertical, VerticalDefinition> = {
  portfolio_senior: portfolioSeniorVertical,
  clinica_especialista: clinicaEspecialistaVertical,
  b2b_servicos_produtos: b2bServicosProdutosVertical,
  midia_editorial: midiaEditorialVertical,
  diretorio_marketplace: diretorioMarketplaceVertical,
};

export const VERTICAL_LIST: VerticalDefinition[] = [
  portfolioSeniorVertical,
  clinicaEspecialistaVertical,
  b2bServicosProdutosVertical,
  midiaEditorialVertical,
  diretorioMarketplaceVertical,
];

const VALID_VERTICAL_IDS = new Set<string>(Object.keys(VERTICAL_REGISTRY));

export function isValidBusinessVertical(value: unknown): value is BusinessVertical {
  return typeof value === "string" && VALID_VERTICAL_IDS.has(value);
}

export function getVerticalDefinition(vertical?: string | null): VerticalDefinition {
  if (vertical && isValidBusinessVertical(vertical)) {
    return VERTICAL_REGISTRY[vertical];
  }
  return genericFallbackVertical;
}

export function getDefaultSilosForVertical(vertical?: string | null): VerticalSiloTemplate[] {
  return getVerticalDefinition(vertical).defaultSilos;
}

export function getOutboundPainsForVertical(vertical?: string | null): string[] {
  return getVerticalDefinition(vertical).outboundPains;
}

/** Textos do Gerador multicanal: um template por vertical. */
const CONTENT_REGISTRY: Record<BusinessVertical, VerticalContentTemplate> = {
  portfolio_senior: portfolioSeniorContent,
  clinica_especialista: clinicaEspecialistaContent,
  b2b_servicos_produtos: b2bServicosProdutosContent,
  midia_editorial: midiaEditorialContent,
  diretorio_marketplace: diretorioMarketplaceContent,
};

export function getContentTemplateForVertical(vertical?: string | null): VerticalContentTemplate {
  if (vertical && isValidBusinessVertical(vertical)) return CONTENT_REGISTRY[vertical];
  return genericFallbackContent;
}

export * from "./types";
