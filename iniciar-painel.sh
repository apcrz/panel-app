#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1

echo "=================================================="
echo "  Painel Desbravadores — iniciando..."
echo "=================================================="

# Libera as portas caso tenham ficado presas de uma execução anterior
fuser -k 3000/tcp 2>/dev/null
fuser -k 8080/tcp 2>/dev/null
sleep 1

# Gera o build de produção se ainda não existir (normalmente só acontece uma vez)
if [ ! -d ".next" ]; then
  echo ""
  echo "Nenhum build encontrado — gerando um agora, só demora na primeira vez..."
  pnpm run build
  if [ $? -ne 0 ]; then
    echo ""
    echo "O build falhou. Peça ajuda antes de continuar."
    read -p "Pressione Enter para fechar..."
    exit 1
  fi
fi

# Descobre o IP da rede local pra mostrar o endereço certo pros celulares
IP=$(ip route get 1.1.1.1 2>/dev/null | awk '{print $7; exit}')
if [ -z "$IP" ]; then
  IP=$(hostname -I | awk '{print $1}')
fi

pnpm run start > /tmp/painel-next.log 2>&1 &
PID_NEXT=$!
pnpm run socket > /tmp/painel-socket.log 2>&1 &
PID_SOCKET=$!

trap 'kill $PID_NEXT $PID_SOCKET 2>/dev/null' EXIT INT TERM

sleep 3

echo ""
echo "=================================================="
echo "  PRONTO! Todo mundo precisa estar no MESMO WIFI."
echo ""
echo "  Telão (neste notebook, ligado na TV):"
echo "    http://localhost:3000"
echo ""
echo "  Controle (celular de quem vai chamar as senhas):"
echo "    http://$IP:3000/control"
echo ""
echo "  Acompanhar (celular de quem só quer ver a senha):"
echo "    http://$IP:3000/acompanhar"
echo "=================================================="
echo ""
echo "NÃO FECHE ESTA JANELA enquanto estiver usando o painel."
echo "Pra encerrar tudo no final do evento, feche esta janela ou aperte Ctrl+C."
echo ""

wait
