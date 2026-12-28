const express = require('express');
const app = express();
app.use(express.json());

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const PRICE_KOBO = Number(process.env.GAME_PRICE_KOBO || 750000);
const CURRENCY = process.env.GAME_CURRENCY || 'NGN';

// 1. Start a new payment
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
        email: email.trim().toLowerCase(),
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

// 2. Verify a newly completed payment by reference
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

// 3. Restore a previous one-time purchase by player email
app.get('/api/restore', async (req, res) => {
  try {
    const email = (req.query.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ paid: false, error: 'Email is required' });

    // Look up customer ID from email first
    const custRes = await fetch(`https://paystack.co{encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` }
    });
    const custData = await custRes.json();

    if (!custData.status || !custData.data || !custData.data.id) {
      return res.json({ paid: false });
    }

    // Check if that customer has any successful payment of at least PRICE_KOBO
    const txRes = await fetch(
      `https://paystack.co{custData.data.id}&status=success&perPage=20`,
      { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } }
    );
    const txData = await txRes.json();

    const hasPaid =
      txData.status === true &&
      Array.isArray(txData.data) &&
      txData.data.some((tx) => tx.status === 'success' && tx.amount >= PRICE_KOBO);

    res.json({ paid: hasPaid });
  } catch (err) {
    res.status(500).json({ paid: false, error: 'Server error checking past purchase' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`LesbiSims server running on port ${PORT}`));
