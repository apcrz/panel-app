# Painel Desbravadores

Painel de chamada de senhas construído para a venda de pizza dos Desbravadores
(Campori). Exibe a senha atual em um telão, permite chamar a próxima senha
remotamente pelo celular, e permite que quem está na fila acompanhe o
andamento sem depender da visão direta da TV.

Desenvolvido por Allan Possani.

## Propósito

Em uma venda de pizza (ou qualquer fila com senha), alguém precisa anunciar o
número atual, e quem já comprou fica aguardando escutar o seu. Este painel
organiza esse processo:

- Número em destaque em uma TV, com anúncio por voz automático ("Senha número
  dez") a cada nova chamada.
- Histórico das últimas senhas chamadas, para quem chegou atrasado se
  situar.
- Controle remoto pelo celular, sem necessidade de operar o notebook ligado
  à TV.
- Recurso de "rechamar" a senha atual (repete o anúncio de voz e o destaque
  visual) para os casos em que a pessoa não comparece na hora.
- Registro de auditoria de todas as ações realizadas no painel, para eliminar
  qualquer dúvida sobre uma senha ter sido chamada, pulada ou alterada.

## Como funciona

O projeto é composto por duas partes que operam em conjunto:

1. **A aplicação Next.js** (`src/app`), com quatro telas:
   - `/` — o telão. Tela principal de exibição: número atual, histórico e
     anúncio por voz. A tecla **Enter** chama a próxima senha diretamente no
     notebook ligado à TV (esse atalho pode ser desativado nas
     configurações). Os botões de resetar e configurar permanecem
     disponíveis nessa tela, mas exigem a senha de controle a cada abertura
     do respectivo modal — diferente do `/control`, aqui a autenticação não
     é mantida entre uma abertura e outra.
   - `/control` — o controle remoto, protegido por senha. Permite chamar a
     próxima senha, rechamar a atual, editar título/subtítulo/próxima senha
     e resetar o painel. A senha é solicitada uma única vez por sessão.
   - `/acompanhar` — tela pública, somente leitura, destinada ao celular de
     quem está na fila. Exibe a senha atual e o histórico, sem exigir
     autenticação.
   - `/auditoria` — histórico de eventos do painel, protegido pela mesma
     senha de controle. Ver seção [Auditoria](#auditoria).

2. **O servidor WebSocket** (`src/websocket.ts`), responsável por manter o
   estado do painel (título, senha atual, próxima senha, histórico) em
   memória e distribuí-lo em tempo real para todos os clientes conectados.
   É também o servidor quem valida a senha de controle antes de aceitar
   qualquer ação que altere o estado (chamar senha, rechamar, resetar ou
   configurar), e quem grava cada uma dessas ações no log de auditoria.

As duas partes se conectam automaticamente: o navegador descobre o endereço
do WebSocket a partir do próprio endereço usado para abrir a página — não há
IP fixo escrito em nenhum ponto do código.

## Auditoria

Todo evento que altera o estado do painel é registrado em disco pelo
servidor WebSocket, no arquivo `auditoria.log` (formato JSON Lines, um
evento por linha). São registrados:

- Cada chamada de senha (`CHAMAR_PROXIMA`) e cada rechamada (`RECHAMAR`).
- Cada reset do painel (`RESETAR`), com a senha em que o painel estava antes
  do reset.
- Cada alteração de configuração (`CONFIGURAR`), com os valores anteriores e
  posteriores — título, subtítulo, próxima senha e permissão do atalho Enter
  no telão.
- Cada tentativa de autenticação com senha incorreta
  (`AUTENTICACAO_FALHOU`), em qualquer uma das telas protegidas.

Esse registro existe para resolver duas situações. Primeiro, permitir
confirmar que uma senha foi de fato chamada, caso haja alguma contestação.
Segundo — e mais relevante — expor de forma explícita quando a "próxima
senha" é alterada manualmente e resulta em números pulados: nesse caso, o
registro indica exatamente quais senhas nunca chegaram a ser chamadas.

A tela `/auditoria` lista esse histórico em ordem cronológica reversa,
utilizando a mesma senha de controle do `/control` (a autenticação é
compartilhada entre as duas telas no mesmo navegador). O arquivo
`auditoria.log` não é versionado no git, por conter dados reais de eventos,
específicos de cada execução do painel.

## Por que isso não está hospedado em nenhum lugar

Este painel foi projetado para rede local, por decisão de arquitetura, não
por limitação:

- O celular de quem controla ou acompanha e o notebook ligado à TV precisam
  estar na **mesma rede wifi** do evento — é assim que eles se encontram,
  sem depender de conexão com a internet.
- O servidor WebSocket é um processo único, com estado mantido em memória.
  Isso é incompatível com plataformas serverless (como a Vercel): não existe
  processo de longa duração para hospedar essa conexão nesse tipo de
  ambiente.
- Não há motivo para este painel operar fora da rede local. É uma
  ferramenta para um evento físico, não um produto voltado à internet.

Caso seja necessário no futuro o acesso fora da rede do evento, o caminho
seria substituir o servidor WebSocket por um serviço de tempo real hospedado
(Pusher, Ably, Supabase Realtime etc.) e, a partir daí, hospedar o Next.js
em uma plataforma como a Vercel. No momento, isso não é necessário.

## Como executar

### No dia do evento (sem uso de terminal)

1. Dê duplo clique no atalho **"Painel Desbravadores"** (área de trabalho ou
   pasta do projeto), ou execute `./iniciar-painel.sh` diretamente na pasta
   do projeto.
2. Aguarde a janela exibir os três endereços prontos: o do telão (abre
   automaticamente em `localhost`), o do `/control` e o do `/acompanhar` —
   os dois últimos já com o IP da rede preenchido, para abrir diretamente
   no celular.
3. Não feche essa janela enquanto o painel estiver em uso. Para encerrar ao
   final do evento, feche a janela ou pressione `Ctrl+C`.

O script realiza o build do projeto automaticamente na primeira execução
(processo único, mais demorado) e libera as portas 3000/8080 automaticamente
caso tenham permanecido ocupadas por uma execução anterior.

### Execução manual (desenvolvimento)

Requer [pnpm](https://pnpm.io).

```bash
pnpm install

# sobe o Next.js e o WebSocket juntos, em modo desenvolvimento
pnpm pizza
```

Ou separadamente, em dois terminais:

```bash
pnpm dev      # Next.js em http://localhost:3000
pnpm socket   # servidor WebSocket na porta 8080
```

### Execução em produção (recomendado para o dia do evento)

```bash
pnpm build
pnpm start &
pnpm socket &
```

### Configuração

Crie um arquivo `.env` na raiz do projeto (veja `.env.example`) com a senha
utilizada para acessar o `/control`:

```
CONTROL_PASSWORD=troque-esta-senha
```

Sem essa variável, o servidor sobe com uma senha padrão insegura e emite um
aviso no terminal — substitua-a antes do evento.

## Licença

Distribuído sob a licença BSD 3-Clause. Veja [LICENSE](LICENSE) para o
texto completo.
