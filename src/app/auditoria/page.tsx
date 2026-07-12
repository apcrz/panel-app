'use client';

import { useEffect, useState, type SubmitEvent } from 'react';
import { ClipboardList, Lock, RefreshCw } from 'lucide-react';

import { usePainelSocket, type EventoAuditoria } from '@/hooks/use-painel-socket';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const formatarSenha = (valor: unknown): string =>
  typeof valor === 'number' ? String(valor).padStart(3, '0') : '—';

const formatarTimestamp = (iso: string): string => {
  try {
    return new Date(iso).toLocaleString('pt-BR');
  } catch {
    return iso;
  }
};

function descreverEvento(evento: EventoAuditoria): { titulo: string; linhas: string[] } {
  const detalhes = evento.detalhes ?? {};

  switch (evento.tipo) {
    case 'CHAMAR_PROXIMA':
      return { titulo: `Senha ${formatarSenha(detalhes.senha)} chamada`, linhas: [] };

    case 'RECHAMAR':
      return { titulo: `Senha ${formatarSenha(detalhes.senha)} rechamada`, linhas: [] };

    case 'RESETAR': {
      const atualAntes = detalhes.atualAntes;
      const linhas = typeof atualAntes === 'number'
        ? [`Estava na senha ${formatarSenha(atualAntes)} antes do reset.`]
        : ['O painel já estava zerado.'];
      return { titulo: 'Painel resetado', linhas };
    }

    case 'CONFIGURAR': {
      const antes = (detalhes.antes ?? {}) as Record<string, unknown>;
      const depois = (detalhes.depois ?? {}) as Record<string, unknown>;
      const linhas: string[] = [];

      if (antes.titulo !== depois.titulo) {
        linhas.push(`Título: "${antes.titulo}" → "${depois.titulo}"`);
      }
      if (antes.subtitulo !== depois.subtitulo) {
        linhas.push(`Subtítulo: "${antes.subtitulo}" → "${depois.subtitulo}"`);
      }
      if (antes.proxima !== depois.proxima) {
        linhas.push(`Próxima senha: ${formatarSenha(antes.proxima)} → ${formatarSenha(depois.proxima)}`);

        if (
          typeof antes.proxima === 'number' &&
          typeof depois.proxima === 'number' &&
          depois.proxima > antes.proxima + 1
        ) {
          linhas.push(
            `⚠ pulou direto — as senhas ${formatarSenha(antes.proxima)} a ${formatarSenha(depois.proxima - 1)} nunca foram chamadas.`
          );
        }
      }
      if (antes.permitirControleTelao !== depois.permitirControleTelao) {
        linhas.push(
          `Atalho Enter no telão: ${antes.permitirControleTelao ? 'ligado' : 'desligado'} → ${depois.permitirControleTelao ? 'ligado' : 'desligado'}`
        );
      }

      return { titulo: 'Configurações alteradas', linhas };
    }

    case 'AUTENTICACAO_FALHOU':
      return { titulo: 'Tentativa de senha incorreta', linhas: [] };

    default:
      return { titulo: evento.tipo, linhas: [] };
  }
}

export default function AuditoriaPainel() {
  const { pronto, conectado, statusAutenticacao, autenticar, obterLog } = usePainelSocket();

  const [senhaDigitada, setSenhaDigitada] = useState('');
  const [log, setLog] = useState<EventoAuditoria[]>([]);
  const [carregando, setCarregando] = useState(false);

  const autenticado = statusAutenticacao === 'autenticado';

  const carregarLog = async () => {
    setCarregando(true);
    const entradas = await obterLog();
    setLog(entradas);
    setCarregando(false);
  };

  useEffect(() => {
    if (autenticado) carregarLog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autenticado]);

  const handleAutenticar = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    autenticar(senhaDigitada);
  };

  if (!pronto) {
    return <div className="min-h-screen bg-zinc-950" />;
  }

  if (!autenticado) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-50 flex items-center justify-center p-6">
        <form
          onSubmit={handleAutenticar}
          className="w-full max-w-sm space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
        >
          <div className="flex items-center gap-3">
            <div className="bg-red-500/10 p-2 rounded-lg border border-red-500/20">
              <Lock className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-zinc-50">Auditoria do Painel</h1>
              <p className="text-xs text-zinc-400">
                {conectado ? 'Digite a senha de controle.' : 'Conectando ao servidor...'}
              </p>
            </div>
          </div>

          <Input
            type="password"
            value={senhaDigitada}
            onChange={(e) => setSenhaDigitada(e.target.value)}
            placeholder="Senha"
            autoFocus
          />

          {statusAutenticacao === 'senha_incorreta' && (
            <p className="text-xs text-red-500">Senha incorreta. Tente novamente.</p>
          )}

          <Button
            type="submit"
            disabled={!conectado || senhaDigitada.length === 0}
            className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-zinc-50 px-4 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors disabled:opacity-50"
          >
            Entrar
          </Button>
        </form>
      </div>
    );
  }

  const eventos = [...log].reverse();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 p-6">
      <div className="mx-auto w-full max-w-xl space-y-6 py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-red-500/10 p-2 rounded-lg border border-red-500/20">
              <ClipboardList className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-zinc-50">Auditoria do Painel</h1>
              <p className="text-xs text-zinc-400">{eventos.length} evento(s) registrado(s)</p>
            </div>
          </div>

          <Button
            onClick={carregarLog}
            disabled={carregando}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-transparent px-3 text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={carregando ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
            Atualizar
          </Button>
        </div>

        <div className="space-y-3">
          {eventos.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
              Nenhum evento registrado ainda.
            </div>
          )}

          {eventos.map((evento, index) => {
            const { titulo, linhas } = descreverEvento(evento);
            return (
              <div
                key={index}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-5 py-4"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-semibold text-zinc-100">{titulo}</span>
                  <span className="text-[11px] text-zinc-500 whitespace-nowrap">
                    {formatarTimestamp(evento.timestamp)}
                  </span>
                </div>
                {linhas.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {linhas.map((linha, i) => (
                      <p key={i} className="text-xs text-zinc-400">{linha}</p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
