(function () {
  let ctx = null;

  function obterCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function somAtivado() {
    try {
      const cfg = window.NaReguaCorpoDados?.obterConfigApp?.();
      if (cfg && cfg.somAlerta === false) return false;
    } catch (_) {}
    return true;
  }

  function tocarNota(freq, inicio, duracao, tipo = 'sine', volume = 0.08) {
    const audio = obterCtx();
    if (!audio) return;

    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, audio.currentTime + inicio);

    gain.gain.setValueAtTime(0.0001, audio.currentTime + inicio);
    gain.gain.exponentialRampToValueAtTime(volume, audio.currentTime + inicio + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + inicio + duracao);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(audio.currentTime + inicio);
    osc.stop(audio.currentTime + inicio + duracao + 0.02);
  }

  function tocar(nome) {
    if (!somAtivado()) return;

    switch (nome) {
      case 'entrar':
        // Dois tons subindo (confirmação suave)
        tocarNota(523.25, 0, 0.14, 'sine', 0.08);
        tocarNota(659.25, 0.11, 0.18, 'sine', 0.09);
        break;

      case 'sair':
        // Dois tons descendo (saída discreta)
        tocarNota(440.0, 0, 0.14, 'sine', 0.06);
        tocarNota(349.23, 0.11, 0.18, 'sine', 0.06);
        break;

      case 'chamar':
        // Ding-dong claro (ideal para Modo TV e "Sua vez!")
        tocarNota(587.33, 0, 0.25, 'triangle', 0.12);
        tocarNota(440.0, 0.22, 0.35, 'triangle', 0.10);
        break;

      case 'proximo':
        // Aviso duplo curto
        tocarNota(659.25, 0, 0.12, 'sine', 0.07);
        tocarNota(659.25, 0.16, 0.14, 'sine', 0.07);
        break;

      case 'sucesso':
        // Acorde curto (PIX gerado / aprovado / concluído)
        tocarNota(523.25, 0, 0.12, 'sine', 0.07);
        tocarNota(659.25, 0.09, 0.12, 'sine', 0.07);
        tocarNota(783.99, 0.18, 0.28, 'sine', 0.09);
        break;

      case 'erro':
        // Tom grave curtinho
        tocarNota(220.0, 0, 0.15, 'sawtooth', 0.04);
        tocarNota(196.0, 0.12, 0.2, 'sawtooth', 0.04);
        break;

      default:
        break;
    }
  }

  // Libera o áudio no primeiro toque/clique (regra dos navegadores)
  document.addEventListener('pointerdown', () => obterCtx(), { once: true });

  window.NaReguaSons = { tocar };
})();