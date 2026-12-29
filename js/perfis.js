(function () {
  const cfg = window.NaReguaConfig || {};
  const chaves = cfg.chaves || { perfilAtivo: 'naregua_perfil_ativo_v2' };
  const perfisValidos = Array.isArray(cfg.perfisValidos)
    ? cfg.perfisValidos
    : ['cliente', 'barbeiro', 'admin'];
  const eventoPerfil = cfg.eventoPerfil || 'naregua:perfil-alterado';

  function normalizarPerfil(valor) {
    const limpo = String(valor || '').trim().toLowerCase();
    return perfisValidos.includes(limpo) ? limpo : 'cliente';
  }

  function obterPerfil() {
    try {
      const salvo = localStorage.getItem(chaves.perfilAtivo);
      if (salvo) return normalizarPerfil(salvo);
    } catch (_) {}
    return normalizarPerfil(document.body?.dataset?.perfil);
  }

  function definirPerfil(novoPerfil) {
    const perfil = normalizarPerfil(novoPerfil);
    try {
      localStorage.setItem(chaves.perfilAtivo, perfil);
    } catch (_) {}

    if (document.body) {
      document.body.dataset.perfil = perfil;
      document.body.classList.remove('modo-cliente', 'modo-barbeiro', 'modo-admin');
      document.body.classList.add(`modo-${perfil}`);
    }

    document.dispatchEvent(new CustomEvent(eventoPerfil, { detail: { perfil } }));
    return perfil;
  }

  window.NaReguaPerfis = {
    obterPerfil,
    definirPerfil
  };
})();