import { Link } from 'react-router-dom';
import { LegalContact, TextPage } from '../components/layout/text-page';

export function TermsPage() {
  return (
    <TextPage title="Termos de uso" updated="24 de dezembro de 2026">
      <p>
        Ao criar uma conta no PetGuardian, você concorda com estes termos e com
        a{' '}
        <Link className="link" to="/privacy">
          política de privacidade
        </Link>
        .
      </p>
      <LegalContact />

      <h2>O que é o PetGuardian</h2>
      <p>
        Uma rede social para acompanhar animais, contar a história deles e
        combinar ajuda. O site aproxima as pessoas, mas não participa do que
        elas combinam e não garante adoções, entregas ou atendimentos.
      </p>

      <h2>Sua conta</h2>
      <ul>
        <li>É preciso ter 18 anos ou mais e informar dados verdadeiros.</li>
        <li>Cuide da sua senha. O que for feito na sua conta é com você.</li>
        <li>
          Só represente uma ONG ou um lar temporário se isso for verdade. O selo
          de verificado mostra que a equipe analisou o perfil, mas não é uma
          garantia.
        </li>
      </ul>

      <h2>O que não pode</h2>
      <ul>
        <li>Pedir ou enviar dinheiro pelas conversas.</li>
        <li>Publicar pets falsos, golpes, ofensas, ameaças ou spam.</li>
        <li>Vender animais ou mostrar maus-tratos.</li>
        <li>
          Publicar dados pessoais, fotos ou textos de outros sem permissão.
        </li>
        <li>Tentar invadir, sobrecarregar ou copiar o site em massa.</li>
      </ul>

      <h2>Dinheiro</h2>
      <p>
        O PetGuardian não recebe nem repassa dinheiro. As vaquinhas ficam em
        sites de outras empresas, com as regras delas. Confira tudo antes de
        doar.
      </p>

      <h2>Encontros e entregas</h2>
      <p>
        Combine em lugar público e, se puder, vá com alguém. Em caso de
        maus-tratos ou crime, procure a polícia ou o órgão ambiental da sua
        região.
      </p>

      <h2>O que você publica</h2>
      <p>
        O conteúdo continua sendo seu. Você permite que o PetGuardian o mostre
        no site enquanto ele estiver publicado.
      </p>

      <h2>O que a equipe pode fazer</h2>
      <p>
        Quando algo descumpre estes termos, a equipe pode apagar o conteúdo,
        tirar um perfil do ar ou suspender comentários e conversas de uma conta.
        Para denunciar, use{' '}
        <Link className="link" to="/reports">
          Fazer uma denúncia
        </Link>
        . Se discordar de uma decisão, escreva para o contato acima.
      </p>

      <h2>Sair</h2>
      <p>
        Você pode excluir sua conta quando quiser, em{' '}
        <Link className="link" to="/account">
          Minha conta
        </Link>
        .
      </p>

      <h2>Mudanças e lei</h2>
      <p>
        O site e estes termos podem mudar, e a data no início da página mostra a
        última mudança. Vale a lei brasileira.
      </p>
    </TextPage>
  );
}
