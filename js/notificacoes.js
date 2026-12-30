(function () {
  let audioCtx = null;
  let usuarioInteragiu = false;

  const CHAVE_CAIXA =
    window.NaReguaConfig?.chaves?.caixaEntrada || 'naregua_caixa_entrada_v2';
  const CHAVE_NOTIF =
    window.NaReguaConfig?.chaves?.notificacoes || 'naregua_notificacoes_v2';

  function escaparHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizarUsuario(v) {
    return String(v || '').trim().toLowerCase().replace(/^@+/, '');
  }

  function lerCaixaEntrada() {
    try {
      const raw = localStorage.getItem(CHAVE_CAIXA);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function salvarCaixaEntrada(itens) {
    try {
      localStorage.setItem(CHAVE_CAIXA, JSON.stringify(itens.slice(0, 120)));
    } catch (_) {}
  }

  function obterSessaoAtual() {
    if (typeof window.NaReguaCorpo?.obterSessao === 'function') {
      return window.NaReguaCorpo.obterSessao();
    }
    try {
      return JSON.parse(localStorage.getItem('naregua_sessao_ativa_v2') || 'null');
    } catch (_) {
      return null;
    }
  }

  function obterOrigemAtual() {
    try {
      const rawId = localStorage.getItem('naregua_cliente_barbearia_id_v2');
      if (rawId) {
        const parsed = JSON.parse(rawId);
        const valor = typeof parsed === 'string' ? parsed : rawId;
        if (String(valor || '').trim()) return String(valor).trim();
      }
    } catch (_) {}

    const sessao = obterSessaoAtual();
    return sessao?.barbearia || sessao?.barbeiroNome || 'Sistema';
  }

  function registrarNaCaixaEntrada({
    titulo,
    mensagem,
    tipo = 'padrao',
    tag = 'naregua-alerta',
    origem,
    destinoPerfil = 'todos',
    destinoUsuario = null,
    barbeiroId = null
  }) {
    const tituloLimpo = String(titulo ?? 'Aviso').trim();
    const msgLimpa = String(mensagem ?? '').trim();
    if (!tituloLimpo && !msgLimpa) return;

    const sessao = obterSessaoAtual();
    const itens = lerCaixaEntrada();
    const agora = Date.now();
    const tagLimpa = String(tag || 'naregua-alerta').trim();
    const remetente = String(origem || obterOrigemAtual()).trim();
    const tipoStr = String(tipo || 'padrao');

    const duplicadoRecente = itens.some((item) => {
      const assuntoItem = String(item?.assunto ?? item?.titulo ?? '');
      const corpoItem = String(item?.corpo ?? item?.mensagem ?? '');
      const tsItem = Number(item?.criadaEm ?? item?.timestamp ?? 0);
      const diff = agora - tsItem;
      return assuntoItem === tituloLimpo && corpoItem === msgLimpa && diff >= 0 && diff < 4000;
    });
    if (duplicadoRecente) return;

    const novoItem = {
      id: `notif-${agora}-${Math.random().toString(36).slice(2, 7)}`,
      tag: tagLimpa,
      destinoPerfil: destinoPerfil || (sessao?.perfil ? 'todos' : 'todos'),
      destinoUsuario: destinoUsuario ? normalizarUsuario(destinoUsuario) : null,
      barbeiroId: barbeiroId || null,
      remetente,
      origem: remetente,
      assunto: tituloLimpo,
      titulo: tituloLimpo,
      corpo: msgLimpa,
      mensagem: msgLimpa,
      tipo: tipoStr,
      lida: false,
      criadaEm: agora,
      timestamp: agora
    };

    const atualizada = [novoItem, ...itens].slice(0, 120);
    salvarCaixaEntrada(atualizada);

    try {
      const notifs = JSON.parse(localStorage.getItem(CHAVE_NOTIF) || '[]');
      const arr = Array.isArray(notifs) ? notifs : [];
      arr.unshift({
        id: novoItem.id,
        destinoPerfil: novoItem.destinoPerfil,
        destinoUsuario: novoItem.destinoUsuario,
        barbeiroId: novoItem.barbeiroId,
        titulo: tituloLimpo,
        mensagem: msgLimpa,
        tipo: tipoStr,
        lida: false,
        criadaEm: agora
      });
      localStorage.setItem(CHAVE_NOTIF, JSON.stringify(arr.slice(0, 60)));
    } catch (_) {}

    document.dispatchEvent(
      new CustomEvent('naregua:caixa-atualizada', {
        detail: { item: novoItem, itens: atualizada }
      })
    );
  }

  function limparCaixa() {
    salvarCaixaEntrada([]);
    try {
      localStorage.setItem(CHAVE_NOTIF, JSON.stringify([]));
    } catch (_) {}
    document.dispatchEvent(new CustomEvent('naregua:caixa-atualizada', { detail: { itens: [] } }));
  }

  function obterAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    return audioCtx;
  }

  async function garantirAudio() {
    if (!usuarioInteragiu) return null;
    const ctx = obterAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (_) {}
    }
    return ctx;
  }

  function liberarAudioNaInteracao() {
    usuarioInteragiu = true;
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  async function tocarSomAlerta(tipo = 'padrao') {
    if (!usuarioInteragiu) return;
    try {
      const ctx = await garantirAudio();
      if (!ctx || ctx.state !== 'running') return;

      const agora = ctx.currentTime;
      const notas =
        tipo === 'promo'
          ? [523.25, 659.25, 783.99]
          : tipo === 'fila'
            ? [880, 1174.66]
            : [660, 880];

      notas.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, agora + i * 0.14);
        gain.gain.setValueAtTime(0.001, agora + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.22, agora + i * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, agora + i * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(agora + i * 0.14);
        osc.stop(agora + i * 0.14 + 0.28);
      });
    } catch (_) {}
  }

  async function pedirPermissao() {
    liberarAudioNaInteracao();
    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('./sw.js');
      } catch (_) {}
    }
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        return await Notification.requestPermission();
      } catch (_) {}
    }
    return 'Notification' in window ? Notification.permission : 'denied';
  }

  async function dispararAlerta({
    titulo,
    mensagem,
    tipo = 'padrao',
    tag = 'naregua-alerta',
    origem,
    destinoPerfil = 'todos',
    destinoUsuario = null,
    barbeiroId = null
  }) {
    if (tipo === 'fila') {
      const bloqueioSession = Number(sessionStorage.getItem('naregua_saiu_fila_em') || 0);
      const bloqueioLocal = Number(localStorage.getItem('naregua_saiu_fila_em') || 0);
      const ultimoBloqueio = Math.max(bloqueioSession, bloqueioLocal);
      if (Date.now() - ultimoBloqueio < 15000) return;
    }

    registrarNaCaixaEntrada({
      titulo,
      mensagem,
      tipo,
      tag,
      origem,
      destinoPerfil,
      destinoUsuario,
      barbeiroId
    });

    const cfg = window.NaReguaCorpo?.obterConfigApp?.() || {};
    if (cfg.notificacaoCelular === false) return;

    if (cfg.somAlerta !== false) {
      await tocarSomAlerta(tipo);
    }
    if (usuarioInteragiu && cfg.vibrarProximo !== false && navigator.vibrate) {
      try {
        navigator.vibrate([220, 100, 220]);
      } catch (_) {}
    }

    const antigo = document.querySelector('.toast-celular');
    if (antigo) antigo.remove();
    const toast = document.createElement('div');
    toast.className = 'toast-celular';
    toast.innerHTML = `<strong>${escaparHtml(titulo)}</strong><span>${escaparHtml(mensagem)}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 4500);

    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const opcoes = {
      body: String(mensagem ?? ''),
      icon: './img/logo.jpeg',
      badge: './img/logo.jpeg',
      vibrate: [250, 120, 250],
      requireInteraction: true,
      tag,
      renotify: true
    };

    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.ready : null;
      if (reg && reg.showNotification) {
        await reg.showNotification(String(titulo ?? 'Na Régua'), opcoes);
      } else {
        new Notification(String(titulo ?? 'Na Régua'), opcoes);
      }
    } catch (_) {}
  }

  document.addEventListener('pointerdown', liberarAudioNaInteracao, { once: true });
  document.addEventListener('keydown', liberarAudioNaInteracao, { once: true });

  window.NaReguaAlerta = {
    pedirPermissao,
    disparar: dispararAlerta,
    tocarSom: tocarSomAlerta,
    registrarCaixa: registrarNaCaixaEntrada,
    lerCaixa: lerCaixaEntrada,
    limparCaixa
  };
})();