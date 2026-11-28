-- ============================================
-- LOCATION-BASED PRICING FEATURE SETUP
-- ============================================
-- Run this script in your Supabase SQL Editor
-- to enable location-based crop price analysis
-- ============================================

-- Step 1: Add location column to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS location TEXT;

-- Step 2: Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_products_location 
ON public.products(location);

CREATE INDEX IF NOT EXISTS idx_products_category_location 
ON public.products(category, location);

CREATE INDEX IF NOT EXISTS idx_products_status_location 
ON public.products(status, location);

-- Step 3: Verify the changes
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns
WHERE table_name = 'products'
ORDER BY ordinal_position;

-- Step 4: (Optional) Add some sample data for testing
-- Uncomment the lines below if you want to add test data

/*
-- Get the first user ID for testing
DO $$
DECLARE
    test_user_id UUID;
BEGIN
    SELECT id INTO test_user_id FROM public.profiles LIMIT 1;
    
    IF test_user_id IS NOT NULL THEN
        -- Insert sample products with locations
        INSERT INTO public.products (seller_id, name, category, price, quantity, unit, location, status)
        VALUES 
            (test_user_id, 'Fresh Tomatoes', 'vegetables', 45.00, 100, 'kg', 'Mumbai', 'available'),
            (test_user_id, 'Organic Wheat', 'grains', 30.00, 500, 'kg', 'Delhi', 'available'),
            (test_user_id, 'Red Onions', 'vegetables', 35.00, 200, 'kg', 'Mumbai', 'available'),
            (test_user_id, 'Basmati Rice', 'grains', 80.00, 300, 'kg', 'Bangalore', 'available'),
            (test_user_id, 'Green Chilies', 'vegetables', 60.00, 50, 'kg', 'Delhi', 'available'),
            (test_user_id, 'Fresh Mangoes', 'fruits', 120.00, 150, 'kg', 'Mumbai', 'available'),
            (test_user_id, 'Potatoes', 'vegetables', 25.00, 400, 'kg', 'Bangalore', 'available'),
            (test_user_id, 'Toor Dal', 'pulses', 110.00, 200, 'kg', 'Delhi', 'available'),
            (test_user_id, 'Bananas', 'fruits', 40.00, 100, 'kg', 'Bangalore', 'available'),
            (test_user_id, 'Turmeric Powder', 'spices', 200.00, 50, 'kg', 'Mumbai', 'available');
        
        RAISE NOTICE 'Sample data inserted successfully!';
    ELSE
        RAISE NOTICE 'No user found. Please create a user account first.';
    END IF;
END $$;
*/

-- Success message
SELECT 'Location-based pricing feature setup completed successfully!' AS status;
