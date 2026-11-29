export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  try {
    const { toPostalCode, packageInfo, fromPostalCode } = req.body || {};
    const cepDestino = String(toPostalCode || '').replace(/\D/g, '');
    const cepOrigem = String(fromPostalCode || process.env.SUPERFRETE_FROM_CEP || '').replace(/\D/g, '');

    if (cepDestino.length !== 8) {
      return res.status(400).json({ error: 'CEP de destino inválido' });
    }

    if (cepOrigem.length !== 8) {
      return res.status(400).json({ error: 'CEP de origem não configurado' });
    }

    const token = process.env.SUPERFRETE_TOKEN;
    if (!token) {
      return res.status(500).json({ error: 'Token da SuperFrete não configurado no servidor' });
    }

    const baseUrl = process.env.SUPERFRETE_SANDBOX === 'true'
      ? 'https://sandbox.superfrete.com/api/v0/calculator'
      : 'https://api.superfrete.com/api/v0/calculator';

    const resposta = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'User-Agent': 'VEXO-Digital/1.0',
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        from: { postal_code: cepOrigem },
        to: { postal_code: cepDestino },
        services: '1,2,17',
        options: {
          own_hand: false,
          receipt: false,
          insurance_value: 0,
          use_insurance_value: false
        },
        package: packageInfo || {
          height: 3,
          width: 12,
          length: 17,
          weight: 0.1
        }
      })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      return res.status(resposta.status).json({
        error: 'Erro ao consultar SuperFrete',
        detalhes: dados
      });
    }

    const opcoes = (Array.isArray(dados) ? dados : [])
      .filter((item) => !item.error && item.price != null)
      .map((item) => ({
        id: String(item.id),
        nome: item.name || 'Envio',
        prazo: item.delivery_time
          ? `${item.delivery_time} ${Number(item.delivery_time) === 1 ? 'dia útil' : 'dias úteis'}`
          : 'Prazo sob consulta',
        valor: Number(item.price)
      }));

    return res.status(200).json({ opcoes });
  } catch (erro) {
    console.error('Erro na rota /api/frete:', erro);
    return res.status(500).json({ error: 'Falha interna ao calcular frete' });
  }
}