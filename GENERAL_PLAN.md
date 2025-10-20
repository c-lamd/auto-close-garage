# MyQ Garage Auto-Close - Supabase Solution (FREE!)
# Using Edge Functions + pg_cron + Postgres Database

"""
SUPABASE ARCHITECTURE OVERVIEW:
- pg_cron triggers Edge Function every 30 seconds
- Edge Function checks MyQ door state via API
- Postgres table stores door state and timer info
- When door opens, record timestamp in database
- On subsequent checks, if 5+ minutes passed, close door
- Everything runs on Supabase's free tier
"""

# ============================================
# SUPABASE COMPONENTS (ALL INCLUDED)
# ============================================

"""
WHAT YOU GET WITH SUPABASE:

1. Edge Functions (Deno-based serverless functions)
   - Similar to AWS Lambda
   - Runs your MyQ checking logic
   - FREE: 500K invocations/month (way more than you need)

2. Postgres Database
   - Store door state between function calls
   - Built-in, no separate service needed
   - FREE: 500 MB storage (you'll use <1 MB)

3. pg_cron Extension
   - Schedule jobs down to 1-second intervals
   - Built into Postgres
   - FREE: No extra cost

4. pg_net Extension
   - Make HTTP requests from database
   - Used to trigger Edge Functions
   - FREE: Included

5. Vault (for secrets)
   - Store MyQ credentials securely
   - FREE: Included

TOTAL COST: $0/month (stays within free tier limits)
"""

# ============================================
# DATABASE SCHEMA
# ============================================

"""
Table: garage_door_state

Columns:
- id (uuid, primary key)
- door_id (text) - identifier for your door
- current_state (text) - "open" | "closed" | "opening" | "closing"
- last_state (text) - previous state
- opened_at (timestamptz) - when door opened
- timer_active (boolean) - is auto-close timer running
- last_checked (timestamptz) - last time we checked
- created_at (timestamptz)
- updated_at (timestamptz)

SQL to create table:

create table garage_door_state (
  id uuid default gen_random_uuid() primary key,
  door_id text not null unique,
  current_state text not null,
  last_state text,
  opened_at timestamptz,
  timer_active boolean default false,
  last_checked timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Insert initial record
insert into garage_door_state (door_id, current_state, last_state, timer_active)
values ('main_garage', 'closed', 'closed', false);
"""

# ============================================
# EDGE FUNCTION CODE (TypeScript/Deno)
# ============================================

"""
File: supabase/functions/myq-auto-close/index.ts

// Import Supabase client
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// This would be a separate library you'd need to adapt
// For now, showing the structure
interface MyQAPI {
  login(email: string, password: string): Promise<void>
  getDoorState(serial: string): Promise<string>
  closeDoor(serial: string): Promise<void>
}

const AUTO_CLOSE_MINUTES = 5

Deno.serve(async (req) => {
  try {
    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)
    
    // Get MyQ credentials from environment
    const myqEmail = Deno.env.get('MYQ_EMAIL')!
    const myqPassword = Deno.env.get('MYQ_PASSWORD')!
    const doorSerial = Deno.env.get('DOOR_SERIAL')!
    
    console.log(`Checking garage door at ${new Date().toISOString()}`)
    
    // Get current door state from MyQ API
    // NOTE: You'll need to implement MyQ API calls here
    // Using unofficial myq-api npm package or making HTTP requests
    const currentState = await getMyQDoorState(myqEmail, myqPassword, doorSerial)
    
    // Get stored state from database
    const { data: record, error: fetchError } = await supabase
      .from('garage_door_state')
      .select('*')
      .eq('door_id', 'main_garage')
      .single()
    
    if (fetchError) {
      throw new Error(`Failed to fetch door state: ${fetchError.message}`)
    }
    
    const lastState = record.current_state
    const timerActive = record.timer_active
    const openedAt = record.opened_at ? new Date(record.opened_at) : null
    
    // CASE 1: Door just opened (state changed from closed to open)
    if (lastState === 'closed' && currentState === 'open') {
      console.log('🚪 Door opened! Starting 5-minute timer')
      
      await supabase
        .from('garage_door_state')
        .update({
          current_state: currentState,
          last_state: lastState,
          opened_at: new Date().toISOString(),
          timer_active: true,
          last_checked: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('door_id', 'main_garage')
      
      return new Response(
        JSON.stringify({ message: 'Door opened, timer started' }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    // CASE 2: Timer is active, check if we should close
    if (timerActive && openedAt) {
      const elapsed = Date.now() - openedAt.getTime()
      const elapsedMinutes = elapsed / (1000 * 60)
      
      // If manually closed during timer, cancel timer
      if (currentState === 'closed') {
        console.log('🔒 Door manually closed, canceling timer')
        
        await supabase
          .from('garage_door_state')
          .update({
            current_state: currentState,
            last_state: lastState,
            timer_active: false,
            opened_at: null,
            last_checked: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('door_id', 'main_garage')
        
        return new Response(
          JSON.stringify({ message: 'Door closed, timer canceled' }),
          { headers: { 'Content-Type': 'application/json' } }
        )
      }
      
      // If 5 minutes elapsed and still open, close it
      if (elapsedMinutes >= AUTO_CLOSE_MINUTES) {
        console.log(`🔽 Auto-closing door after ${AUTO_CLOSE_MINUTES} minutes`)
        
        // Close the door via MyQ API
        await closeMyQDoor(myqEmail, myqPassword, doorSerial)
        
        await supabase
          .from('garage_door_state')
          .update({
            current_state: 'closing',
            timer_active: false,
            opened_at: null,
            last_checked: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('door_id', 'main_garage')
        
        return new Response(
          JSON.stringify({ 
            message: 'Door auto-closed',
            elapsed_minutes: elapsedMinutes.toFixed(1)
          }),
          { headers: { 'Content-Type': 'application/json' } }
        )
      }
      
      // Still waiting
      const remainingMinutes = AUTO_CLOSE_MINUTES - elapsedMinutes
      console.log(`⏳ Timer active, ${remainingMinutes.toFixed(1)} minutes remaining`)
    }
    
    // CASE 3: No state change, just update current state
    await supabase
      .from('garage_door_state')
      .update({
        current_state: currentState,
        last_checked: new Date().toISOString()
      })
      .eq('door_id', 'main_garage')
    
    return new Response(
      JSON.stringify({ 
        message: 'Status check complete',
        current_state: currentState,
        timer_active: timerActive
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )
    
  } catch (error) {
    console.error('❌ Error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' } 
      }
    )
  }
})

// Helper functions - you'll need to implement these with MyQ API
async function getMyQDoorState(email: string, password: string, serial: string): Promise<string> {
  // TODO: Implement MyQ API call
  // You can use fetch() to call MyQ API endpoints
  // Or adapt the myq-api npm package for Deno
  return 'closed' // placeholder
}

async function closeMyQDoor(email: string, password: string, serial: string): Promise<void> {
  // TODO: Implement MyQ API call to close door
}
"""

# ============================================
# IMPLEMENTATION STEPS
# ============================================

"""
STEP 1: Create Supabase Account
1. Go to https://supabase.com
2. Sign up (free, no credit card required)
3. Create a new project
4. Wait ~2 minutes for project to provision

STEP 2: Set Up Database Table
1. Go to SQL Editor in Supabase dashboard
2. Run the SQL to create garage_door_state table (see above)
3. Verify table exists in Table Editor

STEP 3: Enable Required Extensions
1. Go to Database > Extensions
2. Enable these extensions:
   - pg_cron (for scheduling)
   - pg_net (for HTTP requests)
3. Click "Enable" on each

STEP 4: Install Supabase CLI
On your computer:

# Install Supabase CLI
npm install -g supabase

# Login to Supabase
supabase login

# Link to your project
supabase link --project-ref YOUR_PROJECT_REF

STEP 5: Create Edge Function Locally
# Create new function
supabase functions new myq-auto-close

# This creates: supabase/functions/myq-auto-close/index.ts

# Copy the Edge Function code from above into index.ts

STEP 6: Set Environment Variables (Secrets)
1. Go to Project Settings > Edge Functions
2. Add these secrets:
   - MYQ_EMAIL: your_myq_email@example.com
   - MYQ_PASSWORD: your_myq_password
   - DOOR_SERIAL: your_garage_door_serial_number

Or use Supabase Vault (more secure):
select vault.create_secret('your_email@example.com', 'myq_email');
select vault.create_secret('your_password', 'myq_password');
select vault.create_secret('door_serial', 'door_serial');

STEP 7: Deploy Edge Function
# Deploy the function
supabase functions deploy myq-auto-close

# Test it manually
supabase functions invoke myq-auto-close

# Check logs
supabase functions logs myq-auto-close

STEP 8: Get Your Function URL
After deploying, your function URL will be:
https://YOUR_PROJECT_REF.supabase.co/functions/v1/myq-auto-close

STEP 9: Create Cron Job to Trigger Function
Go to SQL Editor and run:

-- Schedule function to run every 30 seconds
select cron.schedule(
  'myq-auto-close-job',           -- Unique job name
  '30 seconds',                    -- Run every 30 seconds
  $$
  select net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/myq-auto-close',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);

Alternative schedules:
- Every minute: '1 minute'
- Every 15 seconds: '15 seconds'
- Custom cron: '*/2 * * * *' (every 2 minutes)

STEP 10: Verify Cron Job is Running
-- List all cron jobs
select * from cron.job;

-- View recent job runs
select * from cron.job_run_details 
order by start_time desc 
limit 10;

STEP 11: Monitor Logs
1. Go to Edge Functions > myq-auto-close > Logs
2. Watch real-time logs
3. Look for:
   - "Door opened! Starting 5-minute timer"
   - "Auto-closing door after 5 minutes"
   - Any errors
"""

# ============================================
# GETTING YOUR DOOR SERIAL NUMBER
# ============================================

"""
You need to get your garage door serial number first.
Here's how to find it:

METHOD 1: Using MyQ API Locally

Create a simple Node.js script:

// test-myq.js
const MyQ = require('myq-api');

async function findDoorSerial() {
  const account = new MyQ();
  
  await account.login('your_email@example.com', 'your_password');
  
  const devices = await account.getDevices();
  console.log('Your devices:', JSON.stringify(devices, null, 2));
  
  // Look for your garage door in the output
  // The serial number will be in the device info
}

findDoorSerial();

Run it:
npm install myq-api
node test-myq.js

METHOD 2: Check MyQ App
- Sometimes visible in device settings
- Look for "Device ID" or "Serial Number"
"""

# ============================================
# MYQAPI IMPLEMENTATION FOR DENO
# ============================================

"""
Since Edge Functions use Deno (not Node.js), you'll need to adapt
the MyQ API calls. Here's a basic structure:

// In your Edge Function

interface MyQDevice {
  serial_number: string
  state: {
    door_state: string
  }
}

let myqToken: string | null = null

async function loginToMyQ(email: string, password: string): Promise<string> {
  // MyQ uses OAuth now, this is simplified
  const response = await fetch('https://api.myqdevice.com/api/v5/Login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'MyQApplicationId': 'YOUR_APP_ID' // You may need to find this
    },
    body: JSON.stringify({ Username: email, Password: password })
  })
  
  const data = await response.json()
  return data.SecurityToken
}

async function getMyQDoorState(
  email: string, 
  password: string, 
  serial: string
): Promise<string> {
  // Login if we don't have a token
  if (!myqToken) {
    myqToken = await loginToMyQ(email, password)
  }
  
  // Get device state
  const response = await fetch(
    `https://api.myqdevice.com/api/v5.2/Accounts/ACCOUNT_ID/devices/${serial}`,
    {
      headers: {
        'Authorization': myqToken,
        'MyQApplicationId': 'YOUR_APP_ID'
      }
    }
  )
  
  const device = await response.json() as MyQDevice
  return device.state.door_state // "open" or "closed"
}

async function closeMyQDoor(
  email: string,
  password: string,
  serial: string
): Promise<void> {
  if (!myqToken) {
    myqToken = await loginToMyQ(email, password)
  }
  
  await fetch(
    `https://api.myqdevice.com/api/v5.2/Accounts/ACCOUNT_ID/devices/${serial}/actions`,
    {
      method: 'PUT',
      headers: {
        'Authorization': myqToken,
        'MyQApplicationId': 'YOUR_APP_ID',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ action_type: 'close' })
    }
  )
}

NOTE: The MyQ API changes frequently and isn't officially documented.
You may need to:
1. Reverse engineer current API endpoints
2. Find the current MyQApplicationId
3. Handle token refresh
4. Deal with rate limiting

EASIER OPTION: Use the GitHub libraries as reference
- https://github.com/hjdhjd/myq
- https://github.com/thomasmunduchira/myq-api
- Adapt their code for Deno/fetch()
"""

# ============================================
# TROUBLESHOOTING
# ============================================

"""
COMMON ISSUES:

1. "Function not being triggered"
   - Check cron.job table: select * from cron.job;
   - Check job runs: select * from cron.job_run_details;
   - Verify pg_cron extension is enabled

2. "MyQ API returns 401 Unauthorized"
   - Token expired, implement token refresh
   - Wrong credentials in Vault
   - MyQ changed their API (this happens!)

3. "Can't find door serial number"
   - Use test script to list all devices
   - Check MyQ app device settings
   - May need to call account info endpoint first

4. "Cron job runs but function fails"
   - Check Edge Function logs
   - Verify environment variables are set
   - Test function manually first

5. "Timer not working correctly"
   - Check database timezone settings
   - Verify opened_at timestamps
   - Add more console.log statements
"""

# ============================================
# COST BREAKDOWN (FREE TIER)
# ============================================

"""
Supabase Free Tier Limits:
- 500 MB database storage
- 2 GB bandwidth
- 500K Edge Function invocations/month
- Unlimited API requests

Your Usage:
- Database: <1 MB (1 row in 1 table)
- Edge Functions: ~86,400/month (30-sec intervals)
- Bandwidth: Minimal (<100 MB/month)

RESULT: Stays completely FREE! ✅

You'd need to exceed 500K invocations/month to pay anything.
At 30-second intervals, you're using ~17% of free tier.
"""

# ============================================
# OPTIONAL ENHANCEMENTS
# ============================================

"""
1. EMAIL NOTIFICATIONS
Add Supabase Auth email or use Resend:

import { Resend } from 'npm:resend'

const resend = new Resend(Deno.env.get('RESEND_API_KEY'))

await resend.emails.send({
  from: 'garage@yourdomain.com',
  to: 'your_email@example.com',
  subject: 'Garage Auto-Closed',
  text: 'Your garage door was automatically closed after 5 minutes'
})

2. SMS NOTIFICATIONS
Use Twilio:

const twilioSid = Deno.env.get('TWILIO_SID')
const twilioAuth = Deno.env.get('TWILIO_AUTH')

await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
  method: 'POST',
  headers: {
    'Authorization': 'Basic ' + btoa(`${twilioSid}:${twilioAuth}`),
    'Content-Type': 'application/x-www-form-urlencoded'
  },
  body: new URLSearchParams({
    To: '+1234567890',
    From: '+1987654321',
    Body: 'Garage auto-closed after 5 minutes'
  })
})

3. DASHBOARD
Create a simple React app to:
- View current door state
- See auto-close history
- Manually trigger close
- Adjust timer duration
"""

# ============================================
# NEXT STEPS
# ============================================

"""
1. Create Supabase account ✓
2. Set up database table ✓
3. Enable extensions (pg_cron, pg_net) ✓
4. Find your door serial number (use test script)
5. Create Edge Function locally
6. Add MyQ API implementation
7. Deploy Edge Function
8. Set up cron job
9. Test thoroughly
10. Monitor for a week

I can help with any step! What do you want to tackle first?
"""