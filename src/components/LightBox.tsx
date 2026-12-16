import Image from "next/image";
import type { ReactNode } from "react";

/**
 * BOX DE LUZ (Stitch — Dark Glass Refinado)
 * Card protagonista com foto real ao fundo + scrim teal + grão.
 * Fotos disponíveis em public/images/hub/ (uma por tela).
 */
export type HubPhoto =
  | "escritorio-entardecer"
  | "monitor-auditoria"
  | "notebook-conexoes"
  | "notebook-grafico"
  | "reuniao-diagnostico"
  | "cliente-resultados"
  | "mesa-inicio"
  | "planejamento-pautas"
  | "parede-dados"
  | "arquivo-marcos"
  | "novo-projeto";

/**
 * Mapa único "tela → foto". Ordem da navegação lateral:
 * Painel → Onboarding → Outbound → Silos → Auditoria → BI → Dados.
 * Regra: abas vizinhas e as três faces do Painel (estratégica/cliente/vazio)
 * não repetem foto. O modal "Novo site" abre por cima de qualquer tela.
 */
export const PHOTO_BY_SCREEN = {
  painelEstrategica: "notebook-grafico",
  painelCliente: "cliente-resultados",
  painelVazio: "mesa-inicio",
  onboarding: "notebook-conexoes",
  outbound: "reuniao-diagnostico",
  silos: "planejamento-pautas",
  auditoria: "monitor-auditoria",
  bi: "parede-dados",
  dados: "arquivo-marcos",
  login: "escritorio-entardecer",
  notFound: "escritorio-entardecer",
  novoSite: "novo-projeto",
} as const satisfies Record<string, HubPhoto>;

type LightBoxProps = {
  photo: HubPhoto;
  alt: string;
  children: ReactNode;
  className?: string;
  /** Carrega a foto com prioridade (use só no box acima da dobra). */
  priority?: boolean;
  /** Direção do scrim: "r" escurece a esquerda (texto à esquerda); "t" escurece embaixo. */
  scrim?: "r" | "t";
};

const SCRIMS = {
  r: "bg-gradient-to-r from-[#0F1B1F]/95 via-[#0F1B1F]/80 to-[#0F1B1F]/45",
  t: "bg-gradient-to-t from-[#0F1B1F]/95 via-[#0F1B1F]/75 to-[#0F1B1F]/30",
} as const;

export default function LightBox({
  photo,
  alt,
  children,
  className = "",
  priority = false,
  scrim = "r",
}: LightBoxProps) {
  return (
    <article
      className={`rf-card rf-grain relative isolate overflow-hidden rounded-[20px] border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,.35)] ${className}`}
    >
      <Image
        src={`/images/hub/${photo}.jpg`}
        alt={alt}
        fill
        priority={priority}
        sizes="(min-width: 1024px) 60vw, 100vw"
        className="object-cover -z-20"
      />
      <div className={`absolute inset-0 -z-10 ${SCRIMS[scrim]}`} aria-hidden="true" />
      <div className="relative h-full p-6 sm:p-7 flex flex-col justify-between gap-6">{children}</div>
    </article>
  );
}
