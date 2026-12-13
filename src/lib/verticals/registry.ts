import type { BusinessVertical } from "@/lib/types";
import { b2bServicosProdutosVertical } from "./b2b-servicos-produtos";
import { clinicaEspecialistaVertical } from "./clinica-especialista";
import { genericFallbackVertical } from "./fallback";
import { portfolioSeniorVertical } from "./portfolio-senior";
import type { VerticalDefinition, VerticalSiloTemplate } from "./types";

export const VERTICAL_REGISTRY: Record<BusinessVertical, VerticalDefinition> = {
  portfolio_senior: portfolioSeniorVertical,
  clinica_especialista: clinicaEspecialistaVertical,
  b2b_servicos_produtos: b2bServicosProdutosVertical,
};

export const VERTICAL_LIST: VerticalDefinition[] = [
  portfolioSeniorVertical,
  clinicaEspecialistaVertical,
  b2bServicosProdutosVertical,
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

export * from "./types";
