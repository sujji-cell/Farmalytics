#!/bin/bash

# AI Market Analyzer - Quick Deploy Script
# This script deploys the Edge Function and sets up the API key

echo "🌾 AI Market Analyzer - Deployment Script"
echo "=========================================="
echo ""

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null
then
    echo "❌ Supabase CLI is not installed!"
    echo "Please install it first: https://supabase.com/docs/guides/cli"
    exit 1
fi

echo "✅ Supabase CLI found"
echo ""

# Check if user is logged in
echo "Checking Supabase login status..."
if ! supabase projects list &> /dev/null
then
    echo "❌ Not logged in to Supabase"
    echo "Please run: supabase login"
    exit 1
fi

echo "✅ Logged in to Supabase"
echo ""

# Deploy the Edge Function
echo "📦 Deploying analyze-market-prices Edge Function..."
supabase functions deploy analyze-market-prices

if [ $? -eq 0 ]; then
    echo "✅ Edge Function deployed successfully!"
else
    echo "❌ Edge Function deployment failed"
    exit 1
fi

echo ""
echo "🔑 Setting up Gemini API Key..."
echo "Please enter your Gemini API Key:"
read -s GEMINI_API_KEY

if [ -z "$GEMINI_API_KEY" ]; then
    echo "❌ No API key provided"
    exit 1
fi

# Set the secret
supabase secrets set GEMINI_API_KEY="$GEMINI_API_KEY"

if [ $? -eq 0 ]; then
    echo "✅ API Key set successfully!"
else
    echo "❌ Failed to set API key"
    exit 1
fi

echo ""
echo "🎉 Deployment Complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Run: npm run dev"
echo "2. Navigate to AI Market Analyzer in your app"
echo "3. Select a crop and location"
echo "4. Click 'Analyze Market Prices'"
echo ""
echo "Happy farming! 🌾"
