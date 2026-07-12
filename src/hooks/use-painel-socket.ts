'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface EstadoPainel {
  titulo: string;
  subtitulo: string;
  proxima: number;
  atual: number | null;
  historico: number[];
  permitirControleTelao: boolean;
  ultimaChamada: number;
}

const ESTADO_INICIAL: EstadoPainel = {
  titulo: 'Campanha Desbravadores',
  subtitulo: 'Campori',
  proxima: 1,
  atual: null,
  historico: [],
  permitirControleTelao: true,
  ultimaChamada: 0
};

const RECONNECT_DELAY_MS = 2000;
const SENHA_STORAGE_KEY = 'painelSenha';

export type StatusAutenticacao = 'deslogado' | 'autenticando' | 'autenticado' | 'senha_incorreta';

export interface EventoAuditoria {
  timestamp: string;
  tipo: 'CHAMAR_PROXIMA' | 'RECHAMAR' | 'RESETAR' | 'CONFIGURAR' | 'AUTENTICACAO_FALHOU';
  detalhes?: Record<string, unknown>;
}

interface MensagemParaServidor {
  type: 'CHAMAR_PROXIMA' | 'RECHAMAR' | 'RESETAR' | 'CONFIGURAR' | 'OBTER_LOG';
  payload?: Partial<EstadoPainel>;
}

// Conecta ao servidor WebSocket do painel, mantém reconexão automática e
// re-autentica sozinho se já houver uma senha salva neste navegador.
export function usePainelSocket() {
  const [estado, setEstado] = useState<EstadoPainel>(ESTADO_INICIAL);
  const [pronto, setPronto] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [statusAutenticacao, setStatusAutenticacao] = useState<StatusAutenticacao>('deslogado');
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    setPronto(true);
  }, []);

  useEffect(() => {
    let isUnmounted = false;
    let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;

    const conectar = () => {
      const socketUrl = `ws://${window.location.hostname}:8080`;
      const socket = new WebSocket(socketUrl);
      ws.current = socket;

      socket.onopen = () => {
        console.log('[Painel] Conectado ao servidor WebSocket');
        setConectado(true);
        socket.send(JSON.stringify({ type: 'GET_INITIAL_STATE' }));

        const senhaSalva = localStorage.getItem(SENHA_STORAGE_KEY);
        if (senhaSalva) {
          setStatusAutenticacao('autenticando');
          socket.send(JSON.stringify({ type: 'AUTENTICAR', payload: { senha: senhaSalva } }));
        }
      };

      socket.onmessage = (event) => {
        try {
          const mensagem = JSON.parse(event.data);

          switch (mensagem.type) {
            case 'ESTADO_ATUALIZADO':
              setEstado(mensagem.data);
              break;
            case 'AUTENTICADO':
              setStatusAutenticacao('autenticado');
              break;
            case 'ERRO_AUTENTICACAO':
              setStatusAutenticacao('senha_incorreta');
              localStorage.removeItem(SENHA_STORAGE_KEY);
              break;
          }
        } catch (error) {
          console.error('[Painel] Erro ao processar mensagem do servidor:', error);
        }
      };

      socket.onclose = () => {
        setConectado(false);
        if (isUnmounted) return;
        console.warn(`[Painel] Conexão WebSocket fechada. Tentando reconectar em ${RECONNECT_DELAY_MS / 1000}s...`);
        reconnectTimeout = setTimeout(conectar, RECONNECT_DELAY_MS);
      };
    };

    conectar();

    return () => {
      isUnmounted = true;
      clearTimeout(reconnectTimeout);
      ws.current?.close();
    };
  }, []);

  // Se outra aba (ex: /control) salvar a senha depois que esta conexão já estava
  // aberta, reautentica na hora em vez de esperar uma reconexão.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== SENHA_STORAGE_KEY || !event.newValue) return;
      if (ws.current && ws.current.readyState === WebSocket.OPEN) {
        setStatusAutenticacao('autenticando');
        ws.current.send(JSON.stringify({ type: 'AUTENTICAR', payload: { senha: event.newValue } }));
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const enviar = useCallback((mensagem: MensagemParaServidor) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(mensagem));
    }
  }, []);

  const autenticar = useCallback((senha: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) return;
    setStatusAutenticacao('autenticando');
    localStorage.setItem(SENHA_STORAGE_KEY, senha);
    ws.current.send(JSON.stringify({ type: 'AUTENTICAR', payload: { senha } }));
  }, []);

  // Verificação avulsa, sem mexer no localStorage nem no status global de autenticação —
  // para telas que devem pedir a senha toda vez (ex: reset/config no telão).
  const verificarSenha = useCallback((senha: string): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = ws.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        resolve(false);
        return;
      }

      const handleResposta = (event: MessageEvent) => {
        try {
          const mensagem = JSON.parse(event.data);
          if (mensagem.type === 'AUTENTICADO') {
            socket.removeEventListener('message', handleResposta);
            resolve(true);
          } else if (mensagem.type === 'ERRO_AUTENTICACAO') {
            socket.removeEventListener('message', handleResposta);
            resolve(false);
          }
        } catch {
          // mensagens que não são JSON de autenticação são ignoradas aqui
        }
      };

      socket.addEventListener('message', handleResposta);
      socket.send(JSON.stringify({ type: 'AUTENTICAR', payload: { senha } }));
    });
  }, []);

  // Busca avulsa do log de auditoria — só funciona em conexões já autenticadas.
  const obterLog = useCallback((): Promise<EventoAuditoria[]> => {
    return new Promise((resolve) => {
      const socket = ws.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        resolve([]);
        return;
      }

      const handleResposta = (event: MessageEvent) => {
        try {
          const mensagem = JSON.parse(event.data);
          if (mensagem.type === 'LOG') {
            socket.removeEventListener('message', handleResposta);
            resolve(mensagem.data ?? []);
          } else if (mensagem.type === 'ERRO_AUTENTICACAO') {
            socket.removeEventListener('message', handleResposta);
            resolve([]);
          }
        } catch {
          // mensagens que não são a resposta esperada são ignoradas aqui
        }
      };

      socket.addEventListener('message', handleResposta);
      socket.send(JSON.stringify({ type: 'OBTER_LOG' }));
    });
  }, []);

  return { estado, pronto, conectado, statusAutenticacao, enviar, autenticar, verificarSenha, obterLog };
}
