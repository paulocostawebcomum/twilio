require('dotenv').config();
const twilio = require('twilio');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// Verify credentials and list available phone numbers
async function checkAccount() {
  try {
    const account = await client.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
    console.log('Connected to Twilio!');
    console.log('Account name:', account.friendlyName);
    console.log('Account status:', account.status);

    const numbers = await client.incomingPhoneNumbers.list({ limit: 10 });
    console.log('\nYour Twilio numbers:');
    numbers.forEach(n => {
      console.log(` - ${n.phoneNumber} (${n.friendlyName})`);
    });
  } catch (error) {
    console.error('Connection failed:', error.message);
    console.error('Check your TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env');
  }
}

checkAccount();
