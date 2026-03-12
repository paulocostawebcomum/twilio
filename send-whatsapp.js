require('dotenv').config();
const twilio = require('twilio');

// IMPORTANT: For WhatsApp sandbox, the recipient must first opt-in by
// sending "join <sandbox-keyword>" to +14155238886 on WhatsApp.
// Check your sandbox keyword at: https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function sendWhatsApp() {
  try {
    const message = await client.messages.create({
      body: 'Hello from Twilio WhatsApp! This is a test message.',
      from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
      to: `whatsapp:${process.env.TO_PHONE_NUMBER}`,
    });

    console.log('WhatsApp message sent successfully!');
    console.log('Message SID:', message.sid);
    console.log('Status:', message.status);
  } catch (error) {
    console.error('Error sending WhatsApp:', error.message);
  }
}

sendWhatsApp();
