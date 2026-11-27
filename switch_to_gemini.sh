#!/bin/bash
# Quick script to update the API key to Google Gemini
# After getting your Gemini key from https://aistudio.google.com/app/apikey
# Replace YOUR_GEMINI_KEY_HERE with your actual key and run this

echo "Updating API key to Google Gemini..."
npx supabase secrets set LOVABLE_API_KEY=YOUR_GEMINI_KEY_HERE --project-ref gmqqvierhbxgydqqecei

echo ""
echo "✅ Done! The Edge Function will now use Google Gemini (free tier)"
echo ""
echo "Test your app now - it should work without quota issues!"
