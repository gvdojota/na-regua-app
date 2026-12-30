(function () {
  const CHAVE_WIDGET_FECHADO = 'naregua_widget_apk_fechado_v1';

  function configurarWidgetApk() {
    const widget = document.getElementById('nrWidgetApk');
    const btnFechar = document.getElementById('btnFecharWidgetApk');
    if (!widget || widget.dataset.nrWidgetPronto === '1') return;
    widget.dataset.nrWidgetPronto = '1';

    if (sessionStorage.getItem(CHAVE_WIDGET_FECHADO) === '1') {
      widget.classList.add('oculto');
    }

    btnFechar?.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      widget.classList.add('oculto');
      sessionStorage.setItem(CHAVE_WIDGET_FECHADO, '1');
    });

    let arrastando = false;
    let offsetX = 0;
    let offsetY = 0;
    let moveu = false;

    widget.addEventListener('pointerdown', (ev) => {
      if (ev.target === btnFechar || btnFechar?.contains(ev.target)) return;
      arrastando = true;
      moveu = false;
      const rect = widget.getBoundingClientRect();
      offsetX = ev.clientX - rect.left;
      offsetY = ev.clientY - rect.top;
      widget.setPointerCapture?.(ev.pointerId);
    });

    widget.addEventListener('pointermove', (ev) => {
      if (!arrastando) return;
      const dx = Math.abs(ev.clientX - (widget.getBoundingClientRect().left + offsetX));
      const dy = Math.abs(ev.clientY - (widget.getBoundingClientRect().top + offsetY));
      if (dx > 3 || dy > 3) moveu = true;
      const maxX = Math.max(8, window.innerWidth - widget.offsetWidth - 8);
      const maxY = Math.max(8, window.innerHeight - widget.offsetHeight - 8);
      const left = Math.max(8, Math.min(maxX, ev.clientX - offsetX));
      const top = Math.max(8, Math.min(maxY, ev.clientY - offsetY));
      widget.style.left = `${left}px`;
      widget.style.top = `${top}px`;
      widget.style.right = 'auto';
      widget.style.bottom = 'auto';
    });

    const encerrarArraste = (ev) => {
      if (!arrastando) return;
      arrastando = false;
      try {
        widget.releasePointerCapture?.(ev.pointerId);
      } catch (_) {}
      if (moveu) {
        const link = widget.querySelector('a');
        if (link) {
          link.dataset.bloqueouClique = '1';
          setTimeout(() => delete link.dataset.bloqueouClique, 180);
        }
      }
    };

    widget.addEventListener('pointerup', encerrarArraste);
    widget.addEventListener('pointercancel', encerrarArraste);

    widget.querySelector('a')?.addEventListener('click', (ev) => {
      if (ev.currentTarget.dataset.bloqueouClique === '1') {
        ev.preventDefault();
      }
    });
  }

  function melhorarConfiguracao() {
    const modais = Array.from(document.querySelectorAll('.modal-conta-card, [role="dialog"]'));
    const modalConfig = modais.find((el) => /configura[cç][aã]o/i.test(el.textContent || ''));
    if (!modalConfig) return;

    const topo = modalConfig.querySelector('.modal-conta-topo');
    if (topo && !topo.querySelector('.nr-config-fechar-topo')) {
      const btnX = document.createElement('button');
      btnX.type = 'button';
      btnX.className = 'nr-config-fechar-topo';
      btnX.setAttribute('aria-label', 'Fechar configuração');
      btnX.textContent = '✕';
      btnX.addEventListener('click', () => {
        const btnConcluir = Array.from(modalConfig.querySelectorAll('button')).find((b) =>
          /conclu[ií]do|fechar/i.test(b.textContent || '')
        );
        if (btnConcluir) btnConcluir.click();
        else modalConfig.closest('.modal-conta-backdrop')?.classList.add('oculto');
      });
      topo.appendChild(btnX);
    }

    const secoes = Array.from(modalConfig.querySelectorAll('section, .cartao-corpo, fieldset'));
    let blocoTv = null;
    let blocoAparencia = null;

    secoes.forEach((sec) => {
      const texto = (sec.textContent || '').toLowerCase();
      if (!blocoTv && (texto.includes('modo tv') || texto.includes('smart tv'))) {
        blocoTv = sec;
      }
      if (!blocoAparencia && texto.includes('aparência') && texto.includes('temas')) {
        blocoAparencia = sec;
      }

      const alvos = [
        'aparência e temas',
        'tamanho da fonte',
        'tipo de fonte',
        'opções do cliente',
        'opções gerais',
      ];
      const match = alvos.find((rotulo) => texto.includes(rotulo));
      if (!match) return;

      const tituloEl = sec.querySelector('h2, h3, h4, legend, strong');
      if (tituloEl && !tituloEl.closest('.nr-secao-titulo-btn') && tituloEl.dataset.nrAcordeao !== '1') {
        tituloEl.dataset.nrAcordeao = '1';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nr-secao-titulo-btn';
        const spanTitulo = document.createElement('span');
        spanTitulo.textContent = (tituloEl.textContent || '').trim();
        const spanSeta = document.createElement('span');
        spanSeta.className = 'nr-seta';
        spanSeta.textContent = '▾';
        btn.append(spanTitulo, spanSeta);
        btn.addEventListener('click', () => sec.classList.toggle('nr-secao-colapsada'));
        tituloEl.replaceWith(btn);
        if (match === 'tamanho da fonte' || match === 'tipo de fonte') {
          sec.classList.add('nr-secao-colapsada');
        }
      }
    });

    if (blocoTv && blocoAparencia && blocoTv.parentElement === blocoAparencia.parentElement) {
      const botoesTv = Array.from(blocoTv.querySelectorAll('button, a')).slice(0, 2);
      if (botoesTv.length === 2 && !blocoAparencia.parentElement.querySelector('.nr-tv-topo-acoes')) {
        const wrap = document.createElement('div');
        wrap.className = 'nr-tv-topo-acoes';
        botoesTv.forEach((b) => {
          b.classList.add('auth-submit');
          wrap.appendChild(b);
        });
        blocoAparencia.parentElement.insertBefore(wrap, blocoAparencia);
      }
    }
  }

  function animarCaixaEntrada() {
    document.querySelectorAll('#aba-caixa, [data-aba="caixa"], .caixa-entrada').forEach((el) => {
      el.classList.add('nr-caixa-animada');
    });
  }

  function deduplicarPixCliente() {
    const abaCliente = document.getElementById('aba-cliente');
    if (!abaCliente) return;
    const temQrPrincipal = Boolean(abaCliente.querySelector('.cliente-pix-card'));
    const slotExtra = abaCliente.querySelector('#slot-pix-cliente');
    if (temQrPrincipal && slotExtra) slotExtra.remove();
  }

  function aplicarFotosNaFila() {
    const linhas = document.querySelectorAll('.nr-fila-row, .fila-card-item');
    linhas.forEach((linha) => {
      const avatar = linha.querySelector('.nr-avatar-iniciais');
      if (!avatar || linha.querySelector('.nr-avatar-foto')) return;
      const fotoUrl = linha.dataset.foto || linha.dataset.avatar || '';
      if (!fotoUrl) return;
      const img = document.createElement('img');
      img.src = fotoUrl;
      img.alt = 'Foto do cliente';
      img.className = 'nr-avatar-foto';
      img.onerror = () => img.remove();
      avatar.replaceWith(img);
    });
  }

  let agendado = false;
  function rodarAjustes() {
    agendado = false;
    configurarWidgetApk();
    melhorarConfiguracao();
    animarCaixaEntrada();
    deduplicarPixCliente();
    aplicarFotosNaFila();
  }

  function agendarAjustes() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(rodarAjustes);
  }

  function iniciar() {
    rodarAjustes();
    if (document.body) {
      const observer = new MutationObserver(() => agendarAjustes());
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  } else {
    iniciar();
  }
})();
    