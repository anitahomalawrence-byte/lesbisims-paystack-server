const express = require('express');
const app = express();
app.use(express.json());

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const PRICE_KOBO = Number(process.env.GAME_PRICE_KOBO || 300000);
const CURRENCY = process.env.GAME_CURRENCY || 'NGN';

app.post('/api/initialize', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const response = await fetch('https://paystack.co', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        amount: PRICE_KOBO,
        currency: CURRENCY,
        metadata: {
          game_name: 'LesbiSims'
        }
      })
    });

    const data = await response.json();
    if (!data.status) return res.status(400).json({ error: data.message });

    res.json({
      authorization_url: data.data.authorization_url,
      reference: data.data.reference
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error initializing payment' });
  }
});

app.get('/api/verify', async (req, res) => {
  try {
    const { reference } = req.query;
    if (!reference) return res.status(400).json({ paid: false, error: 'Missing reference' });

    const response = await fetch(`https://paystack.co{encodeURIComponent(reference)}`, {
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`
      }
    });

    const data = await response.json();
    const isPaid = data.status === true && data.data && data.data.status === 'success';

    res.json({ paid: isPaid });
  } catch (err) {
    res.status(500).json({ paid: false, error: 'Server error verifying payment' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`LesbiSims server running on port ${PORT}`));
