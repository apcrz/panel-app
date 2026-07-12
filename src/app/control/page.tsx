'use client';

import { useState, type SubmitEvent } from 'react';
import Link from 'next/link';
import { ClipboardList, Lock, Repeat, Settings } from 'lucide-react';

import { usePainelSocket } from '@/hooks/use-painel-socket';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SettingsField } from '@/components/settings-field';
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

const CANCEL_BUTTON_CLASS =
  'inline-flex h-9 items-center justify-center rounded-lg border border-zinc-800 bg-transparent px-4 text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-colors';

export default function ControlePainel() {
  const { estado, pronto, conectado, statusAutenticacao, enviar, autenticar } = usePainelSocket();

  const [senhaDigitada, setSenhaDigitada] = useState('');
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [formTitulo, setFormTitulo] = useState(estado.titulo);
  const [formSubtitulo, setFormSubtitulo] = useState(estado.subtitulo);
  const [formProxima, setFormProxima] = useState(estado.proxima);
  const [formPermitirTelao, setFormPermitirTelao] = useState(estado.permitirControleTelao);

  const autenticado = statusAutenticacao === 'autenticado';

  const handleAutenticar = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    autenticar(senhaDigitada);
  };

  // Só busca os valores atuais do servidor quando a seção é aberta, para não
  // reenviar um "proxima" desatualizado se alguém já chamou outra senha nesse meio-tempo.
  const abrirConfiguracoes = () => {
    setFormTitulo(estado.titulo);
    setFormSubtitulo(estado.subtitulo);
    setFormProxima(estado.proxima);
    setFormPermitirTelao(estado.permitirControleTelao);
    setIsSettingsOpen(true);
  };

  const salvarConfiguracoes = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    enviar({
      type: 'CONFIGURAR',
      payload: {
        titulo: formTitulo.trim(),
        subtitulo: formSubtitulo.trim(),
        proxima: Math.max(1, formProxima || 1),
        permitirControleTelao: formPermitirTelao
      }
    });
    setIsSettingsOpen(false);
  };

  const confirmarReset = () => {
    enviar({ type: 'RESETAR' });
    setIsResetOpen(false);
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
              <h1 className="text-lg font-semibold text-zinc-50">Controle do Painel</h1>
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

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 p-6">
      <div className="mx-auto w-full max-w-sm space-y-6 py-6">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center">
          <span className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase">
            Senha Atual
          </span>
          <div className="text-6xl font-black tracking-tighter text-red-500 font-mono mt-2">
            {estado.atual !== null ? String(estado.atual).padStart(3, '0') : '---'}
          </div>
          <span className="text-xs text-zinc-500">Próxima: {String(estado.proxima).padStart(3, '0')}</span>
        </div>

        <Button
          onClick={() => enviar({ type: 'CHAMAR_PROXIMA' })}
          className="inline-flex h-14 w-full items-center justify-center rounded-xl bg-red-600 text-lg font-semibold text-zinc-50 hover:bg-red-700 transition-colors"
        >
          Chamar Próxima Senha
        </Button>

        <Button
          onClick={() => enviar({ type: 'RECHAMAR' })}
          disabled={estado.atual === null}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-transparent text-sm font-medium text-zinc-300 hover:bg-zinc-900 transition-colors disabled:opacity-40 disabled:pointer-events-none"
        >
          <Repeat className="h-4 w-4" />
          Rechamar Senha Atual
        </Button>

        {isSettingsOpen ? (
          <form
            onSubmit={salvarConfiguracoes}
            className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
          >
            <h2 className="text-sm font-semibold tracking-wider text-zinc-400 uppercase">
              Configurações
            </h2>

            <SettingsField
              label="Título Principal (H1)"
              type="text"
              value={formTitulo}
              onChange={(e) => setFormTitulo(e.target.value)}
              placeholder="Ex: Campanha das Pizzas"
            />

            <SettingsField
              label="Subtítulo (H3)"
              type="text"
              value={formSubtitulo}
              onChange={(e) => setFormSubtitulo(e.target.value)}
              placeholder="Ex: Campori DSA"
            />

            <SettingsField
              label="Próxima Senha a Ser Chamada"
              type="number"
              min="1"
              value={formProxima}
              onChange={(e) => setFormProxima(parseInt(e.target.value, 10) || 1)}
              className="font-mono font-bold"
            />

            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={formPermitirTelao}
                onChange={(e) => setFormPermitirTelao(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 accent-red-600"
              />
              Permitir chamar a próxima senha pelo Enter no telão
            </label>

            <div className="flex gap-2">
              <Button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className={CANCEL_BUTTON_CLASS + ' flex-1'}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-zinc-50 px-4 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors"
              >
                Salvar Alterações
              </Button>
            </div>
          </form>
        ) : (
          <Button
            onClick={abrirConfiguracoes}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-transparent px-4 text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
            Configurações
          </Button>
        )}

        <Button
          onClick={() => setIsResetOpen(true)}
          className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-red-900 bg-transparent px-4 text-xs font-medium text-red-500 hover:bg-red-950 transition-colors"
        >
          Resetar Painel
        </Button>

        <Link
          href="/auditoria"
          className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-transparent px-4 text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-colors"
        >
          <ClipboardList className="h-3.5 w-3.5" />
          Ver Auditoria
        </Link>
      </div>

      <Dialog open={isResetOpen} onOpenChange={setIsResetOpen}>
        <DialogPopup className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Tem certeza que deseja zerar o painel?</DialogTitle>
            <DialogDescription>
              Esta ação não pode ser desfeita. Isso irá resetar o contador principal para iniciar do 001 e limpar todo o histórico das últimas senhas chamadas.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button onClick={() => setIsResetOpen(false)} className={CANCEL_BUTTON_CLASS}>
              Cancelar
            </Button>
            <Button
              onClick={confirmarReset}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-xs font-semibold text-zinc-50 transition-colors hover:bg-red-700"
            >
              Zerar Painel
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </div>
  );
}
