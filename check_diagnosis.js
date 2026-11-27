import { createClient } from '@supabase/supabase-js'

const supabaseUrl = "https://gmqqvierhbxgydqqecei.supabase.co"
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdtcXF2aWVyaGJ4Z3lkcXFlY2VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1MjU0MDMsImV4cCI6MjA4MDEwMTQwM30.wU2oGxS17QeDs9ppNNknYtWNWSnT61pvggcca8DYo28"

const supabase = createClient(supabaseUrl, supabaseKey)

async function check() {
    console.log('Checking plant_diagnoses table...')
    const { data, error } = await supabase.from('plant_diagnoses').select('*').limit(1)

    if (error) {
        console.error('Error accessing plant_diagnoses:', error)
    } else {
        console.log('Success! plant_diagnoses table is accessible.')
    }
}

check()
