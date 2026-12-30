(function () {
  const D = window.NaReguaCorpoDados;
  const AD = window.NaReguaAdminDados;
  if (!D) return;

  let modoTvAtivo = false;
  let menuTemaAberto = false;
  let menuTamFonteAberto = false;
  let menuFamFonteAberto = false;
  let opcoesClienteAberto = true;
  let opcoesGeraisAberto = true;
  let valorPlanoBarbeiroCache = 25.9;

  function escaparHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function carregarValorPlanoBarbeiro() {
    try {
      const db = window.NaReguaSync?.db || window.firebase?.firestore?.();
      if (!db) return valorPlanoBarbeiroCache;
      const snap = await db.collection('config').doc('planos').get();
      if (snap.exists) {
        const v = Number(snap.data()?.valorBarbeiro);
        if (Number.isFinite(v) && v >= 1) {
          valorPlanoBarbeiroCache = v;
        }
      }
    } catch (_) {}
    return valorPlanoBarbeiroCache;
  }

  function formatarValorPlano(v) {
    return Number(v || 25.9).toFixed(2).replace('.', ',');
  }

  function abrirModalEsqueciSenha() {
    let backdrop = document.getElementById('modalRecuperarSenha');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'modalRecuperarSenha';
      backdrop.className = 'modal-conta-backdrop oculto';
      document.body.appendChild(backdrop);
    }

    backdrop.innerHTML = `
      <div class="modal-conta-card" role="dialog" aria-modal="true" aria-label="Recuperar senha">
        <div class="modal-conta-topo">
          <h2>Redefinir senha</h2>
          <button type="button" id="btnFecharRecupX" class="btn-acao-sm btn-editar">✕</button>
        </div>
        <p style="margin:0 0 12px;color:var(--texto-secundario);font-size:0.88rem;">
          Informe o e-mail cadastrado na sua conta para receber o link oficial de redefinição do Firebase.
        </p>
        <form id="formRecupSenha" class="auth-form">
          <label class="auth-campo"><span>E-mail cadastrado</span><input type="email" id="recupEmail" required placeholder="voce@email.com" /></label>
          <div id="recupMsg" class="auth-erro"></div>
          <div class="conta-acoes-stack">
            <button type="submit" class="auth-submit">Enviar link de redefinição</button>
            <button type="button" id="btnFecharRecup" class="auth-aba">Cancelar</button>
          </div>
        </form>
      </div>
    `;

    backdrop.classList.remove('oculto');
    const fechar = () => backdrop.classList.add('oculto');

    backdrop.querySelector('#btnFecharRecupX')?.addEventListener('click', fechar);
    backdrop.querySelector('#btnFecharRecup')?.addEventListener('click', fechar);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) fechar();
    });

    backdrop.querySelector('#formRecupSenha')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = D.normalizarEmail(backdrop.querySelector('#recupEmail')?.value);
      const msgEl = backdrop.querySelector('#recupMsg');
      const auth = D.obterAuthFirebase();

      if (!email) {
        if (msgEl) {
          msgEl.style.color = '#f87171';
          msgEl.textContent = 'Informe um e-mail válido.';
        }
        return;
      }

      if (!auth) {
        if (msgEl) {
          msgEl.style.color = '#f87171';
          msgEl.textContent = 'Firebase Auth não inicializado.';
        }
        return;
      }

      try {
        await auth.sendPasswordResetEmail(email);
        window.NaReguaSons?.tocar('sucesso');
        if (msgEl) {
          msgEl.style.color = '#4ade80';
          msgEl.textContent = 'Link enviado! Verifique a caixa de entrada e o spam.';
        }
        setTimeout(fechar, 1400);
      } catch (_) {
        window.NaReguaSons?.tocar('erro');
        if (msgEl) {
          msgEl.style.color = '#f87171';
          msgEl.textContent = 'Não foi possível enviar. Verifique se o e-mail está correto.';
        }
      }
    });
  }

  function renderizarModoTv() {
    let overlay = document.getElementById('modoTvOverlay');
    if (!modoTvAtivo) {
      overlay?.remove();
      return;
    }

    const fila = D.lerJson(D.chaves.fila, []);
    const atual = fila[0] || null;
    const proximo = fila[1] || null;

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'modoTvOverlay';
      overlay.className = 'modal-conta-backdrop';
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
      <div class="modal-conta-card" style="width:min(100%,680px);text-align:center;">
        <div class="modal-conta-topo">
          <h2>📺 Modo TV · Na Régua</h2>
          <button type="button" id="btnFecharTv" class="btn-acao-sm btn-editar">✕</button>
        </div>
        <div class="destaque-cadeira">
          <div class="destaque-cadeira-tag">NA CADEIRA AGORA</div>
          <div class="destaque-cadeira-nome" style="font-size:2rem;">${atual ? escaparHtml(atual.nome) : 'Cadeira livre'}</div>
          <div class="destaque-cadeira-sub">${atual ? `${escaparHtml(atual.servicoNome || 'Corte Social')}${atual.barbeiroId ? ` · ${escaparHtml(atual.barbeiroId)}` : ''}` : 'A aguardar próximo cliente'}</div>
        </div>
        <div class="proximo-box" style="margin-top:14px;">
          <div>
            <small>Próximo</small>
            <strong>${proximo ? escaparHtml(proximo.nome) : 'Nenhum'}</strong>
          </div>
          <span class="subfiltro-chip ativo">${fila.length} na fila</span>
        </div>
      </div>
    `;

    overlay.querySelector('#btnFecharTv')?.addEventListener('click', () => {
      modoTvAtivo = false;
      renderizarModoTv();
    });
}

  async function abrirModalVirarBarbeiro(sessao) {
    const valorPlano = await carregarValorPlanoBarbeiro();
    const valorTxt = formatarValorPlano(valorPlano);

    let backdrop = document.getElementById('modalVirarBarbeiro');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'modalVirarBarbeiro';
      backdrop.className = 'modal-conta-backdrop oculto';
      document.body.appendChild(backdrop);
    }

    const fechar = () => backdrop.classList.add('oculto');

    backdrop.innerHTML = `
      <div class="modal-conta-card" role="dialog" aria-modal="true" aria-label="Virar Barbeiro">
        <div class="modal-conta-topo">
          <h2>💈 Virar Barbeiro</h2>
          <button type="button" id="btnFecharVirarBarbX" class="btn-acao-sm btn-editar">✕</button>
        </div>
        <p style="font-size:0.86rem;opacity:0.85;margin-top:4px;">
          Plano Barbeiro: <strong>R$ ${valorTxt} / 30 dias</strong>. Após o pagamento via PIX, a sua conta é promovida automaticamente!
        </p>
        <form id="formVirarBarbeiro" class="auth-form" style="margin-top:10px;">
          <label class="auth-campo">
            <span>Nome da barbearia *</span>
            <input type="text" id="virarBarbNome" required placeholder="ex: Barbearia da Ashley" />
          </label>
          <label class="auth-campo">
            <span>ID da barbearia (link) *</span>
            <input type="text" id="virarBarbId" required placeholder="ex: barbearia-da-ashley" />
          </label>
          <div id="virarBarbMsg" class="auth-erro"></div>
          <div class="conta-acoes-stack" style="margin-top:8px;">
            <button type="submit" id="btnGerarPixVirarBarb" class="auth-submit">Pagar R$ ${valorTxt} via PIX</button>
            <button type="button" id="btnCancelarVirarBarb" class="auth-aba">Cancelar</button>
          </div>
        </form>
        <div id="areaQrVirarBarb" style="text-align:center;margin-top:12px;"></div>
      </div>
    `;

    backdrop.classList.remove('oculto');
    backdrop.querySelector('#btnFecharVirarBarbX')?.addEventListener('click', fechar);
    backdrop.querySelector('#btnCancelarVirarBarb')?.addEventListener('click', fechar);
    backdrop.onclick = (ev) => {
      if (ev.target === backdrop) fechar();
    };

    backdrop.querySelector('#formVirarBarbeiro')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nomeBarbearia = backdrop.querySelector('#virarBarbNome')?.value.trim();
      const barbeiroId = backdrop.querySelector('#virarBarbId')?.value.trim();
      const msgEl = backdrop.querySelector('#virarBarbMsg');
      const areaQr = backdrop.querySelector('#areaQrVirarBarb');
      const btn = backdrop.querySelector('#btnGerarPixVirarBarb');

      if (!nomeBarbearia || !barbeiroId) {
        window.NaReguaSons?.tocar('erro');
        if (msgEl) msgEl.textContent = 'Preencha o nome e o ID da barbearia.';
        return;
      }

      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Gerando PIX...';
      }
      if (msgEl) msgEl.textContent = '';

      try {
        const resposta = await fetch('https://na-regua-pix-api-v1.vercel.app/api/criar-pix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            valor: valorPlano,
            descricao: 'Plano Barbeiro Na Régua (30 dias)',
            uid: sessao.firebaseUid || sessao.id,
            email: sessao.email || 'cliente@naregua.app',
            nomeBarbearia,
            barbeiroId
          })
        });

        const dados = await resposta.json().catch(() => ({}));
        if (!resposta.ok) {
          throw new Error(dados.erro || dados.message || 'Não foi possível gerar o PIX.');
        }

        window.NaReguaSons?.tocar('sucesso');

        const qrBase64 = dados.qrCodeBase64 || dados.qr_code_base64 || '';
        const copiaCola = dados.copiaECola || dados.qr_code || '';

        const img = qrBase64
          ? `<img src="data:image/png;base64,${qrBase64}" alt="QR Code PIX" style="width:200px;height:200px;border-radius:12px;background:#fff;padding:8px;margin:8px auto;display:block;" />`
          : '';

        if (areaQr) {
          areaQr.innerHTML = `
            ${img}
            <textarea readonly rows="3" style="width:100%;font-size:0.78rem;padding:8px;border-radius:8px;border:1px solid var(--borda-suave);background:rgba(0,0,0,0.2);color:inherit;">${escaparHtml(copiaCola)}</textarea>
            <button type="button" id="btnCopiarPixVirarBarb" class="auth-submit" style="margin-top:8px;">Copiar código PIX</button>
            <p style="font-size:0.8rem;opacity:0.8;margin-top:8px;">Assim que você pagar, esta tela muda automaticamente para o painel de Barbeiro!</p>
          `;
          areaQr.querySelector('#btnCopiarPixVirarBarb')?.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(copiaCola);
              window.NaReguaSons?.tocar('entrar');
              const btnCopiar = areaQr.querySelector('#btnCopiarPixVirarBarb');
              if (btnCopiar) btnCopiar.textContent = 'Código PIX copiado!';
            } catch (_) {}
          });
        }
        if (btn) btn.textContent = 'PIX gerado!';
      } catch (err) {
        window.NaReguaSons?.tocar('erro');
        if (msgEl) msgEl.textContent = err.message || 'Erro ao gerar PIX.';
        if (btn) {
          btn.disabled = false;
          btn.textContent = `Pagar R$ ${valorTxt} via PIX`;
        }
      }
    });
  }

  async function abrirContaModal() {
    const sessao = D.obterSessao();
    if (!sessao) return;

    await carregarValorPlanoBarbeiro();
    const valorTxt = formatarValorPlano(valorPlanoBarbeiroCache);

    const contas = D.lerContas();
    const contaAtual =
      contas.find((c) => D.normalizarUsuario(c.usuario) === D.normalizarUsuario(sessao.usuario)) || sessao;

    let backdrop = document.getElementById('modalContaBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'modalContaBackdrop';
      backdrop.className = 'modal-conta-backdrop oculto';
      document.body.appendChild(backdrop);
    }

    const fotoAtual = contaAtual.foto || sessao.foto || './img/logo.jpeg';
    const cpfValor = contaAtual.cpf || sessao.cpf || 'Não informado';
    const temCpf = Boolean(contaAtual.cpf || sessao.cpf);

    backdrop.innerHTML = `
      <div class="modal-conta-card" role="dialog" aria-modal="true" aria-label="Sua Conta">
        <div class="modal-conta-topo">
          <h2>Sua Conta</h2>
          <button type="button" id="btnFecharContaX" class="btn-acao-sm btn-editar">✕</button>
        </div>

        <div class="conta-avatar-box">
          <img id="contaAvatarPreview" src="${escaparHtml(fotoAtual)}" alt="Foto de perfil" class="conta-avatar-img" onerror="this.style.display='none'" />
          <div>
            <strong>${escaparHtml(contaAtual.nome || sessao.nome || 'Utilizador')}</strong>
            <div class="fila-card-meta">${sessao.visitante ? 'Modo visitante' : `Perfil: ${escaparHtml(sessao.perfil)}`}</div>
            <label class="btn-acao-sm btn-editar" style="display:inline-block;margin-top:6px;">
              📷 Trocar foto
              <input type="file" id="contaFotoInput" accept="image/*" style="display:none;" />
            </label>
          </div>
        </div>

        <form id="formEditarConta" class="auth-form">
          <label class="auth-campo"><span>CPF (não pode ser editado)</span><input type="text" value="${escaparHtml(cpfValor)}" ${temCpf ? 'disabled' : 'readonly'} /></label>
          <label class="auth-campo"><span>Nome</span><input type="text" id="contaNome" value="${escaparHtml(contaAtual.nome || sessao.nome || '')}" required /></label>
          <label class="auth-campo"><span>WhatsApp</span><input type="text" id="contaWhatsapp" value="${escaparHtml(contaAtual.whatsapp || '')}" placeholder="(21) 99999-9999" /></label>
          <label class="auth-campo"><span>E-mail</span><input type="email" id="contaEmail" value="${escaparHtml(contaAtual.email || '')}" placeholder="voce@email.com" /></label>
          <label class="auth-campo"><span>Nova Senha no Firebase (deixe vazio para manter)</span><input type="password" id="contaNovaSenha" placeholder="Mínimo 6 caracteres" /></label>
          <div id="contaMsg" class="auth-erro"></div>

          <div class="conta-acoes-stack">
            <button type="submit" class="auth-submit">💾 Salvar Perfil</button>
            ${
              sessao.perfil === 'cliente' && !sessao.visitante
                ? `<button type="button" id="btnVirarBarbeiroModal" class="auth-aba" style="color:#4ade80;border-color:rgba(74,222,128,0.45);">💈 Virar Barbeiro (R$ ${valorTxt} / 30 dias)</button>`
                : ''
            }
            <div class="conta-linha-dupla">
              <button type="button" id="btnSairContaModal" class="auth-aba">🚪 Sair</button>
              <button type="button" id="btnFecharContaModal" class="auth-aba">Fechar</button>
            </div>
            <button type="button" id="btnExcluirContaModal" class="btn-perigo-conta">🗑️ Excluir a minha conta permanentemente</button>
          </div>
        </form>
      </div>
    `;

    backdrop.classList.remove('oculto');

    let fotoPendente = contaAtual.foto || sessao.foto || null;
    backdrop.querySelector('#contaFotoInput')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        fotoPendente = String(reader.result || '');
        const img = backdrop.querySelector('#contaAvatarPreview');
        if (img && fotoPendente) {
          img.src = fotoPendente;
          img.style.display = 'block';
        }
      };
      reader.readAsDataURL(file);
    });

    const fechar = () => backdrop.classList.add('oculto');
    backdrop.querySelector('#btnFecharContaX')?.addEventListener('click', fechar);
    backdrop.querySelector('#btnFecharContaModal')?.addEventListener('click', fechar);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) fechar();
    });

    backdrop.querySelector('#btnVirarBarbeiroModal')?.addEventListener('click', () => {
      fechar();
      abrirModalVirarBarbeiro(sessao);
    });

    backdrop.querySelector('#btnSairContaModal')?.addEventListener('click', () => {
      fechar();
      window.NaReguaCorpo?.definirSessao?.(null);
    });

    backdrop.querySelector('#formEditarConta')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nome = backdrop.querySelector('#contaNome')?.value.trim();
      const whatsapp = backdrop.querySelector('#contaWhatsapp')?.value.trim();
      const email = D.normalizarEmail(backdrop.querySelector('#contaEmail')?.value);
      const novaSenha = String(backdrop.querySelector('#contaNovaSenha')?.value || '').trim();
      const msgEl = backdrop.querySelector('#contaMsg');

      if (!nome) {
        window.NaReguaSons?.tocar('erro');
        if (msgEl) msgEl.textContent = 'Informe o seu nome.';
        return;
      }

      const auth = D.obterAuthFirebase();
      if (novaSenha) {
        if (novaSenha.length < 6) {
          window.NaReguaSons?.tocar('erro');
          if (msgEl) {
            msgEl.style.color = '#f87171';
            msgEl.textContent = 'A nova senha no Firebase precisa ter pelo menos 6 caracteres.';
          }
          return;
        }
        if (auth?.currentUser) {
          try {
            await auth.currentUser.updatePassword(novaSenha);
          } catch (_) {
            window.NaReguaSons?.tocar('erro');
            if (msgEl) {
              msgEl.style.color = '#f87171';
              msgEl.textContent = 'Por segurança, saia e entre novamente antes de trocar a senha.';
            }
            return;
          }
        }
      }

      const lista = D.lerContas();
      const idx = lista.findIndex((c) => D.normalizarUsuario(c.usuario) === D.normalizarUsuario(sessao.usuario));
      const atualizada = D.limparSenhaSeSincronizado({
        ...(idx >= 0 ? lista[idx] : contaAtual),
        nome,
        whatsapp,
        email: email || contaAtual.email || '',
        foto: fotoPendente || contaAtual.foto || null
      });
      if (idx >= 0) lista[idx] = atualizada;
      D.salvarContas(lista);

      if (auth?.currentUser) {
        D.espelharContaAutenticadaNoEstado(auth.currentUser, atualizada);
      }

      window.NaReguaCorpo?.definirSessao?.({
        ...sessao,
        nome: atualizada.nome,
        whatsapp: atualizada.whatsapp,
        email: atualizada.email,
        foto: atualizada.foto
      });

      window.NaReguaSons?.tocar('sucesso');
      if (msgEl) {
        msgEl.style.color = '#4ade80';
        msgEl.textContent = 'Perfil salvo.';
      }
      setTimeout(fechar, 450);
    });

    backdrop.querySelector('#btnExcluirContaModal')?.addEventListener('click', async () => {
      const msgEl = backdrop.querySelector('#contaMsg');
      if (sessao.visitante) {
        fechar();
        window.NaReguaCorpo?.definirSessao?.(null);
        return;
      }
      if (!window.confirm('Deseja mesmo excluir esta conta permanentemente?')) return;
      const auth = D.obterAuthFirebase();
      try {
        if (auth?.currentUser) await auth.currentUser.delete();
      } catch (err) {
        if (msgEl) {
          msgEl.style.color = '#f87171';
          msgEl.textContent =
            err?.code === 'auth/requires-recent-login'
              ? 'Entre novamente para confirmar a exclusão da conta.'
              : 'Não foi possível excluir a conta no Firebase.';
        }
        return;
      }
      const restante = D.lerContas().filter(
        (c) => D.normalizarUsuario(c.usuario) !== D.normalizarUsuario(sessao.usuario)
      );
      D.salvarContas(restante);
      fechar();
      window.NaReguaCorpo?.definirSessao?.(null);
    });
  }

  function itemVisivelNaCaixa(item, sessao) {
    if (!item || !sessao) return false;
    if (sessao.perfil === 'admin') return true;
    const destinoPerfil = item.destinoPerfil || 'todos';
    const user = D.normalizarUsuario(sessao.usuario);
    return (
      destinoPerfil === 'todos' ||
      destinoPerfil === sessao.perfil ||
      (item.destinoUsuario && D.normalizarUsuario(item.destinoUsuario) === user)
    );
  }

  function renderizarCaixaHtml(sessao) {
    const todas = D.lerJson(D.chaves.caixaEntrada, []);
    const visiveis = (Array.isArray(todas) ? todas : []).filter((item) => itemVisivelNaCaixa(item, sessao));

    return `
      <div class="painel-stack">
        <article class="cartao-corpo">
          <div class="painel-topo">
            <h2>Caixa de entrada</h2>
            <button type="button" class="btn-acao-sm btn-remover btn-limpar-caixa">Limpar caixa</button>
          </div>
          <p>Notificações e avisos recebidos no site (fila, mensalidade e alertas).</p>
          <ul class="painel-lista">
            ${
              visiveis.length
                ? visiveis
                    .slice(0, 40)
                    .map((m) => {
                      const remetente = m.remetente || m.origem || 'Sistema';
                      const assunto = m.assunto || m.titulo || 'Aviso';
                      const corpo = m.corpo || m.mensagem || '';
                      const ts = m.criadaEm ?? m.timestamp ?? Date.now();
                      const tipoTag = m.tipo && m.tipo !== 'padrao' ? ` · ${m.tipo}` : '';
                      return `
                        <li class="painel-item ${m.lida ? '' : 'nao-lida'}">
                          <div class="painel-item-topo">
                            <span>${escaparHtml(remetente + tipoTag)}</span>
                            <span>${D.formatarHora(ts)}</span>
                          </div>
                          <strong>${escaparHtml(assunto)}</strong>
                          <span>${escaparHtml(corpo)}</span>
                        </li>
                      `;
                    })
                    .join('')
                : '<li class="painel-item"><span>Caixa de entrada vazia.</span></li>'
            }
          </ul>
        </article>
      </div>
    `;
  }

  function renderizarPaineisComuns() {
    const sessao = D.obterSessao();
    const secNotif = document.getElementById('aba-notificacoes');
    const secInbox = document.getElementById('aba-inbox');
    const secConfig = document.getElementById('aba-config');

    if (secNotif && sessao) {
      secNotif.innerHTML = renderizarCaixaHtml(sessao);
      secNotif.querySelector('.btn-limpar-caixa')?.addEventListener('click', D.limparCaixaEntrada);
    }

    if (secInbox && sessao) {
      secInbox.innerHTML = renderizarCaixaHtml(sessao);
      secInbox.querySelector('.btn-limpar-caixa')?.addEventListener('click', D.limparCaixaEntrada);
    }

    if (secConfig && sessao) {
      const cfgApp = D.obterConfigApp();
      const temaAtual = D.obterTema();
      const tamAtualId = D.obterFonteTam();
      const famAtualId = D.obterFonteFam();

      const infoTemaAtual = D.TEMAS[temaAtual] || D.TEMAS.dark;
      const infoTamAtual = D.TAMANHOS_FONTE.find((f) => f.id === tamAtualId) || D.TAMANHOS_FONTE[1];
      const infoFamAtual = D.FAMILIAS_FONTE.find((f) => f.id === famAtualId) || D.FAMILIAS_FONTE[0];
      const permissaoNativa = 'Notification' in window ? Notification.permission : 'indisponível';
      const statusNotifTexto =
        permissaoNativa === 'granted'
          ? 'Ativada ✅'
          : permissaoNativa === 'denied'
            ? 'Bloqueada no navegador'
            : permissaoNativa === 'default'
              ? 'Toque para ativar os alertas da fila'
              : 'Não suportado neste navegador';
      const isCliente = sessao.perfil === 'cliente';

      secConfig.innerHTML = `
        <div class="painel-stack">
          <article class="cartao-corpo">
            <h2>Configuração</h2>
            <p>Aparência, fonte, monitor TV, notificações e sessão.</p>

            <div class="config-sec-header" style="cursor:default;margin-top:12px;">
              <span>🎨 APARÊNCIA E TEMAS</span>
            </div>

            <div class="tema-dropdown-wrap">
              <button type="button" id="btnToggleTemas" class="tema-select-bar" aria-expanded="${menuTemaAberto ? 'true' : 'false'}">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <span style="display:flex;gap:4px;flex:0 0 auto;">
                    <span style="width:14px;height:14px;border-radius:999px;background:${infoTemaAtual.cores[0]};border:1px solid #8886;"></span>
                    <span style="width:14px;height:14px;border-radius:999px;background:${infoTemaAtual.cores[1]};border:1px solid #8886;"></span>
                  </span>
                  <div style="min-width:0;">
                    <strong style="display:block;">Tema: ${infoTemaAtual.nome}</strong>
                    <span class="fila-card-meta">${infoTemaAtual.desc} · Toque para trocar</span>
                  </div>
                </div>
                <span class="tema-seta ${menuTemaAberto ? 'aberta' : ''}">▾</span>
              </button>
              ${
                menuTemaAberto
                  ? `
                <div class="config-temas-grid">
                  ${Object.entries(D.TEMAS)
                    .map(
                      ([id, t]) => `
                    <button type="button" class="config-tema-card ${temaAtual === id ? 'ativo' : ''}" data-tema="${id}">
                      <div>
                        <strong>${t.nome}</strong>
                        <div class="fila-card-meta">${t.desc}</div>
                      </div>
                      <span style="display:flex;gap:4px;">
                        <span style="width:14px;height:14px;border-radius:999px;background:${t.cores[0]};border:1px solid #8886;"></span>
                        <span style="width:14px;height:14px;border-radius:999px;background:${t.cores[1]};border:1px solid #8886;"></span>
                      </span>
                    </button>
                  `
                    )
                    .join('')}
                </div>
              `
                  : ''
              }
            </div>

            <div class="tema-dropdown-wrap">
              <button type="button" id="btnToggleTamFonte" class="tema-select-bar" aria-expanded="${menuTamFonteAberto ? 'true' : 'false'}">
                <div style="min-width:0;">
                  <strong style="display:block;">Tamanho da fonte: ${infoTamAtual.rotulo}</strong>
                  <span class="fila-card-meta">${infoTamAtual.desc} · Toque para trocar</span>
                </div>
                <span class="tema-seta ${menuTamFonteAberto ? 'aberta' : ''}">▾</span>
              </button>
              ${
                menuTamFonteAberto
                  ? `
                <div class="config-temas-grid">
                  ${D.TAMANHOS_FONTE.map(
                    (f) => `
                    <button type="button" class="config-tema-card ${tamAtualId === f.id ? 'ativo' : ''}" data-fonte-tam="${f.id}">
                      <div>
                        <strong>${f.rotulo}</strong>
                        <div class="fila-card-meta">${f.desc}</div>
                      </div>
                    </button>
                  `
                  ).join('')}
                </div>
              `
                  : ''
              }
            </div>

            <div class="tema-dropdown-wrap">
              <button type="button" id="btnToggleFamFonte" class="tema-select-bar" aria-expanded="${menuFamFonteAberto ? 'true' : 'false'}">
                <div style="min-width:0;">
                  <strong style="display:block;">Tipo de fonte: ${infoFamAtual.nome}</strong>
                  <span class="fila-card-meta">Toque para trocar o estilo do texto</span>
                </div>
                <span class="tema-seta ${menuFamFonteAberto ? 'aberta' : ''}">▾</span>
              </button>
              ${
                menuFamFonteAberto
                  ? `
                <div class="config-temas-grid">
                  ${D.FAMILIAS_FONTE.map(
                    (f) => `
                    <button type="button" class="config-tema-card ${famAtualId === f.id ? 'ativo' : ''}" data-fonte-fam="${f.id}" style="font-family:${f.css};">
                      <div>
                        <strong>${f.nome}</strong>
                        <div class="fila-card-meta">Exemplo de texto Na Régua</div>
                      </div>
                    </button>
                  `
                  ).join('')}
                </div>
              `
                  : ''
              }
            </div>

            <div class="painel-lista" style="margin-top:14px;">
              <strong>📺 EXIBIÇÃO PARA MONITOR / TV</strong>
              <button type="button" id="btnAbrirModoTv" class="auth-aba ativa">📺 Abrir Modo TV</button>
              <button type="button" id="btnParearSmartTv" class="auth-aba" style="margin-top:8px;">🔗 Parear com Smart TV</button>
            </div>

            ${
              isCliente
                ? `
              <div class="painel-lista" style="margin-top:14px;">
                <button type="button" id="btnToggleOpcoesCliente" class="config-sec-header" aria-expanded="${opcoesClienteAberto ? 'true' : 'false'}">
                  <span>👤 OPÇÕES DO CLIENTE</span>
                  <span class="tema-seta ${opcoesClienteAberto ? 'aberta' : ''}">▾</span>
                </button>
                ${
                  opcoesClienteAberto
                    ? `
                  <label class="config-check-linha">
                    <input type="checkbox" id="chkVibrarProximo" ${cfgApp.vibrarProximo ? 'checked' : ''} />
                    <span>Vibrar telemóvel quando estiver próximo ou na sua vez</span>
                  </label>
                  <label class="config-check-linha">
                    <input type="checkbox" id="chkHorarioEstimado" ${cfgApp.mostrarHorarioEstimado ? 'checked' : ''} />
                    <span>Mostrar horário estimado de atendimento na fila</span>
                  </label>
                `
                    : ''
                }
              </div>
            `
                : ''
            }

            <div class="painel-lista" style="margin-top:14px;">
              <button type="button" id="btnToggleOpcoesGerais" class="config-sec-header" aria-expanded="${opcoesGeraisAberto ? 'true' : 'false'}">
                <span>⚙️ OPÇÕES GERAIS (TODOS OS PERFIS)</span>
                <span class="tema-seta ${opcoesGeraisAberto ? 'aberta' : ''}">▾</span>
              </button>
              ${
                opcoesGeraisAberto
                  ? `
                <label class="config-check-linha">
                  <input type="checkbox" id="chkNotifSite" ${cfgApp.notificacaoCelular !== false ? 'checked' : ''} />
                  <span>Ativar notificações no site e telemóvel</span>
                </label>
                <label class="config-check-linha">
                  <input type="checkbox" id="chkSomAlerta" ${cfgApp.somAlerta !== false ? 'checked' : ''} />
                  <span>Tocar som suave ao receber alerta</span>
                </label>
                <label class="config-check-linha">
                  <input type="checkbox" id="chkConfirmarRemover" ${cfgApp.confirmarRemoverFila ? 'checked' : ''} />
                  <span>Pedir confirmação antes de remover cliente da fila</span>
                </label>
                <label class="config-check-linha">
                  <input type="checkbox" id="chkHistoricoSemana" ${cfgApp.historicoSemanaRelatorio ? 'checked' : ''} />
                  <span>Exibir histórico da semana no Relatório</span>
                </label>
              `
                  : ''
              }
            </div>

            <div class="painel-lista" style="margin-top:14px;">
              <div class="config-linha">
                <div>
                  <strong>Notificações do navegador</strong>
                  <span style="display:block;font-size:0.84rem;color:var(--texto-secundario);">${statusNotifTexto}</span>
                </div>
                ${
                  permissaoNativa === 'granted'
                    ? '<span class="admin-pill">OK</span>'
                    : '<button type="button" id="btnPermissaoNotif" class="btn-chamar">Ativar</button>'
                }
              </div>
            </div>

            <div class="conta-acoes-stack" style="margin-top:14px;">
              <button type="button" id="btnTrocarIdConfig" class="auth-aba">🔄 Trocar ID</button>
              <button type="button" id="btnSairConfig" class="btn-perigo-conta">🚪 Sair</button>
              <button type="button" id="btnConcluidoConfig" class="auth-submit">Concluído</button>
            </div>
          </article>
        </div>
      `;

      secConfig.querySelector('#btnToggleTemas')?.addEventListener('click', () => {
        menuTemaAberto = !menuTemaAberto;
        renderizarPaineisComuns();
      });
      secConfig.querySelectorAll('[data-tema]').forEach((btn) => {
        btn.addEventListener('click', () => {
          D.aplicarTema(btn.dataset.tema);
          menuTemaAberto = false;
          renderizarPaineisComuns();
        });
      });

      secConfig.querySelector('#btnToggleTamFonte')?.addEventListener('click', () => {
        menuTamFonteAberto = !menuTamFonteAberto;
        renderizarPaineisComuns();
      });
      secConfig.querySelectorAll('[data-fonte-tam]').forEach((btn) => {
        btn.addEventListener('click', () => {
          D.aplicarFonteTam(btn.dataset.fonteTam);
          menuTamFonteAberto = false;
          renderizarPaineisComuns();
        });
      });

      secConfig.querySelector('#btnToggleFamFonte')?.addEventListener('click', () => {
        menuFamFonteAberto = !menuFamFonteAberto;
        renderizarPaineisComuns();
      });
      secConfig.querySelectorAll('[data-fonte-fam]').forEach((btn) => {
        btn.addEventListener('click', () => {
          D.aplicarFonteFam(btn.dataset.fonteFam);
          menuFamFonteAberto = false;
          renderizarPaineisComuns();
        });
      });

      secConfig.querySelector('#btnToggleOpcoesCliente')?.addEventListener('click', () => {
        opcoesClienteAberto = !opcoesClienteAberto;
        renderizarPaineisComuns();
      });
      secConfig.querySelector('#btnToggleOpcoesGerais')?.addEventListener('click', () => {
        opcoesGeraisAberto = !opcoesGeraisAberto;
        renderizarPaineisComuns();
      });
      secConfig.querySelector('#btnAbrirModoTv')?.addEventListener('click', () => {
        modoTvAtivo = true;
        renderizarModoTv();
      });

      secConfig.querySelector('#btnParearSmartTv')?.addEventListener('click', async () => {
        const codigo = String(window.prompt('Digite o código de 6 dígitos que aparece na TV:') || '').trim();
        if (!codigo) return;
        const db = window.NaReguaSync?.db || window.firebase?.firestore?.();
        if (!db) {
          window.alert('Firebase não inicializado neste dispositivo.');
          return;
        }
        const barbeiroId = sessao.barbeiroId || D.normalizarUsuario(sessao.usuario);
        try {
          await db.collection('tv_pareamento').doc(codigo).set({
            status: 'pareado',
            barbeiroId,
            barbearia: sessao.barbearia || sessao.nome || '',
            pareadoEm: Date.now()
          }, { merge: true });
          window.NaReguaSons?.tocar('sucesso');
          window.alert('✅ TV pareada com sucesso! Ela já deve abrir a fila.');
        } catch (_) {
          window.NaReguaSons?.tocar('erro');
          window.alert('Não foi possível parear. Confira o código e sua conexão.');
        }
      });

      secConfig.querySelector('#chkVibrarProximo')?.addEventListener('change', (ev) => D.salvarConfigApp({ vibrarProximo: ev.target.checked }));
      secConfig.querySelector('#chkHorarioEstimado')?.addEventListener('change', (ev) => D.salvarConfigApp({ mostrarHorarioEstimado: ev.target.checked }));
      secConfig.querySelector('#chkNotifSite')?.addEventListener('change', (ev) => D.salvarConfigApp({ notificacaoCelular: ev.target.checked }));
      secConfig.querySelector('#chkSomAlerta')?.addEventListener('change', (ev) => {
        D.salvarConfigApp({ somAlerta: ev.target.checked });
        if (ev.target.checked) window.NaReguaSons?.tocar('entrar');
      });
      secConfig.querySelector('#chkConfirmarRemover')?.addEventListener('change', (ev) => D.salvarConfigApp({ confirmarRemoverFila: ev.target.checked }));
      secConfig.querySelector('#chkHistoricoSemana')?.addEventListener('change', (ev) => D.salvarConfigApp({ historicoSemanaRelatorio: ev.target.checked }));

      secConfig.querySelector('#btnPermissaoNotif')?.addEventListener('click', async () => {
        if (window.NaReguaAlerta?.pedirPermissao) {
          await window.NaReguaAlerta.pedirPermissao();
        } else if ('Notification' in window) {
          try {
            await Notification.requestPermission();
          } catch (_) {}
        }
        renderizarPaineisComuns();
      });
      secConfig.querySelector('#btnTrocarIdConfig')?.addEventListener('click', () => window.NaReguaCorpo?.definirSessao?.(null));
      secConfig.querySelector('#btnSairConfig')?.addEventListener('click', () => window.NaReguaCorpo?.definirSessao?.(null));
      secConfig.querySelector('#btnConcluidoConfig')?.addEventListener('click', () => {
        const abaVoltar =
          sessao.perfil === 'admin'
            ? 'aba-admin'
            : sessao.perfil === 'barbeiro'
              ? 'aba-barbeiro'
              : 'aba-cliente';
        window.NaReguaRodape?.ativarAba?.(abaVoltar);
      });
    }
  }

  document.addEventListener('naregua:caixa-atualizada', renderizarPaineisComuns);
  window.addEventListener('storage', (ev) => {
    if (ev.key === D.chaves.caixaEntrada || ev.key === D.chaves.notificacoes) {
      renderizarPaineisComuns();
    }
  });

  if (!window.NaReguaAdminModais && AD) {
    window.NaReguaAdminModais = {
      abrirModalDadosConta: (conta) => {
        if (!conta) return;
        window.alert(
          `Conta: ${conta.nome || conta.usuario || conta.id}\nPerfil: ${conta.perfil || 'cliente'}\nE-mail: ${conta.email || '—'}`
        );
      },
      abrirModalCadeiras: (barbeiroId, nomeBarbearia) => {
        const cadeiras = AD.obterCadeirasBarbearia?.(barbeiroId) || [];
        window.alert(`${nomeBarbearia || barbeiroId}: ${cadeiras.length} cadeira(s) registada(s).`);
      },
      fecharModalDinamico: () => {
        document.getElementById('nrModalAdminDinamico')?.remove();
      }
    };
  }

  window.NaReguaCorpoModais = {
    abrirModalEsqueciSenha,
    abrirModalVirarBarbeiro,
    renderizarModoTv,
    abrirContaModal,
    renderizarPaineisComuns
  };
})();