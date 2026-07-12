'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Volume2 } from 'lucide-react';

import { usePainelSocket } from '@/hooks/use-painel-socket';
import { cn } from '@/lib/utils';

const PULSE_DURATION_MS = 3000;

export default function AcompanharPainel() {
  const { estado, pronto } = usePainelSocket();
  const [pulsando, setPulsando] = useState(false);

  // Pisca ao chamar ou rechamar uma senha — sem áudio aqui, só no telão.
  useEffect(() => {
    if (estado.atual === null) return;
    setPulsando(true);
    const timeout = setTimeout(() => setPulsando(false), PULSE_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [estado.ultimaChamada]);

  if (!pronto) {
    return <div className="min-h-screen bg-zinc-950" />;
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans antialiased flex flex-col items-center p-6">
      <header className="flex items-center gap-3 w-full max-w-md justify-center border-b border-zinc-800 pb-6">
        <div className="bg-red-500/10 p-2 rounded-lg border border-red-500/20 flex items-center justify-center">
          <Volume2 className="h-5 w-5 text-red-500" />
        </div>
        <div className="flex flex-col gap-0.5 text-center">
          <h1 className="text-xl font-black tracking-tight text-zinc-50">
            {estado.titulo}
          </h1>
          <h3 className="text-xs font-bold tracking-widest text-red-500 uppercase">
            {estado.subtitulo}
          </h3>
        </div>
      </header>

      <section className="flex flex-col items-center justify-center text-center w-full max-w-md py-10">
        <span className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase bg-zinc-900 px-4 py-1.5 rounded-full border border-zinc-800">
          Senha Atual
        </span>
        <div
          className={cn(
            'text-8xl font-black tracking-tighter text-red-500 font-mono select-none leading-none mt-6',
            pulsando && 'animate-pulse'
          )}
        >
          {estado.atual !== null ? String(estado.atual).padStart(3, '0') : '---'}
        </div>
      </section>

      <div className="w-full max-w-md space-y-4">
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="text-sm font-semibold tracking-wider text-zinc-400 uppercase">
            Últimas Chamadas
          </h2>
        </div>

        <div className="flex flex-col gap-3">
          {estado.historico.map((senha, index) => (
            <div
              key={index}
              className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-5 py-3 shadow-sm first:border-zinc-700 first:bg-zinc-900/80"
            >
              <div className="flex items-center gap-3">
                <ChevronRight className="h-4 w-4 text-zinc-500 first:text-red-400" />
                <span className="font-mono text-2xl font-bold tracking-tight text-zinc-300 first:text-zinc-100">
                  {String(senha).padStart(3, '0')}
                </span>
              </div>
              {index === 0 && (
                <span className="text-[10px] font-medium uppercase tracking-wider bg-zinc-800 px-2 py-0.5 rounded text-zinc-400 border border-zinc-700">
                  Anterior
                </span>
              )}
            </div>
          ))}

          {estado.historico.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
              Nenhuma senha no histórico
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
