export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  try {
    const { itemTitle, unitPrice, freteValor, freteNome } = req.body || {};

    if (!itemTitle || !unitPrice) {
      return res.status(400).json({ error: 'Dados do produto inválidos' });
    }

    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token) {
      return res.status(500).json({ error: 'Access Token do Mercado Pago não configurado no servidor' });
    }

    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const siteUrl = host ? `${protocol}://${host}` : 'https://example.com';

    const items = [
      {
        title: String(itemTitle),
        quantity: 1,
        currency_id: 'BRL',
        unit_price: Number(unitPrice)
      }
    ];

    if (Number(freteValor) > 0) {
      items.push({
        title: `Frete (${freteNome || 'Envio'})`,
        quantity: 1,
        currency_id: 'BRL',
        unit_price: Number(freteValor)
      });
    }

    const resposta = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        items,
        auto_return: 'approved',
        back_urls: {
          success: `${siteUrl}/?pagamento=aprovado#checkout`,
          failure: `${siteUrl}/?pagamento=erro#checkout`,
          pending: `${siteUrl}/?pagamento=pendente#checkout`
        }
      })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      return res.status(resposta.status).json({
        error: 'Erro ao criar preferência no Mercado Pago',
        detalhes: dados
      });
    }

    return res.status(200).json({
      id: dados.id,
      init_point: dados.init_point,
      sandbox_init_point: dados.sandbox_init_point
    });
  } catch (erro) {
    console.error('Erro na rota /api/checkout:', erro);
    return res.status(500).json({ error: 'Falha interna ao iniciar pagamento' });
  }
}