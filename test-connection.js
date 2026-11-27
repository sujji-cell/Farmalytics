// Test Supabase Connection
// Run this with: node test-connection.js

require('dotenv').config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

console.log("🔍 Testing Supabase Connection...\n");
console.log("URL:", SUPABASE_URL);
console.log("Key:", SUPABASE_KEY ? SUPABASE_KEY.substring(0, 20) + "..." : "NOT FOUND");
console.log("");

if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.log("❌ Missing environment variables!");
    console.log("Make sure .env file exists with:");
    console.log("  - VITE_SUPABASE_URL");
    console.log("  - VITE_SUPABASE_PUBLISHABLE_KEY");
    process.exit(1);
}

// Test 1: Basic connectivity
console.log("Test 1: Testing basic connectivity...");
fetch(SUPABASE_URL + "/rest/v1/", {
    headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
    }
})
    .then(response => {
        console.log("✅ Connection successful!");
        console.log("   Status:", response.status);

        // Test 2: Check tables
        console.log("\nTest 2: Checking database tables...");
        return fetch(SUPABASE_URL + "/rest/v1/profiles?limit=1", {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
    })
    .then(response => {
        if (response.status === 200) {
            console.log("✅ Profiles table exists!");
            return response.json();
        } else if (response.status === 404) {
            console.log("⚠️  Profiles table not found (404)");
            console.log("   You need to run the database setup SQL script");
            return null;
        } else {
            console.log("⚠️  Unexpected status:", response.status);
            return response.text();
        }
    })
    .then(data => {
        if (data) {
            console.log("   Profiles count:", Array.isArray(data) ? data.length : "N/A");
        }

        // Test 3: Check storage
        console.log("\nTest 3: Checking storage bucket...");
        return fetch(SUPABASE_URL + "/storage/v1/bucket/plant-images", {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
    })
    .then(response => {
        if (response.status === 200) {
            console.log("✅ Storage bucket 'plant-images' exists!");
        } else if (response.status === 404) {
            console.log("⚠️  Storage bucket 'plant-images' not found");
            console.log("   You need to create it in Supabase dashboard");
        } else {
            console.log("⚠️  Storage check status:", response.status);
        }

        console.log("\n" + "=".repeat(50));
        console.log("✅ SUPABASE CONNECTION TEST COMPLETE!");
        console.log("=".repeat(50));
    })
    .catch(error => {
        console.log("\n❌ CONNECTION FAILED!");
        console.log("Error:", error.message);
        console.log("\nPossible causes:");
        console.log("1. Supabase project is paused (resume it in dashboard)");
        console.log("2. Network/DNS issue");
        console.log("3. Incorrect credentials in .env file");
        console.log("\nSolution: Check https://supabase.com/dashboard");
    });
