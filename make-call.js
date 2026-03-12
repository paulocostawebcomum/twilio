require('dotenv').config();
const twilio = require('twilio');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function makeCall() {
  try {
    const call = await client.calls.create({
      // TwiML: what Twilio says when the call is answered
      twiml: '<Response><Say voice="alice">Hello! This is a test call from Twilio. It is working correctly. Goodbye!</Say></Response>',
      from: process.env.TWILIO_PHONE_NUMBER,
      to: process.env.TO_PHONE_NUMBER,
    });

    console.log('Call initiated successfully!');
    console.log('Call SID:', call.sid);
    console.log('Status:', call.status);
  } catch (error) {
    console.error('Error making call:', error.message);
  }
}

makeCall();
