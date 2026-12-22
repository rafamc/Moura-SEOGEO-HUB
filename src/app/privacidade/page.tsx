import type { Metadata } from "next";
import { LegalLayout, SUPPORT_EMAIL } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Política de Privacidade — Moura Content Hub",
  description: "Como o Moura Content Hub usa os dados do Google Analytics e do Search Console.",
};

export default function PrivacidadePage() {
  return (
    <LegalLayout title="Política de Privacidade">
      <p>
        O <strong>Moura Content Hub</strong> (hub.rafaelmoura.net) é um painel de monitoramento de SEO e GEO operado
        por Rafael Moura (Moura Digital). Esta página explica quais dados acessamos quando você conecta sua conta
        Google, para que servem e como você pode removê-los.
      </p>

      <h2>1. Dados que acessamos</h2>
      <p>Ao conectar sua conta Google, você autoriza acesso <strong>somente leitura</strong> a:</p>
      <ul>
        <li>
          <strong>Google Search Console</strong> (escopo webmasters.readonly): consultas de busca, cliques, impressões,
          posição média e páginas do seu site.
        </li>
        <li>
          <strong>Google Analytics 4</strong> (escopo analytics.readonly): sessões, usuários, páginas visitadas,
          origens de tráfego e eventos de conversão do seu site.
        </li>
        <li>
          <strong>Dados básicos do perfil</strong> (openid, e-mail e perfil): seu nome e e-mail, apenas para
          identificar qual conta está conectada.
        </li>
      </ul>
      <p>Não lemos e-mails, arquivos, contatos, agenda nem qualquer outro dado da sua conta Google.</p>

      <h2>2. Para que usamos</h2>
      <p>
        Exclusivamente para exibir, no painel do próprio site, as métricas de desempenho e gerar alertas e relatórios
        de SEO/GEO. Não usamos esses dados para publicidade, não os vendemos e não os compartilhamos com terceiros.
      </p>

      <h2>3. Como armazenamos e protegemos</h2>
      <ul>
        <li>Os tokens de acesso ficam criptografados no nosso banco de dados (Supabase).</li>
        <li>As métricas são guardadas apenas para montar os gráficos e o histórico do painel.</li>
        <li>O acesso ao painel exige login, e cada cliente vê somente os seus sites.</li>
      </ul>

      <h2>4. Uso de dados do Google (Limited Use)</h2>
      <p>
        O uso e a transferência, para qualquer outro aplicativo, de informações recebidas das APIs do Google seguirão a{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
          Política de Dados do Usuário dos Serviços de API do Google
        </a>
        , inclusive os requisitos de Uso Limitado (Limited Use).
      </p>

      <h2>5. Seus direitos e como revogar o acesso</h2>
      <ul>
        <li>
          Você pode revogar o acesso a qualquer momento em{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            myaccount.google.com/permissions
          </a>
          , ou pedindo a desconexão no próprio Hub.
        </li>
        <li>
          Ao desconectar, apagamos os tokens. Você também pode pedir a exclusão das métricas armazenadas escrevendo
          para o e-mail abaixo; atendemos em até 15 dias.
        </li>
        <li>Você tem os direitos previstos na LGPD (Lei 13.709/2018): acesso, correção, exclusão e portabilidade.</li>
      </ul>

      <h2>6. Contato</h2>
      <p>
        Dúvidas ou pedidos sobre privacidade: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </LegalLayout>
  );
}
