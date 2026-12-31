import type { Metadata } from "next";
import Link from "next/link";
import { LegalLayout, SUPPORT_EMAIL } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Termos de Uso — Moura Content Hub",
  description: "Condições de uso do painel Moura Content Hub.",
};

export default function TermosPage() {
  return (
    <LegalLayout title="Termos de Uso">
      <p>
        Ao acessar o <strong>Moura Content Hub</strong> (hub.rafaelmoura.net) você concorda com estes termos.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O Hub é um painel de monitoramento de SEO e GEO que reúne dados do Google Analytics 4 e do Search Console, além
        de auditorias técnicas do site, para clientes da Moura Digital. O acesso é feito por convite.
      </p>
      <p>
        Quando ligado para um site, o Hub também registra quem enviou o formulário dele. O que é guardado, por quanto
        tempo e como apagar está na <Link href="/privacidade#leads">Política de Privacidade</Link>.
      </p>

      <h2>2. Sua conta e conexão com o Google</h2>
      <ul>
        <li>Você é responsável por manter sua senha em sigilo e pelo uso da sua conta.</li>
        <li>
          A conexão com o Google é opcional, somente leitura e pode ser revogada quando quiser. Veja a{" "}
          <Link href="/privacidade">Política de Privacidade</Link>.
        </li>
        <li>Você declara ter autorização para conectar as propriedades do Analytics e do Search Console do seu site.</li>
      </ul>

      <h2>3. Uso aceitável</h2>
      <p>
        Não é permitido tentar acessar dados de outros clientes, sobrecarregar o serviço ou usar o Hub para fins ilegais.
      </p>

      <h2>4. Natureza das informações</h2>
      <p>
        As métricas e recomendações são apoio à decisão. Resultados em buscadores e em IAs dependem de fatores fora do
        nosso controle e não são garantidos. Os números exibidos podem ter atraso em relação às fontes originais.
      </p>

      <h2>5. Disponibilidade</h2>
      <p>
        Buscamos manter o Hub disponível, mas podem ocorrer interrupções para manutenção ou por indisponibilidade das
        APIs do Google. O serviço é oferecido no estado em que se encontra.
      </p>

      <h2>6. Encerramento</h2>
      <p>
        Você pode pedir o encerramento da conta a qualquer momento. Podemos suspender acessos em caso de uso indevido.
      </p>

      <h2>7. Alterações e contato</h2>
      <p>
        Estes termos podem ser atualizados; a data de revisão fica no topo da página. Dúvidas:{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Foro: comarca do domicílio do responsável pelo Hub, no
        Brasil.
      </p>
    </LegalLayout>
  );
}
