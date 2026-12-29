(function () {
  const API_CRIAR_USUARIO = 'https://na-regua-pix-api-v1.vercel.app/api/criar-usuario';
  const API_EXCLUIR_USUARIO = 'https://na-regua-pix-api-v1.vercel.app/api/excluir-usuario';

  function parecerUidFirebase(valor) {
    return /^[A-Za-z0-9]{20,}$/.test(String(valor || '').trim());
  }

  function temUidFirebase(conta) {
    if (!conta || conta.syncFirebase === false) return false;
    if (String(conta.firebaseUid || '').trim()) return true;
    return conta.syncFirebase === true && parecerUidFirebase(conta.id);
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
      .map((c) => ({
        ...c,
        firebaseUid: String(c.firebaseUid || c.id || '').trim(),
        syncFirebase: true
      }));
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
```[cite: 10, 33]

---

### 3. `escolhaid.js` (completo)

```javascript
(function () {
  const CHAVE_BARBEARIA_ID = 'naregua_cliente_barbearia_id_v2';
  const CHAVE_EXIGIR_ID = 'naregua_cliente_exigir_id_v2';

  function lerJson(chave, fallback) {
    try {
      const raw = localStorage.getItem(chave);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function salvarJson(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch (_) {}
  }

  function normalizar(v) {
    return String(v || '').trim().toLowerCase().replace(/^@+/, '');
  }

  function ehClienteOuVisitante(sessao) {
    if (!sessao) return true;
    const p = normalizar(sessao.perfil || sessao.role || '');
    return p === 'cliente' || p === 'visitante' || p === 'guest' || Boolean(sessao.visitante);
  }

  function obterBarbeiros() {
    const contas = window.NaReguaCorpo?.lerContas?.() || [];
    const mapa = new Map();

    contas
      .filter((c) => c && c.perfil === 'barbeiro')
      .forEach((c) => {
        const id = normalizar(c.barbeiroId || c.usuario || c.id);
        if (!id || mapa.has(id)) return;
        mapa.set(id, {
          id,
          nome: String(c.barbearia || c.nome || c.usuario || id).trim()
        });
      });

    return Array.from(mapa.values());
  }

  function exigirEscolhaParaSessao(sessao) {
    if (!ehClienteOuVisitante(sessao)) return false;
    const barbeiros = obterBarbeiros();
    if (!barbeiros.length) return false;

    const forcar = localStorage.getItem(CHAVE_EXIGIR_ID) === 'true';
    if (forcar) return true;

    const idSalvo = normalizar(lerJson(CHAVE_BARBEARIA_ID, ''));
    if (!idSalvo) return true;
    return !barbeiros.some((b) => b.id === idSalvo);
  }

  function marcarExigirEscolha(exigir = true) {
    if (exigir) {
      localStorage.setItem(CHAVE_EXIGIR_ID, 'true');
      salvarJson(CHAVE_BARBEARIA_ID, '');
    } else {
      localStorage.setItem(CHAVE_EXIGIR_ID, 'false');
    }
  }

  function confirmarBarbeariaId(idOuNome) {
    const limpo = normalizar(idOuNome);
    const barbeiros = obterBarbeiros();
    const existe = barbeiros.find(
      (b) => b.id === limpo || normalizar(b.nome) === limpo
    );
    if (!existe) return null;

    salvarJson(CHAVE_BARBEARIA_ID, existe.id);
    localStorage.setItem(CHAVE_EXIGIR_ID, 'false');
    document.dispatchEvent(
      new CustomEvent('naregua:id-barbearia-confirmado', { detail: { barbeiroId: existe.id } })
    );
    return existe;
  }

  function renderizarNaSecao(sec, forcarAbertura = false) {
    const sessao = window.NaReguaCorpo?.obterSessao?.();
    if (!sec) return false;
    if (!forcarAbertura && !exigirEscolhaParaSessao(sessao)) return false;

    const barbeiros = obterBarbeiros();
    if (!barbeiros.length) return false;

    sec.innerHTML = `
      <article class="cartao-corpo">
        <h2>Pesquisar ID da Barbearia</h2>
        <p>
          Digite ou escolha o <strong>ID (ou nome) da barbearia</strong> para liberar o check-in e o PIX.
        </p>

        <form id="formEscolhaId" class="auth-form" style="margin-top:14px;">
          <label class="auth-campo">
            <span>Pesquisar ID</span>
            <input
              type="search"
              id="inputEscolhaId"
              list="datalistEscolhaIds"
              placeholder="ex: barbearia-centro"
              autocomplete="off"
              required
            />
            <datalist id="datalistEscolhaIds">
              ${barbeiros.map((b) => `<option value="${b.id}">${b.nome}</option>`).join('')}
            </datalist>
          </label>
          <div id="erroEscolhaId" class="auth-erro"></div>
          <button type="submit" class="auth-submit">Confirmar ID e ir para Check-in</button>
        </form>

        <div style="margin-top:12px;">
          <small>IDs disponíveis:</small>
          <div id="chipsEscolhaId" class="subfiltros-barra" style="margin-top:6px;"></div>
        </div>
      </article>
    `;

    const input = document.getElementById('inputEscolhaId');
    const chips = document.getElementById('chipsEscolhaId');
    const erro = document.getElementById('erroEscolhaId');

    function atualizarChips() {
      if (!chips) return;
      const termo = normalizar(input?.value);
      const filtrados = termo
        ? barbeiros.filter(
            (b) => b.id.includes(termo) || normalizar(b.nome).includes(termo)
          )
        : barbeiros;
      const lista = filtrados.length ? filtrados : barbeiros;
      chips.innerHTML = lista
        .map(
          (b) => `<button type="button" class="subfiltro-chip" data-id="${b.id}">${b.nome} (${b.id})</button>`
        )
        .join('');
      chips.querySelectorAll('[data-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (input) input.value = btn.dataset.id || '';
          if (erro) erro.textContent = '';
        });
      });
    }

    input?.addEventListener('input', atualizarChips);
    atualizarChips();

    document.getElementById('formEscolhaId')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const confirmado = confirmarBarbeariaId(input?.value);
      if (!confirmado) {
        if (erro) {
          erro.textContent = `ID não encontrado. Use: ${barbeiros.map((b) => `${b.nome} (${b.id})`).join(', ')}.`;
        }
        return;
      }
      window.NaReguaCliente?.definirCatalogo?.('checkin');
      window.NaReguaCliente?.renderizar?.();
    });

    return true;
  }

  function abrirTelaTroca() {
    marcarExigirEscolha(true);
    const sec = document.getElementById('aba-cliente');
    if (sec) {
      sec.classList.remove('oculto');
      renderizarNaSecao(sec, true);
    }
  }

  document.addEventListener('click', (ev) => {
    const btn = ev.target?.closest('#btnTrocarBarbearia, #btnTrocarId, [data-acao="trocar-id"]');
    if (!btn) return;
    ev.preventDefault();
    abrirTelaTroca();
  });

  document.addEventListener('naregua:sessao-alterada', (ev) => {
    const sessao = ev?.detail?.sessao || window.NaReguaCorpo?.obterSessao?.();
    if (!exigirEscolhaParaSessao(sessao)) return;
    const sec = document.getElementById('aba-cliente');
    if (!sec) return;
    window.NaReguaRodape?.ativarAba?.('aba-cliente', { catalogo: 'checkin' });
    renderizarNaSecao(sec);
  });

  window.NaReguaEscolhaId = {
    exigirParaSessao: exigirEscolhaParaSessao,
    marcarExigir: marcarExigirEscolha,
    confirmar: confirmarBarbeariaId,
    renderizarNaSecao,
    abrirTelaTroca
  };
})();
