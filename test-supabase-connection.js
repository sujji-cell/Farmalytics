// Test Supabase Connection
// Run this with: node test-supabase-connection.js

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://aeaeclrtftsjtoaudwqr.supabase.co";

console.log("Testing Supabase connection...");
console.log("URL:", SUPABASE_URL);

fetch(SUPABASE_URL + "/rest/v1/")
  .then(response => {
    console.log("✅ Connection successful!");
    console.log("Status:", response.status);
    return response.text();
  })
  .then(data => {
    console.log("Response:", data);
  })
  .catch(error => {
    console.log("❌ Connection failed!");
    console.log("Error:", error.message);
    console.log("\nPossible causes:");
    console.log("1. Supabase project doesn't exist");
    console.log("2. Network/DNS issue");
    console.log("3. Incorrect URL in .env file");
    console.log("\nSolution: Create a new Supabase project at https://supabase.com");
  });
