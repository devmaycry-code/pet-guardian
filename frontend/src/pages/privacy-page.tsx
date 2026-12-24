import { Link } from 'react-router-dom';
import { LegalContact, TextPage } from '../components/layout/text-page';

export function PrivacyPage() {
  return (
    <TextPage title="Política de privacidade" updated="24 de dezembro de 2026">
      <p>
        Esta página explica quais dados o PetGuardian guarda, para que servem e
        como você decide sobre eles, conforme a Lei Geral de Proteção de Dados
        (LGPD).
      </p>
      <LegalContact />

      <h2>O que guardamos</h2>
      <ul>
        <li>
          <strong>Sua conta:</strong> nome, e-mail, senha em formato que não dá
          para ler e, se você informar, cidade e estado. Quem entra pelo Google
          tem também o código que identifica a conta Google.
        </li>
        <li>
          <strong>ONGs e lares temporários:</strong> descrição, cidade, estado e
          capacidade do lar. Telefone e CNPJ são opcionais e só a equipe vê.
        </li>
        <li>
          <strong>O que você publica:</strong> perfis e fotos de pets,
          novidades, comentários, pedidos de ajuda, curtidas e pets que você
          segue.
        </li>
        <li>
          <strong>Conversas:</strong> as mensagens entre quem oferece ajuda e
          quem cuida do pet.
        </li>
        <li>
          <strong>Denúncias:</strong> o motivo, a descrição e uma cópia do que
          foi denunciado.
        </li>
        <li>
          <strong>Avisos no aparelho, se você ligar:</strong> o endereço de
          entrega criado pelo navegador.
        </li>
        <li>
          <strong>Endereço de rede (IP):</strong> usado por instantes para
          impedir excesso de tentativas de acesso.
        </li>
      </ul>

      <h2>Para que usamos</h2>
      <p>
        Para o site funcionar como você pediu, enviar os e-mails da conta e os
        avisos que você escolheu, analisar denúncias e impedir abusos. Não
        vendemos dados, não mostramos anúncios e não usamos cookies de
        rastreamento. O navegador guarda a sua entrada na conta, algumas
        preferências e uma cópia dos pets e das novidades, para o site abrir
        mais rápido.
      </p>

      <h2>O que outras pessoas veem</h2>
      <ul>
        <li>
          Os perfis de pets, as novidades e os comentários são públicos. As
          pessoas aparecem pelo primeiro nome, e as ONGs, pelo nome da
          organização.
        </li>
        <li>Seu e-mail nunca é mostrado a outras pessoas do site.</li>
        <li>
          A equipe vê os dados da conta para cuidar do site. Ela só lê uma
          conversa quando alguém denuncia, e recebe apenas a cópia das últimas
          50 mensagens.
        </li>
      </ul>

      <h2>Com quem compartilhamos</h2>
      <p>
        Só com os serviços que fazem o site funcionar. Alguns ficam fora do
        Brasil.
      </p>
      <ul>
        <li>
          A empresa que hospeda o site e a que guarda as cópias de segurança.
        </li>
        <li>O Resend, que entrega os e-mails.</li>
        <li>
          O Google, se você entrar com a conta Google, e para carregar as fontes
          de letra do site.
        </li>
        <li>
          O serviço de avisos do seu navegador (Google, Apple, Mozilla ou
          Microsoft), se você ligar os avisos. O conteúdo vai cifrado e não
          inclui o texto das mensagens.
        </li>
        <li>Autoridades, quando a lei obrigar.</li>
      </ul>

      <h2>Por quanto tempo</h2>
      <p>
        Enquanto sua conta existir. Notificações lidas são apagadas depois de 90
        dias. As cópias de segurança são apagadas depois de 14 dias.
      </p>

      <h2>Seus direitos</h2>
      <p>
        Você pode pedir para ver, corrigir ou receber uma cópia dos seus dados,
        tirar dúvidas sobre o uso deles e reclamar à Autoridade Nacional de
        Proteção de Dados (ANPD). Escreva para o contato acima.
      </p>
      <p>
        Para excluir a conta, use{' '}
        <Link className="link" to="/account">
          Minha conta
        </Link>
        . Tudo sai do site na hora, inclusive os pets que você cuida e as suas
        conversas, e das cópias de segurança em até 14 dias. Se houver uma
        denúncia sobre algo que você escreveu, a cópia desse texto fica com a
        equipe para proteger as outras pessoas.
      </p>

      <h2>Menores de idade</h2>
      <p>O PetGuardian é para pessoas com 18 anos ou mais.</p>

      <h2>Mudanças</h2>
      <p>
        Se esta política mudar, a data no início da página muda junto. Mudanças
        importantes serão avisadas no site ou por e-mail.
      </p>
    </TextPage>
  );
}
