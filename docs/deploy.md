# Publicar o PetGuardian

O site roda em um servidor Linux, com Docker. Depois da primeira vez, cada versao nova vai para o ar por um botao no GitHub.

Nunca coloque senhas ou chaves no Git, em mensagens ou em prints. Elas ficam so em `deploy/.env`, no servidor, e nos segredos do GitHub.

## 1. Contratar

- **Dominio:** por exemplo no [Registro.br](https://registro.br).
- **Servidor (VPS):** Ubuntu LTS, 2 CPUs, 4 GB de memoria ou mais e 40 GB de disco, de preferencia em Sao Paulo. Confira o preco da renovacao.
- **Armazenamento compativel com S3**, em outra empresa, para as copias de seguranca. Crie um espaco privado so para isso, com uma chave que so acesse esse espaco. Nao guarde outros arquivos nele: o que passar de 14 dias e apagado.

## 2. Dominio

No painel do dominio, crie um registro `A` com o IP do servidor. Se o servidor tiver IPv6, crie tambem um `AAAA`. O HTTPS so funciona depois que o endereco apontar para o servidor.

## 3. Servicos

- **Resend:** adicione o dominio e crie os registros de DNS que ele pedir. Depois crie uma chave que so envia e-mails. O plano gratuito limita os envios por dia, e cada cadastro envia pelo menos um.
- **Google:** crie um projeto e um cliente OAuth **so de producao**, do tipo Aplicativo da Web, com `https://SEU_DOMINIO` em **Origens JavaScript autorizadas**. Na tela de consentimento, informe a pagina inicial, `https://SEU_DOMINIO/privacy` e `https://SEU_DOMINIO/terms`, e publique o app. Sem o ID, o site funciona e so esconde o botao do Google.

## 4. Preparar o servidor

Entre como administrador e rode, uma vez:

```bash
apt update && apt upgrade -y && apt install -y git curl unattended-upgrades
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

useradd --create-home --shell /bin/bash --groups docker deploy
git clone https://github.com/devmaycry-code/pet-guardian.git /opt/petguardian
chown -R deploy:deploy /opt/petguardian
```

Depois, como o usuario `deploy` (`su - deploy`):

```bash
cd /opt/petguardian
bash deploy/new-env.sh
nano deploy/.env
```

O `new-env.sh` gera as chaves. Preencha o dominio, o responsavel, o e-mail de contato, o Resend, o Google e a copia de seguranca. **Guarde uma copia do `deploy/.env` em um gerenciador de senhas:** ele nao entra na copia de seguranca.

## 5. Ligar o GitHub ao servidor

No servidor, como `deploy`, crie uma chave que so consegue publicar:

```bash
mkdir -p ~/.ssh && chmod 700 ~/.ssh
ssh-keygen -t ed25519 -N '' -C github -f ~/github-key
echo "command=\"bash /opt/petguardian/deploy/update.sh\",restrict $(cat ~/github-key.pub)" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

No GitHub, em **Settings > Environments**, crie `production` e adicione os segredos:

| Segredo | Valor |
|---|---|
| `DEPLOY_SSH_KEY` | o conteudo de `~/github-key`, inteiro |
| `DEPLOY_KNOWN_HOSTS` | a saida de `ssh-keyscan -t ed25519 SEU_DOMINIO` |
| `DEPLOY_TARGET` | `deploy@SEU_DOMINIO` |

Depois apague a chave do servidor: `rm ~/github-key ~/github-key.pub`. Em **Deployment branches**, permita so a `main`.

## 6. Publicar

No GitHub: **Actions > Deploy > Run workflow**, na `main`. Ele testa, monta as imagens, copia o banco, atualiza e confere se o site responde. Se nao responder, volta para a versao anterior.

Na primeira vez, se o servidor nao conseguir baixar as imagens, abra **Packages** no GitHub e deixe os pacotes `api`, `web` e `backup` publicos. Eles so tem o codigo, que ja e aberto.

## 7. Primeiro administrador

Crie sua conta pelo site e confirme o e-mail. Depois, no servidor:

```bash
cd /opt/petguardian/deploy
TAG=$(cat .version) docker compose exec api php artisan admin:promote seu@email
```

Entre de novo e abra `/admin`. As contas de teste com a senha `password` nao existem em producao: o seed se recusa a rodar.

## 8. Conferir

- `https://SEU_DOMINIO` abre com o cadeado, e `http://` leva para ele.
- O e-mail de confirmacao chega, e o botao funciona no celular.
- O login com Google funciona.
- Em **Minha conta**, ligue os avisos no celular e receba uma mensagem. No iPhone, adicione o site a tela de inicio antes.
- Os termos e a politica mostram o responsavel e o contato. **Um advogado precisa revisar os dois textos**, inclusive a regra para menores de idade e a guarda de registros de acesso (Marco Civil da Internet), que hoje o site nao faz.

## Copias de seguranca

Todo dia, as 3h15, o banco e as fotos sao copiados no servidor e no armazenamento externo, por 14 dias. Cada publicacao tambem faz uma copia antes.

```bash
bash deploy/restore.sh                  # lista as copias
bash deploy/restore.sh 20270115-031500  # volta os dados para essa copia
```

Uma copia que so esta no armazenamento externo tambem pode ser usada, pelo nome. Teste uma restauracao de vez em quando. Com `BACKUP_PING_URL`, um monitor externo avisa se a copia de um dia faltar.

Para mudar de servidor: refaca os passos 2 e 4 com o mesmo `deploy/.env`, os passos 5 e 6 e restaure a ultima copia.

## Dia a dia

Dentro de `deploy/`, com `export TAG=$(cat .version)`:

```bash
docker compose ps                  # situacao
docker compose logs --tail 100 api # erros da API
docker compose up -d               # aplica mudancas do .env
```

- Para publicar sem o GitHub, com imagens ja montadas: `bash deploy/update.sh COMMIT`.
- Um monitor externo gratuito em `https://SEU_DOMINIO/api/pets` avisa se o site cair.
- Trocar de dominio exige atualizar o endereco das fotos ja salvas no banco.
