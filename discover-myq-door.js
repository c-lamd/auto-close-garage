#!/usr/bin/env node

/**
 * MyQ Door Discovery Script
 *
 * This script helps you find your garage door's serial number and device information
 * Required for setting up the auto-close functionality
 *
 * Usage:
 *   1. Set MYQ_EMAIL and MYQ_PASSWORD in .env file
 *   2. Run: node discover-myq-door.js
 */

require('dotenv').config();
const MyQ = require('@hjdhjd/myq');

async function discoverDoors() {
  const email = process.env.MYQ_EMAIL;
  const password = process.env.MYQ_PASSWORD;

  if (!email || !password) {
    console.error('❌ Error: MYQ_EMAIL and MYQ_PASSWORD must be set in .env file');
    console.error('\nExample .env file:');
    console.error('MYQ_EMAIL=your_email@example.com');
    console.error('MYQ_PASSWORD=your_password');
    process.exit(1);
  }

  console.log('🔍 Discovering MyQ devices...\n');

  try {
    const myq = new MyQ(email, password);

    console.log('🔐 Logging in to MyQ...');
    const loginSuccess = await myq.refreshDevices();

    if (!loginSuccess) {
      console.error('❌ Login failed. Please check your credentials.');
      process.exit(1);
    }

    console.log('✅ Login successful!\n');

    const devices = myq.devices;

    if (!devices || devices.length === 0) {
      console.error('❌ No devices found on your MyQ account.');
      console.error('Please make sure your garage door opener is set up in the MyQ app.');
      process.exit(1);
    }

    console.log(`📱 Found ${devices.length} device(s):\n`);
    console.log('='.repeat(80));

    devices.forEach((device, index) => {
      console.log(`\n🚪 Device #${index + 1}:`);
      console.log(`   Name: ${device.name || 'Unnamed Device'}`);
      console.log(`   Serial Number: ${device.serial_number}`);
      console.log(`   Device Type: ${device.device_type || 'Unknown'}`);
      console.log(`   Device Family: ${device.device_family || 'Unknown'}`);

      if (device.state && device.state.door_state) {
        console.log(`   Current State: ${device.state.door_state}`);
      }

      console.log(`   Device ID: ${device.device_id || 'N/A'}`);

      // Show full device info in JSON for reference
      console.log(`\n   Full Device Info:`);
      console.log('   ' + JSON.stringify(device, null, 2).split('\n').join('\n   '));
      console.log('\n' + '-'.repeat(80));
    });

    // Find garage door openers specifically
    const garageDoors = devices.filter(d =>
      d.device_family === 'garagedoor' ||
      d.device_type?.toLowerCase().includes('garage')
    );

    if (garageDoors.length > 0) {
      console.log('\n\n🎯 GARAGE DOOR OPENER(S) FOUND:\n');
      garageDoors.forEach(door => {
        console.log(`   🚪 ${door.name || 'Garage Door'}`);
        console.log(`   Serial: ${door.serial_number}`);
        console.log(`   State: ${door.state?.door_state || 'Unknown'}`);
        console.log('');
      });

      console.log('📝 NEXT STEPS:');
      console.log('   1. Copy the Serial Number from above');
      console.log('   2. Add it to your .env file as DOOR_SERIAL=<serial_number>');
      console.log('   3. You\'re ready to set up the auto-close functionality!');
    } else {
      console.log('\n\n⚠️  No garage door openers found.');
      console.log('Please check the device types above and verify your MyQ setup.');
    }

    console.log('\n' + '='.repeat(80) + '\n');

  } catch (error) {
    console.error('❌ Error:', error.message);

    if (error.message.includes('401') || error.message.includes('unauthorized')) {
      console.error('\n💡 This appears to be an authentication error.');
      console.error('   - Double-check your email and password');
      console.error('   - Make sure you can log in to the MyQ app');
      console.error('   - Try resetting your password if needed');
    } else if (error.message.includes('network') || error.message.includes('ENOTFOUND')) {
      console.error('\n💡 This appears to be a network error.');
      console.error('   - Check your internet connection');
      console.error('   - MyQ servers might be temporarily down');
    } else {
      console.error('\n💡 Stack trace:');
      console.error(error.stack);
    }

    process.exit(1);
  }
}

// Run the discovery
discoverDoors().catch(error => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
