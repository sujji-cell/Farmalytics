import { createClient } from '@supabase/supabase-js'

// Hardcoded from your .env for this test
const supabaseUrl = "https://gmqqvierhbxgydqqecei.supabase.co"
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdtcXF2aWVyaGJ4Z3lkcXFlY2VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1MjU0MDMsImV4cCI6MjA4MDEwMTQwM30.wU2oGxS17QeDs9ppNNknYtWNWSnT61pvggcca8DYo28"

console.log('Checking connection to:', supabaseUrl)

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkTables() {
    console.log('Attempting to fetch profiles...')

    // Try to select just one column to be minimal
    const { data, error, status, statusText } = await supabase
        .from('profiles')
        .select('id')
        .limit(1)

    console.log('----------------------------------------')
    console.log('Status:', status, statusText)

    if (error) {
        console.error('ERROR:', error)
        if (status === 406) {
            console.log('\n❌ DIAGNOSIS: 406 Not Acceptable')
            console.log('The API cannot find a schema for this request.')
            console.log('1. Did you run the SQL in the RIGHT project? (gmqqvierhbxgydqqecei)')
            console.log('2. Did you run "NOTIFY pgrst, \'reload config\';"?')
        } else if (status === 404) {
            console.log('\n❌ DIAGNOSIS: 404 Not Found')
            console.log('The "profiles" table DOES NOT EXIST.')
        }
    } else {
        console.log('✅ SUCCESS! Table "profiles" is accessible.')
        console.log('Data sample:', data)
    }
    console.log('----------------------------------------')
}

checkTables()
