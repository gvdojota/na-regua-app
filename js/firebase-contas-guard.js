(function () {
  const API_CRIAR_USUARIO = 'https://na-regua-pix-api-v1.vercel.app/api/criar-usuario';
  const API_EXCLUIR_USUARIO = 'https://na-regua-pix-api-v1.vercel.app/api/excluir-usuario';

  function temUidFirebase(conta) {
    return Boolean(conta && String(conta.firebaseUid || '').trim());
  }

  async function obterHeadersAuth() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      const user = window.firebase?.auth?.()?.currentUser;
      if (user && typeof user.getIdToken === 'function') {
        const token = await user.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }
    } catch (_) {}
    return headers;
  }

  async function criarBarbeiroApenasFirebase(payload) {
    const headers = await obterHeadersAuth();
    const resp = await fetch(API_CRIAR_USUARIO, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    const dados = await resp.json().catch(() => ({}));
    if (!resp.ok || !dados.uid) {
      throw new Error(dados.erro || dados.message || 'Falha ao criar conta no Firebase.');
    }

    return dados;
  }

  async function excluirUsuarioFirebase({ uid, email }) {
    const headers = await obterHeadersAuth();
    const resp = await fetch(API_EXCLUIR_USUARIO, {
      method: 'POST',
      headers,
      body: JSON.stringify({ uid, email })
    });

    const dados = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(dados.erro || dados.message || 'Falha ao excluir usuário no Firebase Auth.');
    }

    return dados;
  }

  function filtrarContasFirebase(contas) {
    if (!Array.isArray(contas)) return [];
    return contas
      .filter(temUidFirebase)
      .map((c) => ({ ...c, syncFirebase: true }));
  }

  function purgarContasLocais() {
    const corpo = window.NaReguaCorpo;
    if (!corpo?.lerContas || !corpo?.salvarContas) return 0;

    const atuais = corpo.lerContas() || [];
    const filtradas = filtrarContasFirebase(atuais);
    const removidas = atuais.length - filtradas.length;

    if (removidas > 0) {
      corpo.salvarContas(filtradas);
      window.NaReguaSync?.forcarSyncContas?.();
    }

    return removidas;
  }

  window.NaReguaFirebaseGuard = {
    temUidFirebase,
    criarBarbeiroApenasFirebase,
    excluirUsuarioFirebase,
    filtrarContasFirebase,
    purgarContasLocais
  };
})();