
import fs from 'fs';
import { execSync } from 'child_process';

console.log('🔍 SAATHI AI DIAGNOSTIC REPORT\n');

// 1. Check .env file
console.log('1. Checking local .env file...');
const envPath = '.env';

try {
    if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8');
        const lines = content.split('\n');
        let found = false;
        let isPlaceholder = false;

        for (const line of lines) {
            if (line.trim().startsWith('VITE_GEMINI_API_KEY')) {
                found = true;
                if (line.includes('YOUR_GEMINI_API_KEY_HERE')) {
                    isPlaceholder = true;
                }
                // Print the line (masked)
                const parts = line.split('=');
                if (parts.length > 1) {
                    const keyVal = parts[1].trim().replace(/"/g, '');
                    if (keyVal === 'YOUR_GEMINI_API_KEY_HERE') {
                        console.log('   ❌ Value is "YOUR_GEMINI_API_KEY_HERE" (Placeholder)');
                    } else if (keyVal.length < 10) {
                        console.log('   ⚠️ Value looks too short');
                    } else {
                        console.log(`   ✅ KEY FOUND: ${keyVal.substring(0, 5)}...******`);
                    }
                }
            }
        }

        if (!found) {
            console.log('   ❌ VITE_GEMINI_API_KEY variable NOT found in .env file');
        }
    } else {
        console.log('   ❌ .env file does not exist!');
    }
} catch (e) {
    console.error('   ❌ Error reading .env:', e.message);
}
console.log('');

// 2. Check Supabase Secrets
console.log('2. Checking Supabase Edge Function Secrets...');
try {
    // We use a timeout to prevent hanging if it waits for login
    // On Windows, timeout option in execSync might not work as expected for all node versions, but usually fine
    const output = execSync('npx supabase secrets list --project-ref gmqqvierhbxgydqqecei', {
        encoding: 'utf8',
        timeout: 10000
    });

    if (output.includes('GEMINI_API_KEY')) {
        console.log('   ✅ GEMINI_API_KEY is set in Supabase secrets.');
    } else {
        console.log('   ❌ GEMINI_API_KEY is NOT set in Supabase secrets.');
        console.log('      (Required for the Edge Function backend)');
    }
} catch (e) {
    console.log('   ⚠️ Could not check secrets. You might need to run "npx supabase login".');
    console.log('      Error: ' + e.message.split('\n')[0]);
}
console.log('');

// 3. Check Edge Function Deployment
console.log('3. Checking Edge Function Deployment...');
try {
    const output = execSync('npx supabase functions list --project-ref gmqqvierhbxgydqqecei', {
        encoding: 'utf8',
        timeout: 10000
    });

    if (output.includes('saathi-ai')) {
        console.log('   ✅ saathi-ai function is deployed.');
    } else {
        console.log('   ❌ saathi-ai function is NOT deployed.');
    }
} catch (e) {
    console.log('   ⚠️ Could not check functions.');
}
console.log('\n════════════════════════════════════');
