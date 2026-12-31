import type { Metadata } from "next";
import { LegalLayout, SUPPORT_EMAIL } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Política de Privacidade — Moura Content Hub",
  description: "Como o Moura Content Hub usa os dados do Google e os contatos enviados pelos formulários dos sites que acompanha.",
};

export default function PrivacidadePage() {
  return (
    <LegalLayout title="Política de Privacidade">
      <p>
        O <strong>Moura Content Hub</strong> (hub.rafaelmoura.net) é um painel de monitoramento de SEO e GEO operado
        por Rafael Moura (Moura Digital). Esta página explica quais dados acessamos quando você conecta sua conta
        Google, para que servem e como você pode removê-los.
      </p>
      <p>
        Você preencheu o formulário de um site que acompanhamos? Vá direto para <a href="#leads">o item 8</a>.
      </p>

      <h2>1. Dados do Google que acessamos</h2>
      <p>Ao conectar sua conta Google, você autoriza acesso <strong>somente leitura</strong> a:</p>
      <ul>
        <li>
          <strong>Google Analytics 4</strong> (escopo analytics.readonly): os nomes das suas contas e propriedades,
          sessões, origens de tráfego (inclusive visitas vindas de inteligências artificiais), páginas de entrada e
          eventos de contato.
        </li>
        <li>
          <strong>Google Search Console</strong> (escopo webmasters.readonly): a lista dos seus sites, consultas,
          páginas, cliques, impressões, posição e aparência na busca.
        </li>
        <li>
          <strong>Dados básicos do perfil</strong> (openid, e-mail e perfil): seu nome e e-mail, apenas para
          identificar qual conta está conectada.
        </li>
      </ul>
      <p>Não lemos e-mails, arquivos, contatos, agenda nem qualquer outro dado da sua conta Google.</p>

      <h2>2. Para que usamos e quem vê</h2>
      <p>
        Usamos os dados do Google exclusivamente para exibir as métricas de desempenho do seu site no painel e gerar alertas, relatórios e
        recomendações de SEO/GEO.
      </p>
      <p>
        Ao conectar sua conta, você concorda que a equipe da Moura Digital veja esses números para prestar o serviço
        de SEO/GEO contratado. Além dela, só vê os números quem tem acesso ao seu site no painel.
      </p>

      <h2>3. Compartilhamento</h2>
      <p>
        Não vendemos seus dados nem os usamos em publicidade. Eles passam apenas por fornecedores que fazem o Hub
        funcionar: <strong>Supabase</strong> (banco de dados) e <strong>Hostinger</strong> (hospedagem). Fora isso, só
        seriam entregues por exigência legal.
      </p>

      <h2>4. Como armazenamos e protegemos</h2>
      <ul>
        <li>A comunicação com o Hub é criptografada (HTTPS).</li>
        <li>Os tokens de acesso ao Google ficam criptografados no banco de dados (AES-256-GCM).</li>
        <li>As métricas são guardadas apenas para montar os gráficos e o histórico do painel.</li>
        <li>O acesso ao painel exige login, e cada cliente vê somente os seus sites.</li>
      </ul>

      <h2>5. Por quanto tempo guardamos e como apagamos</h2>
      <p>
        Estes prazos valem para os dados do Google. Os contatos enviados por formulário têm prazo próprio, no{" "}
        <a href="#leads">item 8</a>.
      </p>
      <ul>
        <li>Guardamos suas métricas enquanto o seu contrato estiver ativo e a conta Google estiver conectada.</li>
        <li>Ao desconectar a conta Google, apagamos os tokens de acesso na hora.</li>
        <li>
          Depois que você desconecta ou encerra o contrato, apagamos as métricas em <strong>até 90 dias</strong>. Se
          você reconectar dentro desse prazo, o histórico é mantido.
        </li>
        <li>
          Você pode pedir a exclusão antes disso escrevendo para{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Atendemos em <strong>até 15 dias</strong>.
        </li>
      </ul>

      <h2>6. Inteligência artificial</h2>
      <p>
        Não usamos dados das APIs do Google para desenvolver ou treinar modelos de inteligência artificial, e não os
        enviamos a assistentes de IA.
      </p>

      <h2>7. Uso de dados do Google (Uso Limitado)</h2>
      <p>
        O uso e a transferência, para qualquer outro aplicativo, de informações recebidas das APIs do Google seguirão a{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
          Política de Dados do Usuário dos Serviços de API do Google
        </a>
        , inclusive os requisitos de Uso Limitado (Limited Use).
      </p>
      <p lang="en">
        Moura Content Hub&apos;s use and transfer to any other app of information received from Google APIs will adhere
        to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>

      <h2 id="leads" className="scroll-mt-6">8. Contatos enviados pelos formulários dos sites</h2>
      <p>
        O Hub pode registrar quem procurou um site que acompanhamos, para que ninguém fique sem resposta. O registro
        começa desligado e é ligado site por site.
      </p>
      <p>
        <strong>De onde vem.</strong> Do formulário do site, por um plugin nosso (Moura Conector), ou de uma anotação
        feita à mão quando a pessoa chega por WhatsApp, telefone, indicação ou outro caminho.
      </p>
      <p>
        <strong>O que guardamos.</strong> Cada site usa um destes dois modos:
      </p>
      <ul>
        <li>
          <strong>Mínimo:</strong> nome, telefone, e-mail, por onde a pessoa chegou, a etapa do atendimento, as datas e
          se o e-mail do formulário falhou. A mensagem não entra no Hub. Sites de saúde usam só este modo.
        </li>
        <li>
          <strong>Completo:</strong> tudo do mínimo, mais a empresa, a mensagem, a página de onde o formulário foi
          enviado e anotações do atendimento.
        </li>
      </ul>
      <p>
        <strong>Quem vê.</strong> No painel, só o administrador do Hub. Não vendemos esses contatos, não os usamos em
        publicidade e não os enviamos a assistentes de IA. O Hub não manda mensagens sozinho para essas pessoas.
      </p>
      <p>
        <strong>Antes de chegar ao Hub.</strong> Os dados esperam no próprio site até o Hub confirmar que recebeu, por no
        máximo 30 dias. O e-mail que o formulário já enviava ao responsável pelo site continua igual e não faz parte do
        Hub.
      </p>
      <p>
        <strong>Por quanto tempo.</strong> Depois de <strong>12 meses</strong> sem mudança no registro, o Hub apaga
        sozinho os dados pessoais. Ficam só a origem, a etapa, as datas e se o e-mail do formulário falhou, para a
        contagem.
      </p>
      <p>
        <strong>Como pedir para apagar antes.</strong> Escreva para{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> dizendo qual foi o site e o telefone ou e-mail usado no
        formulário. Apagamos o registro inteiro do Hub em <strong>até 15 dias</strong>. As mensagens que ficaram no
        e-mail ou no WhatsApp do site precisam ser pedidas ao responsável por ele.
      </p>

      <h2>9. Seus direitos e como revogar o acesso</h2>
      <ul>
        <li>
          Você pode revogar o acesso ao Google a qualquer momento em{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            myaccount.google.com/permissions
          </a>
          , ou desconectando no próprio Hub.
        </li>
        <li>Você tem os direitos previstos na LGPD (Lei 13.709/2018): acesso, correção, exclusão e portabilidade.</li>
      </ul>

      <h2>10. Mudanças nesta política</h2>
      <p>Se mudarmos a forma de usar seus dados, avisaremos por e-mail antes.</p>

      <h2>11. Contato</h2>
      <p>
        Dúvidas ou pedidos sobre privacidade: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </LegalLayout>
  );
}
