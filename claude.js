require('dotenv').config();
const Anthropic = require('@anthropic-ai/sdk');
const fetch = require('node-fetch');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, fetch });

/**
 * Ask Claude a question and get a text response.
 * @param {string} userMessage - The message/question
 * @param {string} systemPrompt - Optional system instructions
 * @returns {Promise<string>} Claude's reply
 */
async function askClaude(userMessage, systemPrompt) {
  const params = {
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    messages: [{ role: 'user', content: userMessage }],
  };

  if (systemPrompt) {
    params.system = systemPrompt;
  }

  const response = await anthropic.messages.create(params);
  return response.content[0].text;
}

module.exports = { askClaude };
