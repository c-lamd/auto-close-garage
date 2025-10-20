# Setting Up Password for Apple ID MyQ Account

If you're signed into MyQ with Apple ID, you need to add a traditional password to use the API. Here's how to check if this is possible:

## Method 1: MyQ Mobile App

1. **Open the MyQ app** on your phone
2. **Tap the menu icon** (usually ☰ or your profile picture)
3. **Go to Account Settings** or **Profile**
4. Look for one of these options:
   - "Add Password"
   - "Security Settings"
   - "Password & Security"
   - "Authentication Methods"
   - "Linked Accounts"

### What to Look For:

✅ **If you see "Add Password" or "Set Password":**
   - Click it and create a password
   - This will give you both Apple ID AND password authentication
   - You can use this password for API access
   - You'll still be able to sign in with Apple ID in the app

✅ **If you see "Email Address":**
   - Check what email is listed
   - MyQ might have created an email account when you signed in with Apple
   - This could be either:
     - Your real email
     - Apple's privacy email (randomstring@privaterelay.appleid.com)
   - You can try using this email to set a password

❌ **If you don't see any password options:**
   - The account might be locked to Apple ID only
   - See Method 2 below

## Method 2: MyQ Website

1. **Go to** https://www.myq.com/login
2. **Click "Sign In"**
3. **Select "Sign in with Apple"** and authenticate
4. Once logged in:
   - Click your profile/account name (usually top right)
   - Go to "Account Settings" or "My Account"
   - Look for "Security" or "Password" options
   - Try to set a password if the option exists

## Method 3: Password Reset Flow

This is a clever workaround some users have success with:

1. **Go to** https://www.myq.com/login
2. **Click "Forgot Password?"**
3. **Enter the email associated with your Apple ID**
   - If you're not sure, check the MyQ app's account section
   - Or use the email you use with Apple ID
4. **Check your email** for a password reset link
5. **Set a new password**

If this works, it means MyQ created a traditional account in the background when you signed in with Apple, and you can now use both authentication methods!

## Method 4: Contact MyQ Support

If the above methods don't work:

1. **Contact MyQ Support**: https://support.chamberlaingroup.com/s/
2. **Explain your situation**:
   - "I signed in with Apple ID and need to set a password for API/third-party integration access"
   - Ask if it's possible to add a password to an Apple ID account
   - Request they enable password authentication on your account

## What Email to Use?

When you signed in with Apple ID, Apple may have:

### Option A: Used your real email
- Just use your actual email address

### Option B: Created a privacy relay email
- Format: `randomstring@privaterelay.appleid.com`
- To find this:
  1. Go to Settings > Apple ID > Password & Security
  2. Tap "Apps Using Your Apple ID"
  3. Find "MyQ" in the list
  4. Look for "Hide My Email" - it will show the relay address

## Testing If It Worked

Once you've set a password, test it:

1. **Update your .env file**:
   ```
   MYQ_EMAIL=your_email@example.com
   MYQ_PASS=your_new_password
   ```

2. **Run the test script**:
   ```bash
   npm run test-myq
   ```

3. **If successful**, you'll see:
   ```
   ✅ Connection successful!
   📱 Found X device(s)
   ```

## If Nothing Works

If you absolutely cannot set a password on your Apple ID account, you have two options:

### Plan B: Ask Primary Account Owner
- They need to set a traditional password on their account
- Share those credentials with you for API access
- They can still use Apple ID for their app login

### Plan C: Alternative Solutions
1. **HomeKit Integration** (if your MyQ supports it):
   - No API needed
   - Use Apple Shortcuts for automation
   - Native Apple ecosystem integration

2. **Create New Primary Account**:
   - Set up a new MyQ account with email/password
   - Transfer garage door ownership to new account
   - Make current account a co-owner

3. **Different Automation Platform**:
   - Use MyQ's native IFTTT integration
   - Check if SmartThings/Google Home work without API

## Next Steps

After you've checked the MyQ app and tried the above methods:

1. ✅ If password setup worked → Update .env and run `npm run test-myq`
2. ❌ If no password option → Let me know and we'll explore Plan B or C
3. ❓ If you're stuck → Share screenshots (remove sensitive info) and I can help guide you

---

**Note**: MyQ's implementation of SSO is inconsistent. Some users report success with the password reset method even when there's no visible "set password" option in the app. It's worth trying!
