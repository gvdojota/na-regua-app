const admin = require('firebase-admin');

const DIAS_VALIDADE = 30;
const MS_DIA = 24 * 60 * 60 * 1000;

function initFirebaseAdmin() {
  if (admin.apps.length) return admin.firestore();

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY não configurado na Vercel.');
  }

  const serviceAccount = typeof raw === 'string' ? JSON.parse(raw) : raw;
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  return admin.firestore();
}

function normalizarId(valor) {
  return String(valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

module.exports = async function handler(req, res) {
  try {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      return res.status(500).send('MERCADOPAGO_ACCESS_TOKEN ausente');
    }

    const paymentId = req.body?.data?.id || req.query?.['data.id'] || req.query?.id;
    if (!paymentId) {
      return res.status(200).send('Sem paymentId');
    }

    // Confirma o pagamento direto na API do Mercado Pago (segurança)
    const resposta = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!resposta.ok) {
      console.error('Falha ao consultar pagamento:', paymentId);
      return res.status(200).send('Erro ao consultar pagamento');
    }

    const info = await resposta.json();

    if (info.status !== 'approved') {
      return res.status(200).send('Aguardando pagamento');
    }

    const uid = String(info.external_reference || info.metadata?.uid || '').trim();
    const barbId = normalizarId(info.metadata?.barbeiro_id || '');
    const nomeBarbearia = String(info.metadata?.nome_barbearia || barbId).trim();

    if (!uid || !barbId) {
      return res.status(200).send('Sem metadados de promoção');
    }

    const db = initFirebaseAdmin();
    const ref = db.collection('usuarios').doc(uid);
    const snap = await ref.get();
    const atual = snap.exists ? snap.data() : {};
    const baseTempo = Math.max(Date.now(), Number(atual.expiraEm) || 0);

    await ref.set(
      {
        perfil: 'barbeiro',
        barbeiroId: barbId,
        barbearia: nomeBarbearia,
        expiraEm: baseTempo + DIAS_VALIDADE * MS_DIA,
        bloqueadaManual: false,
        suspensa: false,
        ultimoPagamentoMpId: String(paymentId)
      },
      { merge: true }
    );

    console.log(`Conta ${uid} promovida para barbeiro (${barbId}) via MP #${paymentId}`);
    return res.status(200).send('OK');
  } catch (err) {
    console.error('Erro no webhook MP:', err);
    return res.status(500).send('Erro interno');
  }
};