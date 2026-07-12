'use client';

import { useEffect, useState, type SubmitEvent } from 'react';
import { ChevronRight, RotateCcw, Settings, Volume2 } from 'lucide-react';

import { usePainelSocket } from '@/hooks/use-painel-socket';
import { cn } from '@/lib/utils';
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

const PULSE_DURATION_MS = 3000;

const CANCEL_BUTTON_CLASS =
  'inline-flex h-9 items-center justify-center rounded-lg border border-zinc-800 bg-transparent px-4 text-xs font-medium text-zinc-300 hover:bg-zinc-900 transition-colors';

// Pede a senha de controle antes de liberar o conteúdo protegido. Diferente do /control
// (que autentica uma vez por sessão), aqui a senha é exigida sempre que o modal é aberto.
function GateSenha({
  verificar,
  onDesbloqueado
}: {
  verificar: (senha: string) => Promise<boolean>;
  onDesbloqueado: () => void;
}) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(false);
  const [verificando, setVerificando] = useState(false);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setVerificando(true);
    setErro(false);
    const ok = await verificar(senha);
    setVerificando(false);
    if (ok) {
      onDesbloqueado();
    } else {
      setErro(true);
      setSenha('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Input
        type="password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        placeholder="Senha de controle"
        autoFocus
      />
      {erro && <p className="text-xs text-red-500">Senha incorreta.</p>}
      <Button
        type="submit"
        disabled={verificando || senha.length === 0}
        className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-zinc-50 px-4 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors disabled:opacity-50"
      >
        {verificando ? 'Verificando...' : 'Continuar'}
      </Button>
    </form>
  );
}

export default function PainelDesbravadores() {
  const { estado, pronto, enviar, verificarSenha } = usePainelSocket();

  const [pulsando, setPulsando] = useState(false);

  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetDesbloqueado, setResetDesbloqueado] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsDesbloqueado, setSettingsDesbloqueado] = useState(false);

  const [formTitulo, setFormTitulo] = useState('');
  const [formSubtitulo, setFormSubtitulo] = useState('');
  const [formProxima, setFormProxima] = useState(1);
  const [formPermitirTelao, setFormPermitirTelao] = useState(true);

  // Sempre que o modal fecha — por qualquer caminho (Cancelar, Escape, ação concluída) —
  // esquece que a senha já foi confirmada, para pedir de novo na próxima abertura.
  useEffect(() => {
    if (!isResetOpen) setResetDesbloqueado(false);
  }, [isResetOpen]);

  useEffect(() => {
    if (!isSettingsOpen) setSettingsDesbloqueado(false);
  }, [isSettingsOpen]);

  // O áudio continua sendo emitido pelo navegador que estiver ativo (TV/Notebook).
  // Depende de "ultimaChamada" (não de "atual") para também repetir a fala quando a
  // mesma senha é rechamada, já que o número em si não muda nesse caso.
  useEffect(() => {
    if (estado.atual === null || !pronto) return;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(`Senha número ${estado.atual}`);
      utterance.lang = 'pt-BR';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  }, [estado.ultimaChamada, pronto]);

  // Pisca só por alguns segundos quando uma senha é chamada ou rechamada, depois para.
  useEffect(() => {
    if (estado.atual === null) return;
    setPulsando(true);
    const timeout = setTimeout(() => setPulsando(false), PULSE_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [estado.ultimaChamada]);

  // Atalho físico do teclado (notebook plugado na TV), quando habilitado nas configurações.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return;
      if (document.activeElement?.tagName === 'INPUT') return;
      if (!estado.permitirControleTelao) return;
      enviar({ type: 'CHAMAR_PROXIMA' });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [estado.permitirControleTelao, enviar]);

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
    return <div className="h-screen w-screen bg-zinc-950" />;
  }

  return (
    <div className="flex h-screen w-screen bg-zinc-950 text-zinc-50 font-sans overflow-hidden antialiased">

      {/* Lado Esquerdo: Chamada Principal */}
      <main className="flex-[3] flex flex-col justify-between items-center p-12 border-r border-zinc-800 bg-zinc-950">

        <header className="flex items-center gap-4 w-full justify-start border-b border-zinc-800 pb-6">
          <div className="bg-red-500/10 p-3 rounded-xl border border-red-500/20 flex items-center justify-center">
            <Volume2 className="h-8 w-8 text-red-500" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-4xl font-black tracking-tight text-zinc-50">
              {estado.titulo}
            </h1>
            <h3 className="text-sm font-bold tracking-widest text-red-500 uppercase">
              {estado.subtitulo}
            </h3>
          </div>
        </header>

        <section className="flex flex-col items-center justify-center text-center my-auto">
          <span className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase bg-zinc-900 px-4 py-1.5 rounded-full border border-zinc-800">
            Senha Atual
          </span>
          <div
            className={cn(
              'text-[16rem] font-black tracking-tighter text-red-500 font-mono select-none leading-none mt-6',
              pulsando && 'animate-pulse'
            )}
          >
            {estado.atual !== null ? String(estado.atual).padStart(3, '0') : '---'}
          </div>
        </section>

        <footer className="w-full flex justify-between items-center border-t border-zinc-800 pt-6 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            {estado.permitirControleTelao && (
              <>
                <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 font-mono text-[10px] font-medium text-zinc-400 opacity-100">
                  Enter
                </kbd>
                <span>para chamar a próxima senha</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4 text-zinc-600">
            <Button
              variant="ghost"
              onClick={() => setIsResetOpen(true)}
              className="p-1 rounded-md transition-colors hover:bg-zinc-900 hover:text-zinc-300"
              title="Resetar Painel"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>

            <Button
              variant="ghost"
              onClick={abrirConfiguracoes}
              className="p-1 rounded-md transition-colors hover:bg-zinc-900 hover:text-zinc-300"
              title="Configurações do Painel"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </footer>
      </main>

      {/* Lado Direito: Histórico Lateral */}
      <aside className="flex-1 bg-zinc-900/50 p-12 flex flex-col gap-6 backdrop-blur-sm">
        <div className="border-b border-zinc-800 pb-4">
          <h2 className="text-sm font-semibold tracking-wider text-zinc-400 uppercase">
            Últimas Chamadas
          </h2>
        </div>

        <div className="flex flex-col gap-4">
          {estado.historico.map((senha, index) => (
            <div
              key={index}
              className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-4 shadow-sm transition-all first:border-zinc-700 first:bg-zinc-900/80"
            >
              <div className="flex items-center gap-3">
                <ChevronRight className="h-5 w-5 text-zinc-500 first:text-red-400" />
                <span className="font-mono text-3xl font-bold tracking-tight text-zinc-300 first:text-zinc-100">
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
            <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
              Nenhuma senha no histórico
            </div>
          )}
        </div>
      </aside>

      {/* MODAL: CONFIGURAÇÕES */}
      <Dialog
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
      >
        <DialogPopup>
          <DialogHeader>
            <DialogTitle>Configurações do Painel</DialogTitle>
            <DialogDescription className="text-xs">
              Personalize a identidade visual e o sequenciador do painel.
            </DialogDescription>
          </DialogHeader>

          {settingsDesbloqueado ? (
            <form onSubmit={salvarConfiguracoes} className="space-y-4">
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

              <DialogFooter>
                <Button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className={CANCEL_BUTTON_CLASS}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-50 px-4 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors"
                >
                  Salvar Alterações
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <GateSenha verificar={verificarSenha} onDesbloqueado={() => setSettingsDesbloqueado(true)} />
          )}
        </DialogPopup>
      </Dialog>

      {/* MODAL: RESET */}
      <Dialog
        open={isResetOpen}
        onOpenChange={setIsResetOpen}
      >
        <DialogPopup className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {resetDesbloqueado ? 'Tem certeza que deseja zerar o painel?' : 'Confirme a senha para resetar'}
            </DialogTitle>
            {resetDesbloqueado && (
              <DialogDescription>
                Esta ação não pode ser desfeita. Isso irá resetar o contador principal para iniciar do 001 e limpar todo o histórico das últimas senhas chamadas.
              </DialogDescription>
            )}
          </DialogHeader>

          {resetDesbloqueado ? (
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
          ) : (
            <GateSenha verificar={verificarSenha} onDesbloqueado={() => setResetDesbloqueado(true)} />
          )}
        </DialogPopup>
      </Dialog>

    </div>
  );
}
