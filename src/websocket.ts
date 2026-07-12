import { WebSocketServer, WebSocket } from 'ws';
import { appendFileSync, existsSync, readFileSync } from 'fs';
import { join } from 'path';

try {
  process.loadEnvFile();
} catch {
  console.warn('[WebSocket] Nenhum .env encontrado — usando senha de controle padrão.');
}

const SENHA_CONTROLE = process.env.CONTROL_PASSWORD || 'trocar123';

if (!process.env.CONTROL_PASSWORD) {
  console.warn(`[WebSocket] CONTROL_PASSWORD não definido no .env. Usando senha padrão insegura: "${SENHA_CONTROLE}"`);
}

interface EstadoPainel {
  titulo: string;
  subtitulo: string;
  proxima: number;
  atual: number | null;
  historico: number[];
  permitirControleTelao: boolean;
  ultimaChamada: number;
}

interface MensagemCliente {
  type: 'GET_INITIAL_STATE' | 'CHAMAR_PROXIMA' | 'RECHAMAR' | 'RESETAR' | 'CONFIGURAR' | 'AUTENTICAR' | 'OBTER_LOG';
  payload?: Partial<EstadoPainel> & { senha?: string };
}

// Log de auditoria: cada linha é um evento em JSON, gravado em disco pra sobreviver
// a reinícios do servidor. Serve pra provar depois do evento o que foi chamado,
// rechamado, resetado ou reconfigurado — e quando.
const CAMINHO_LOG = join(process.cwd(), 'auditoria.log');

interface EventoAuditoria {
  timestamp: string;
  tipo: 'CHAMAR_PROXIMA' | 'RECHAMAR' | 'RESETAR' | 'CONFIGURAR' | 'AUTENTICACAO_FALHOU';
  detalhes?: Record<string, unknown>;
}

const registrarEvento = (tipo: EventoAuditoria['tipo'], detalhes?: Record<string, unknown>): void => {
  const evento: EventoAuditoria = { timestamp: new Date().toISOString(), tipo, detalhes };
  try {
    appendFileSync(CAMINHO_LOG, JSON.stringify(evento) + '\n');
  } catch (error) {
    console.error('[WebSocket] Erro ao gravar log de auditoria:', error);
  }
};

const lerLog = (): EventoAuditoria[] => {
  if (!existsSync(CAMINHO_LOG)) return [];
  try {
    return readFileSync(CAMINHO_LOG, 'utf-8')
      .split('\n')
      .filter((linha) => linha.trim().length > 0)
      .map((linha) => JSON.parse(linha));
  } catch (error) {
    console.error('[WebSocket] Erro ao ler log de auditoria:', error);
    return [];
  }
};

const PORTA = 8080;
const wss = new WebSocketServer({ port: PORTA });

const conexoesAutenticadas = new WeakSet<WebSocket>();

let estadoGlobal: EstadoPainel = {
  titulo: 'Campanha Desbravadores',
  subtitulo: 'Campori',
  proxima: 1,
  atual: null,
  historico: [],
  permitirControleTelao: true,
  ultimaChamada: 0
};

const broadcastEstado = (): void => {
  const payload = JSON.stringify({
    type: 'ESTADO_ATUALIZADO',
    data: estadoGlobal
  });

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
};

console.log(`[WebSocket] Servidor rodando na porta ${PORTA}`);

wss.on('connection', (ws: WebSocket) => {
  console.log('[WebSocket] Nova conexão estabelecida (Painel ou Celular).');

  ws.on('message', (rawMessage: string) => {
    try {
      const mensagem: MensagemCliente = JSON.parse(rawMessage);

      // Ações que alteram o estado do painel exigem autenticação prévia via AUTENTICAR.
      const acoesProtegidas: MensagemCliente['type'][] = ['CHAMAR_PROXIMA', 'RECHAMAR', 'RESETAR', 'CONFIGURAR', 'OBTER_LOG'];
      if (acoesProtegidas.includes(mensagem.type) && !conexoesAutenticadas.has(ws)) {
        ws.send(JSON.stringify({ type: 'ERRO_AUTENTICACAO', mensagem: 'Não autenticado.' }));
        return;
      }

      switch (mensagem.type) {
        case 'GET_INITIAL_STATE':
          ws.send(JSON.stringify({ type: 'ESTADO_ATUALIZADO', data: estadoGlobal }));
          break;

        case 'AUTENTICAR': {
          if (mensagem.payload?.senha === SENHA_CONTROLE) {
            conexoesAutenticadas.add(ws);
            ws.send(JSON.stringify({ type: 'AUTENTICADO' }));
            console.log('[WebSocket] Conexão autenticada com sucesso.');
          } else {
            ws.send(JSON.stringify({ type: 'ERRO_AUTENTICACAO', mensagem: 'Senha incorreta.' }));
            console.warn('[WebSocket] Tentativa de autenticação com senha incorreta.');
            registrarEvento('AUTENTICACAO_FALHOU');
          }
          break;
        }

        case 'OBTER_LOG':
          ws.send(JSON.stringify({ type: 'LOG', data: lerLog() }));
          break;

        case 'CHAMAR_PROXIMA': {
          const chamadaAtual = estadoGlobal.proxima;
          const novoHistorico = estadoGlobal.atual !== null
            ? [estadoGlobal.atual, ...estadoGlobal.historico.slice(0, 3)]
            : estadoGlobal.historico;

          estadoGlobal = {
            ...estadoGlobal,
            atual: chamadaAtual,
            proxima: chamadaAtual + 1,
            historico: novoHistorico,
            ultimaChamada: Date.now()
          };

          console.log(`[WebSocket] Senha chamada: ${chamadaAtual}. Próxima: ${estadoGlobal.proxima}`);
          registrarEvento('CHAMAR_PROXIMA', { senha: chamadaAtual });
          broadcastEstado();
          break;
        }

        case 'RECHAMAR': {
          if (estadoGlobal.atual === null) break;

          estadoGlobal = {
            ...estadoGlobal,
            ultimaChamada: Date.now()
          };

          console.log(`[WebSocket] Senha rechamada: ${estadoGlobal.atual}`);
          registrarEvento('RECHAMAR', { senha: estadoGlobal.atual });
          broadcastEstado();
          break;
        }

        case 'RESETAR':
          registrarEvento('RESETAR', {
            proximaAntes: estadoGlobal.proxima,
            atualAntes: estadoGlobal.atual,
            historicoAntes: estadoGlobal.historico
          });

          estadoGlobal = {
            ...estadoGlobal,
            atual: null,
            proxima: 1,
            historico: [],
            ultimaChamada: 0
          };
          console.log('[WebSocket] Painel resetado para o estado inicial.');
          broadcastEstado();
          break;

        case 'CONFIGURAR':
          if (mensagem.payload) {
            const antes = {
              titulo: estadoGlobal.titulo,
              subtitulo: estadoGlobal.subtitulo,
              proxima: estadoGlobal.proxima,
              permitirControleTelao: estadoGlobal.permitirControleTelao
            };

            estadoGlobal = {
              ...estadoGlobal,
              titulo: mensagem.payload.titulo?.trim() || estadoGlobal.titulo,
              subtitulo: mensagem.payload.subtitulo?.trim() || estadoGlobal.subtitulo,
              proxima: Math.max(1, mensagem.payload.proxima ?? estadoGlobal.proxima),
              permitirControleTelao: mensagem.payload.permitirControleTelao ?? estadoGlobal.permitirControleTelao
            };

            console.log('[WebSocket] Configurações atualizadas:', estadoGlobal);
            registrarEvento('CONFIGURAR', {
              antes,
              depois: {
                titulo: estadoGlobal.titulo,
                subtitulo: estadoGlobal.subtitulo,
                proxima: estadoGlobal.proxima,
                permitirControleTelao: estadoGlobal.permitirControleTelao
              }
            });
            broadcastEstado();
          }
          break;

        default:
          console.warn(`[WebSocket] Tipo de mensagem desconhecido: ${mensagem.type}`);
      }
    } catch (error) {
      console.error('[WebSocket] Erro ao processar mensagem recebida:', error);
    }
  });

  ws.on('close', () => {
    console.log('[WebSocket] Conexão fechada.');
  });
});
