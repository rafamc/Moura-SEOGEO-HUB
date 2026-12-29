import Link from "next/link";
import { HelpTooltip } from "@/components/HelpTooltip";

/**
 * Frase de concordância mostrada ao lado de todo botão "Conectar Google".
 * Tem que dizer o mesmo que a seção 2 de /privacidade.
 */
export function ConsentimentoGoogle({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[12px] leading-relaxed text-on-surface-variant ${className}`}>
      Ao conectar, você concorda que a equipe da Moura Digital veja os números do seu site para prestar o serviço.{" "}
      <Link href="/privacidade" target="_blank" className="underline text-positive">
        Política de Privacidade
      </Link>{" "}
      <HelpTooltip helpKey="setup.consentimento" />
    </p>
  );
}
