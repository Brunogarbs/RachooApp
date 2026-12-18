/* global __CONTATO_EMAIL__ */
import { useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import BarraTopo from "../components/BarraTopo";

const ATUALIZADO = "18 de dezembro de 2026";
const CONTATO = __CONTATO_EMAIL__;

function Contato() {
  return CONTATO ? <a href={`mailto:${CONTATO}`}>{CONTATO}</a> : <>o email de contato do Rachoo App</>;
}

function PaginaLegal({ titulo, children }) {
  const { user } = useContext(AuthContext);
  return (
    <>
      <BarraTopo voltar={user ? "/conta" : "/login"} rotuloVoltar={user ? "Conta" : "Entrar"} />
      <main className="pagina legal">
        <h1 className="titulo-pagina">{titulo}</h1>
        <p className="suave pequeno">Atualizado em {ATUALIZADO}</p>
        {children}
        <p className="legal-rodape suave pequeno">
          Veja também: <Link to="/termos">Termos de uso</Link> · <Link to="/privacidade">Política de privacidade</Link>
        </p>
      </main>
    </>
  );
}

export function Privacidade() {
  return (
    <PaginaLegal titulo="Política de privacidade">
      <p>
        O Rachoo App ajuda grupos a dividir gastos e acertar as contas pelo PIX. Esta política explica, em linguagem
        direta, quais dados guardamos, para quê, com quem eles ficam e como você controla tudo isso, conforme a Lei
        Geral de Proteção de Dados (Lei 13.709/2018, LGPD).
      </p>

      <h2>Dados que guardamos</h2>
      <ul>
        <li><strong>Conta:</strong> nome e email. A senha nunca é guardada como você digita, só uma versão embaralhada (hash) que não dá para reverter. Se você entra com o Google, guardamos o identificador da sua conta Google. Também guardamos quando você aceitou estes termos e declarou ter 18 anos ou mais.</li>
        <li><strong>Eventos:</strong> nome, descrição e foto do evento; nomes (e emails, quando informados) das pessoas; gastos, divisões, categorias, pagamentos e comprovantes anexados.</li>
        <li><strong>Chave PIX:</strong> a que você (ou quem organiza o evento) cadastrar, para que quem te deve saiba para onde pagar.</li>
        <li><strong>Histórico:</strong> quem lançou, editou ou excluiu gastos e pagamentos, quem trocou chave PIX, e quando.</li>
        <li><strong>Notificações:</strong> se você ligar, o endereço que o serviço de notificações do seu navegador cria para o aparelho.</li>
        <li><strong>Dados técnicos:</strong> endereço IP e registros de acesso, usados para segurança (por exemplo, limitar tentativas de senha), e relatórios de erro sem senha, token ou conteúdo do que você digitou.</li>
      </ul>

      <h2>Para que usamos</h2>
      <ul>
        <li>Fazer o app funcionar: calcular quem paga quem, mostrar o evento para quem participa, gerar o PIX com o valor certo (execução do serviço que você pediu).</li>
        <li>Mandar os emails do próprio app: confirmação de conta, convite, lembrete de pagamento e redefinição de senha.</li>
        <li>Proteger você e o grupo: histórico de alterações, aviso quando trocam sua chave PIX, limites contra abuso (legítimo interesse e prevenção a fraudes).</li>
        <li>Encontrar e corrigir erros.</li>
      </ul>
      <p>Não vendemos seus dados, não usamos para publicidade e não fazemos perfil de consumo.</p>

      <h2>Quem vê o quê</h2>
      <p>
        As pessoas do mesmo evento veem os nomes, gastos, pagamentos, comprovantes, chaves PIX e o histórico daquele
        evento. Ninguém de fora do evento vê nada. Quem você adiciona pelo email recebe um convite.
      </p>

      <h2>Onde os dados ficam</h2>
      <p>Usamos empresas que processam dados em nosso nome, só para o que o app precisa:</p>
      <ul>
        <li>Vercel: hospedagem do site e envio dos emails.</li>
        <li>Render: servidor da API.</li>
        <li>Neon: banco de dados.</li>
        <li>Google: login com Google e serviço de email (Gmail).</li>
        <li>Google, Apple, Mozilla e Microsoft: entrega das notificações, conforme o seu navegador.</li>
        <li>Sentry: relatórios de erro, sem dados pessoais.</li>
      </ul>
      <p>
        Alguns desses servidores ficam fora do Brasil. A transferência é feita para cumprir o serviço que você
        contratou, com empresas que adotam medidas de segurança compatíveis com a LGPD.
      </p>

      <h2>Por quanto tempo</h2>
      <p>
        Enquanto sua conta existir. Ao excluir a conta, apagamos seus dados de acesso e os eventos que você organiza,
        com gastos, pagamentos e comprovantes. Nos eventos de outras pessoas, seu nome continua como participante
        (sem ligação com a conta) para não desfazer a conta do grupo. Registros técnicos são mantidos por pouco tempo,
        e o que a lei exigir, pelo prazo legal.
      </p>

      <h2>Seus direitos</h2>
      <p>Pela LGPD, você pode, a qualquer momento:</p>
      <ul>
        <li><strong>Ver e levar seus dados:</strong> em Conta &gt; Baixar meus dados, você recebe um arquivo com os dados da sua conta: seus eventos, sua parte nos gastos, seus pagamentos e sua chave PIX. Dados de outras pessoas dos eventos (nomes, emails, chaves PIX) não entram, porque não são seus.</li>
        <li><strong>Corrigir:</strong> mude nome e PIX em Conta e em Meus dados de cada evento.</li>
        <li><strong>Apagar:</strong> em Conta &gt; Excluir minha conta.</li>
        <li><strong>Desligar notificações:</strong> em Conta, a qualquer hora.</li>
        <li>Pedir informações sobre o uso dos seus dados ou fazer qualquer outro pedido pelo <Contato />. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</li>
      </ul>

      <h2>Segurança</h2>
      <p>
        Conexões sempre criptografadas (HTTPS), senhas com hash, sessões que você pode encerrar em todos os
        aparelhos, limite de tentativas e verificação de email. Nenhum sistema é infalível; se houver um incidente
        que traga risco a você, avisaremos.
      </p>

      <h2>Idade</h2>
      <p>
        O Rachoo App é só para maiores de 18 anos. No cadastro, você declara ter 18 anos ou mais. Não pedimos data de
        nascimento para não coletar mais dados do que o necessário. Se soubermos de uma conta de menor de idade, ela
        será encerrada e os dados, apagados.
      </p>

      <h2>Mudanças</h2>
      <p>Se esta política mudar de forma importante, avisaremos no app antes de valer.</p>

      <h2>Contato</h2>
      <p>Dúvidas e pedidos sobre seus dados: <Contato />.</p>
    </PaginaLegal>
  );
}

export function Termos() {
  return (
    <PaginaLegal titulo="Termos de uso">
      <p>Ao criar uma conta ou usar o Rachoo App, você concorda com estes termos. Leia com atenção: são curtos.</p>

      <h2>O que o Rachoo App é (e o que não é)</h2>
      <p>
        O Rachoo App é uma ferramenta para organizar e dividir gastos entre pessoas. <strong>Ele não é banco nem
        instituição de pagamento e não movimenta dinheiro.</strong> Os PIX são feitos por você, no app do seu banco.
        Marcar um pagamento no Rachoo App é só um registro para o grupo.
      </p>

      <h2>Sua conta</h2>
      <ul>
        <li>Você precisa ter 18 anos ou mais.</li>
        <li>Use dados verdadeiros e um email seu.</li>
        <li>Guarde sua senha. Se desconfiar de algo, troque a senha e use "Sair de todos os aparelhos".</li>
        <li>Você responde pelo que é feito com a sua conta.</li>
      </ul>

      <h2>Uso correto</h2>
      <p>Não é permitido usar o Rachoo App para:</p>
      <ul>
        <li>enganar pessoas, cobrar valores indevidos ou trocar chaves PIX para desviar pagamentos;</li>
        <li>cadastrar dados de outras pessoas sem que elas saibam ou concordem;</li>
        <li>mandar convites ou lembretes em massa, spam ou conteúdo ilegal;</li>
        <li>tentar invadir, sobrecarregar ou burlar a segurança do serviço.</li>
      </ul>

      <h2>O que você lança</h2>
      <p>
        Você é responsável pelos gastos, comprovantes, nomes e chaves PIX que cadastra. <strong>Antes de pagar,
        confira a chave PIX, o nome de quem recebe e o valor no app do banco.</strong> O histórico do evento mostra
        quem alterou cada coisa, mas o Rachoo App não garante que as pessoas do grupo paguem o que devem.
      </p>

      <h2>Cálculos</h2>
      <p>
        A divisão e o acerto são calculados automaticamente a partir do que foi lançado, com arredondamento em
        centavos. Confira se os gastos estão certos; correções feitas no app refazem as contas na hora.
      </p>

      <h2>Disponibilidade e mudanças</h2>
      <p>
        O Rachoo App é oferecido como está e pode ficar fora do ar às vezes, para manutenção ou por falhas. Podemos
        melhorar, mudar ou encerrar funções. Se um dia houver recursos pagos, eles serão opcionais, avisados antes e
        só cobrados se você aceitar.
      </p>

      <h2>Responsabilidade</h2>
      <p>
        Não respondemos por acordos entre as pessoas do grupo nem por pagamentos feitos para chaves erradas
        informadas por usuários. Nada nestes termos limita os direitos que você tem pelo Código de Defesa do
        Consumidor.
      </p>

      <h2>Encerramento</h2>
      <p>
        Você pode excluir sua conta quando quiser, em Conta. Podemos suspender contas que violem estes termos,
        principalmente em caso de fraude.
      </p>

      <h2>Privacidade</h2>
      <p>O uso dos seus dados está explicado na <Link to="/privacidade">Política de privacidade</Link>.</p>

      <h2>Lei aplicável</h2>
      <p>Valem as leis brasileiras. Fica eleito o foro do seu domicílio.</p>

      <h2>Contato</h2>
      <p>Dúvidas sobre estes termos: <Contato />.</p>
    </PaginaLegal>
  );
}
