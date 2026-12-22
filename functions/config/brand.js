'use strict';
// The product's name for text the server writes (mail, push titles, the AI's prompt, the bank-link screen). It must equal core/brand.js
// BRAND.name and BRAND.assistant (functions/test/ops-brand.test.js compares them): functions deploy without core/, so the name is kept here too.
module.exports = Object.freeze({ NAME: 'Wrenna', ASSISTANT: 'Wren' });
