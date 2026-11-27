
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔍 Verifying Saathi AI Configuration...\n');

// 1. Check local .env file
console.log('1. Checking local .env file...');
const envPath = path.join(process.cwd(), '.env');

if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const lines = envContent.split('\n');
    let apiKey = null;

    for (const line of lines) {
        if (line.trim().startsWith('VITE_GEMINI_API_KEY=')) {
            apiKey = line.split('=')[1].trim().replace(/"/g, '');
            break;
        }
    }

    if (!apiKey) {
        console.log('   ❌ VITE_GEMINI_API_KEY is missing from .env');
    } else if (apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
        console.log('   ❌ VITE_GEMINI_API_KEY is still the placeholder value');
        console.log('      (Please update .env with your actual API key)');
    } else {
        console.log('   ✓ VITE_GEMINI_API_KEY is found in .env');
        console.log(`     (Starts with: ${apiKey.substring(0, 4)}...)`);
    }
} else {
    console.log('   ❌ .env file not found');
}
console.log('');

// 2. Check Supabase Secrets (for Edge Function)
console.log('2. Checking Supabase Edge Function Secrets...');
try {
    const output = execSync('npx supabase secrets list --project-ref gmqqvierhbxgydqqecei', {
        encoding: 'utf-8',
        stdio: 'pipe'
    });

    if (output.includes('GEMINI_API_KEY')) {
        console.log('   ✓ GEMINI_API_KEY is set in Supabase secrets');
    } else {
        console.log('   ❌ GEMINI_API_KEY is NOT set in Supabase secrets');
        console.log('      (Run: npx supabase secrets set GEMINI_API_KEY=your_key --project-ref gmqqvierhbxgydqqecei)');
    }
} catch (error) {
    console.log('   ⚠️  Could not list secrets (Supabase Login might be required)');
    // console.log('      Error: ' + error.message.split('\n')[0]);
}
console.log('');

// 3. Check Edge Function Deployment
console.log('3. Checking Edge Function Deployment...');
try {
    const output = execSync('npx supabase functions list --project-ref gmqqvierhbxgydqqecei', {
        encoding: 'utf-8',
        stdio: 'pipe'
    });

    if (output.includes('saathi-ai')) {
        console.log('   ✓ saathi-ai function is deployed');
    } else {
        console.log('   ❌ saathi-ai function is NOT deployed');
        console.log('      (Run: npx supabase functions deploy saathi-ai --project-ref gmqqvierhbxgydqqecei)');
    }
} catch (error) {
    console.log('   ⚠️  Could not list functions');
}
