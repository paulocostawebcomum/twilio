require('dotenv').config();
const express = require('express');
const twilio = require('twilio');
const { askClaude } = require('./claude');

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

const PORT = process.env.PORT || 3000;
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// ─────────────────────────────────────────────
// TWILIO WEBHOOKS (Twilio calls these directly)
// ─────────────────────────────────────────────

// Incoming SMS → Claude replies via SMS
// Set in Twilio Console > Phone Numbers > SMS Webhook: POST http://your-url/sms
app.post('/sms', async (req, res) => {
  const { From, Body } = req.body;
  console.log(`[SMS] From: ${From} | Message: ${Body}`);

  const twiml = new twilio.twiml.MessagingResponse();

  try {
    const reply = await askClaude(Body, process.env.CLAUDE_SYSTEM_PROMPT || 'You are a helpful assistant. Keep replies short and clear, suitable for SMS.');
    console.log(`[SMS] Claude reply: ${reply}`);
    twiml.message(reply);
  } catch (err) {
    console.error('[SMS] Claude error:', err.message);
    twiml.message('Sorry, I could not process your request right now.');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

// Incoming voice call → Claude generates the spoken response
// Set in Twilio Console > Phone Numbers > Voice Webhook: POST http://your-url/voice
app.post('/voice', async (req, res) => {
  const { From, SpeechResult } = req.body;
  const twiml = new twilio.twiml.VoiceResponse();

  if (SpeechResult) {
    // Second pass: caller spoke, send to Claude
    console.log(`[VOICE] Speech from ${From}: ${SpeechResult}`);
    try {
      const reply = await askClaude(SpeechResult, process.env.CLAUDE_SYSTEM_PROMPT || 'You are a helpful voice assistant. Keep replies brief and conversational.');
      console.log(`[VOICE] Claude reply: ${reply}`);
      twiml.say({ voice: 'alice' }, reply);
    } catch (err) {
      twiml.say({ voice: 'alice' }, 'Sorry, I could not process that. Goodbye.');
    }
    twiml.hangup();
  } else {
    // First pass: greet and gather speech
    console.log(`[VOICE] Incoming call from ${From}`);
    const gather = twiml.gather({
      input: 'speech',
      action: '/voice',
      speechTimeout: 'auto',
      language: 'pt-PT',  // Change to your language, e.g. 'en-US'
    });
    gather.say({ voice: 'alice' }, 'Hello! How can I help you today?');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

// ─────────────────────────────────────────────
// N8N WEBHOOK ENDPOINTS
// Call these from n8n HTTP Request nodes
// ─────────────────────────────────────────────

// POST /n8n/ask-claude
// Body: { "message": "...", "systemPrompt": "..." (optional) }
// Returns: { "reply": "..." }
app.post('/n8n/ask-claude', async (req, res) => {
  const { message, systemPrompt } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });

  try {
    const reply = await askClaude(message, systemPrompt);
    console.log(`[N8N] Claude: ${reply}`);
    res.json({ reply });
  } catch (err) {
    console.error('[N8N] Claude error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /n8n/send-sms
// Body: { "to": "+351...", "message": "..." }
// Returns: { "sid": "...", "status": "..." }
app.post('/n8n/send-sms', async (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) return res.status(400).json({ error: 'to and message are required' });

  try {
    const msg = await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
    });
    console.log(`[N8N] SMS sent to ${to} | SID: ${msg.sid}`);
    res.json({ sid: msg.sid, status: msg.status });
  } catch (err) {
    console.error('[N8N] SMS error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /n8n/ask-and-send-sms
// All-in-one: ask Claude, then send its reply as SMS
// Body: { "to": "+351...", "message": "...", "systemPrompt": "..." (optional) }
// Returns: { "reply": "...", "sid": "...", "status": "..." }
app.post('/n8n/ask-and-send-sms', async (req, res) => {
  const { to, message, systemPrompt } = req.body;
  if (!to || !message) return res.status(400).json({ error: 'to and message are required' });

  try {
    const reply = await askClaude(message, systemPrompt);
    const msg = await twilioClient.messages.create({
      body: reply,
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
    });
    console.log(`[N8N] Ask+SMS | Claude: ${reply} | SMS to ${to} | SID: ${msg.sid}`);
    res.json({ reply, sid: msg.sid, status: msg.status });
  } catch (err) {
    console.error('[N8N] Ask+SMS error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /n8n/make-call
// Body: { "to": "+351...", "message": "..." }
// Makes a call and reads the message aloud
app.post('/n8n/make-call', async (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) return res.status(400).json({ error: 'to and message are required' });

  try {
    const call = await twilioClient.calls.create({
      twiml: `<Response><Say voice="alice">${message}</Say></Response>`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
    });
    console.log(`[N8N] Call to ${to} | SID: ${call.sid}`);
    res.json({ sid: call.sid, status: call.status });
  } catch (err) {
    console.error('[N8N] Call error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/', (req, res) => {
  res.json({
    status: 'running',
    twilio_webhooks: ['/sms', '/voice'],
    n8n_endpoints: ['/n8n/ask-claude', '/n8n/send-sms', '/n8n/ask-and-send-sms', '/n8n/make-call'],
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Expose with: npx ngrok http ' + PORT);
});
