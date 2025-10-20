#!/usr/bin/env node

/**
 * MyQ Connection Test Script
 *
 * Tests basic connectivity to MyQ API and validates credentials
 */

require('dotenv').config();
const MyQ = require('@hjdhjd/myq');

async function testConnection() {
  const email = process.env.MYQ_EMAIL;
  const password = process.env.MYQ_PASS || process.env.MYQ_PASSWORD;

  if (!email || !password) {
    console.error('❌ Error: MYQ_EMAIL and MYQ_PASS must be set in .env file');
    process.exit(1);
  }

  console.log('🔐 Testing MyQ connection...');
  console.log(`📧 Email: ${email}`);
  console.log(`🔑 Password: ${'*'.repeat(password.length)}\n`);

  try {
    const myq = new MyQ(email, password);

    console.log('🔄 Attempting to refresh devices...');
    const success = await myq.refreshDevices();

    if (!success) {
      console.error('❌ Failed to refresh devices');
      process.exit(1);
    }

    console.log('✅ Connection successful!');
    console.log(`📱 Found ${myq.devices.length} device(s)\n`);

    // Test getting account info
    if (myq.account) {
      console.log('👤 Account Info:');
      console.log(`   Account ID: ${myq.account.id || 'N/A'}`);
      console.log(`   Name: ${myq.account.name || 'N/A'}`);
    }

    console.log('\n✅ All tests passed!');
    console.log('You can now run: npm run discover');

  } catch (error) {
    console.error('❌ Connection test failed:', error.message);

    if (error.message.includes('401')) {
      console.error('\n💡 Invalid credentials. Please check your MYQ_EMAIL and MYQ_PASS in .env');
    } else if (error.message.includes('429')) {
      console.error('\n💡 Rate limited. Please wait a few minutes and try again.');
    } else {
      console.error('\n💡 Error details:', error);
    }

    process.exit(1);
  }
}

testConnection().catch(error => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
