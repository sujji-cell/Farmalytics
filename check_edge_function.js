// Quick diagnostic script to check Supabase Edge Function configuration
// Run with: node check_edge_function.js

const { execSync } = require('child_process');

console.log('🔍 Checking Edge Function Configuration...\n');

try {
    // Check if supabase CLI is available
    console.log('1. Checking Supabase CLI...');
    try {
        execSync('npx supabase --version', { stdio: 'pipe' });
        console.log('   ✓ Supabase CLI is available\n');
    } catch (e) {
        console.log('   ❌ Supabase CLI not found\n');
    }

    // Check secrets
    console.log('2. Checking Edge Function secrets...');
    console.log('   Running: npx supabase secrets list --project-ref gmqqvierhbxgydqqecei\n');

    try {
        const output = execSync('npx supabase secrets list --project-ref gmqqvierhbxgydqqecei', {
            encoding: 'utf-8',
            stdio: 'pipe'
        });

        console.log('   Secrets found:');
        console.log(output);

        if (output.includes('LOVABLE_API_KEY')) {
            console.log('   ✓ LOVABLE_API_KEY is set!\n');
        } else {
            console.log('   ❌ LOVABLE_API_KEY is NOT set!\n');
            console.log('   To fix this, run:');
            console.log('   npx supabase secrets set LOVABLE_API_KEY=your_key_here --project-ref gmqqvierhbxgydqqecei\n');
        }
    } catch (e) {
        console.log('   ❌ Failed to list secrets. You may need to login first:');
        console.log('   npx supabase login\n');
        console.log('   Error:', e.message);
    }

    // Check function deployment
    console.log('3. Checking deployed functions...');
    try {
        const output = execSync('npx supabase functions list --project-ref gmqqvierhbxgydqqecei', {
            encoding: 'utf-8',
            stdio: 'pipe'
        });

        console.log('   Deployed functions:');
        console.log(output);

        if (output.includes('diagnose-plant')) {
            console.log('   ✓ diagnose-plant function is deployed!\n');
        } else {
            console.log('   ❌ diagnose-plant function is NOT deployed!\n');
            console.log('   To deploy, run:');
            console.log('   npx supabase functions deploy diagnose-plant --project-ref gmqqvierhbxgydqqecei\n');
        }
    } catch (e) {
        console.log('   ⚠️  Could not check deployed functions');
        console.log('   Error:', e.message, '\n');
    }

    console.log('═══════════════════════════════════════════════════════');
    console.log('SUMMARY:');
    console.log('═══════════════════════════════════════════════════════');
    console.log('If LOVABLE_API_KEY is NOT set, that\'s why you\'re getting 500 errors!');
    console.log('\nQuick fix:');
    console.log('1. Get a FREE Google Gemini key: https://aistudio.google.com/app/apikey');
    console.log('2. Run: npx supabase secrets set LOVABLE_API_KEY=YOUR_KEY --project-ref gmqqvierhbxgydqqecei');
    console.log('3. Test your app again!\n');

} catch (error) {
    console.error('❌ Error running diagnostic:', error.message);
}
