const VALOR_MENSALIDADE = 25.90;

function normalizarId(valor) {
  return String(valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

module.exports = async function handler(req, res) {
  // Libera CORS para o GitHub Pages conseguir chamar a API da Vercel
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ erro: 'Use POST.' });
  }

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    return res.status(500).json({ erro: 'MERCADOPAGO_ACCESS_TOKEN não configurado na Vercel.' });
  }

  try {
    const { uid, email, nomeBarbearia, barbeiroId } = req.body || {};
    const idBarb = normalizarId(barbeiroId || nomeBarbearia);

    if (!uid || !email || !nomeBarbearia || !idBarb) {
      return res.status(400).json({ erro: 'Dados incompletos (uid, email, nomeBarbearia).' });
    }

    const host = req.headers.host;
    const webhookUrl = `https://${host}/api/webhook`;

    const resposta = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'X-Idempotency-Key': `${uid}-${Date.now()}`
      },
      body: JSON.stringify({
        transaction_amount: VALOR_MENSALIDADE,
        description: `Na Régua · Plano Barbeiro 30 dias (${idBarb})`,
        payment_method_id: 'pix',
        payer: {
          email: String(email).trim().toLowerCase()
        },
        external_reference: String(uid),
        metadata: {
          uid: String(uid),
          barbeiro_id: idBarb,
          nome_barbearia: String(nomeBarbearia).trim()
        },
        notification_url: webhookUrl
      })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      console.error('Erro Mercado Pago:', dados);
      return res.status(resposta.status).json({
        erro: dados?.message || 'Erro ao gerar PIX no Mercado Pago.'
      });
    }

    const tx = dados.point_of_interaction?.transaction_data || {};
    return res.status(200).json({
      paymentId: dados.id,
      status: dados.status,
      qrCodeBase64: tx.qr_code_base64 || '',
      copiaECola: tx.qr_code || ''
    });
  } catch (err) {
    console.error('Erro ao criar PIX:', err);
    return res.status(500).json({ erro: 'Falha interna ao gerar PIX.' });
  }
};