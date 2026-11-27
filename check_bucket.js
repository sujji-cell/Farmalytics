import { createClient } from '@supabase/supabase-js'

const supabaseUrl = "https://gmqqvierhbxgydqqecei.supabase.co"
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdtcXF2aWVyaGJ4Z3lkcXFlY2VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1MjU0MDMsImV4cCI6MjA4MDEwMTQwM30.wU2oGxS17QeDs9ppNNknYtWNWSnT61pvggcca8DYo28"

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkBucket() {
    console.log('Checking plant-images bucket...')
    const { data, error } = await supabase.storage.getBucket('plant-images')

    if (error) {
        console.error('Error accessing bucket:', error)
        // Try to list all buckets to see what exists
        const { data: buckets, error: listError } = await supabase.storage.listBuckets()
        if (listError) {
            console.error('Error listing buckets:', listError)
        } else {
            console.log('Available buckets:', buckets.map(b => b.name))
        }
    } else {
        console.log('Success! Bucket "plant-images" exists.')
        console.log('Public:', data.public)
    }
}

checkBucket()
