(function () {
  function verificarPareamentoTv(sessao) {
    const params = new URLSearchParams(window.location.search);
    const codigoTv = params.get('parearTv');
    if (!codigoTv) return;

    const barbeiroId =
      sessao?.barbeiroId ||
      sessao?.barbeariaId ||
      sessao?.uid ||
      sessao?.id ||
      null;

    if (!barbeiroId) {
      alert('Inicia sessão como Barbeiro ou Admin para parear esta Smart TV.');
      return;
    }

    const db = window.NaReguaSync?.db || window.firebase?.firestore?.();
    if (!db) {
      alert('Erro ao ligar ao Firebase para parear a TV.');
      return;
    }

    const idNorm = String(barbeiroId).trim().toLowerCase();

    db.collection('tv_pareamento')
      .doc(String(codigoTv))
      .set(
        {
          status: 'pareado',
          barbeiroId: idNorm,
          pareadoEm: Date.now()
        },
        { merge: true }
      )
      .then(() => {
        alert(`Smart TV pareada com sucesso (código ${codigoTv})!`);
        params.delete('parearTv');
        const novaUrl =
          window.location.pathname +
          (params.toString() ? `?${params.toString()}` : '') +
          window.location.hash;
        window.history.replaceState({}, '', novaUrl);
      })
      .catch((err) => {
        console.error('Erro ao parear TV:', err);
        alert('Não foi possível parear a TV. Verifica a ligação e as regras do Firestore.');
      });
  }

  function iniciarApp() {
    const sessao = window.NaReguaCorpo?.obterSessao?.() || null;
    const perfilInicial =
      sessao?.perfil || window.NaReguaPerfis?.obterPerfil?.() || 'cliente';

    window.NaReguaPerfis?.definirPerfil?.(perfilInicial);
    window.NaReguaCorpo?.montar?.();
    window.NaReguaCabecalho?.renderizar?.();
    window.NaReguaRodape?.renderizar?.();
    window.NaReguaCliente?.renderizar?.();
    window.NaReguaBarbeiro?.renderizar?.();
    window.NaReguaAdmin?.renderizar?.();

    verificarPareamentoTv(sessao);
  }

  function atualizarEstado() {
    window.NaReguaCabecalho?.renderizar?.();
    window.NaReguaCliente?.renderizar?.();
    window.NaReguaBarbeiro?.renderizar?.();
    window.NaReguaAdmin?.renderizar?.();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarApp);
  } else {
    iniciarApp();
  }

  const eventoSessao =
    window.NaReguaConfig?.eventoSessao || 'naregua:sessao-alterada';
  const eventoEstado =
    window.NaReguaConfig?.eventoEstado || 'naregua:estado-alterado';

  document.addEventListener(eventoSessao, (ev) => {
    atualizarEstado();
    verificarPareamentoTv(
      ev?.detail?.sessao || window.NaReguaCorpo?.obterSessao?.() || null
    );
  });
  document.addEventListener(eventoEstado, atualizarEstado);
})();