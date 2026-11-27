# AI Market Analyzer - Quick Deploy Script (PowerShell)
# This script deploys the Edge Function and sets up the API key

Write-Host "🌾 AI Market Analyzer - Deployment Script" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host ""

# Check if Supabase CLI is installed
$supabaseCmd = Get-Command supabase -ErrorAction SilentlyContinue
if (-not $supabaseCmd) {
    Write-Host "❌ Supabase CLI is not installed!" -ForegroundColor Red
    Write-Host "Please install it first: https://supabase.com/docs/guides/cli" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Supabase CLI found" -ForegroundColor Green
Write-Host ""

# Check if user is logged in
Write-Host "Checking Supabase login status..." -ForegroundColor Cyan
$loginCheck = supabase projects list 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Not logged in to Supabase" -ForegroundColor Red
    Write-Host "Please run: supabase login" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Logged in to Supabase" -ForegroundColor Green
Write-Host ""

# Deploy the Edge Function
Write-Host "📦 Deploying analyze-market-prices Edge Function..." -ForegroundColor Cyan
supabase functions deploy analyze-market-prices

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Edge Function deployed successfully!" -ForegroundColor Green
} else {
    Write-Host "❌ Edge Function deployment failed" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🔑 Setting up Gemini API Key..." -ForegroundColor Cyan
$GEMINI_API_KEY = Read-Host "Please enter your Gemini API Key" -AsSecureString
$BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($GEMINI_API_KEY)
$PlainKey = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)

if ([string]::IsNullOrWhiteSpace($PlainKey)) {
    Write-Host "❌ No API key provided" -ForegroundColor Red
    exit 1
}

# Set the secret
supabase secrets set GEMINI_API_KEY="$PlainKey"

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ API Key set successfully!" -ForegroundColor Green
} else {
    Write-Host "❌ Failed to set API key" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🎉 Deployment Complete!" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Run: npm run dev" -ForegroundColor White
Write-Host "2. Navigate to AI Market Analyzer in your app" -ForegroundColor White
Write-Host "3. Select a crop and location" -ForegroundColor White
Write-Host "4. Click 'Analyze Market Prices'" -ForegroundColor White
Write-Host ""
Write-Host "Happy farming! 🌾" -ForegroundColor Green
