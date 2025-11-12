// src/services/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://cvjnihhdipqfzullyywt.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN2am5paGhkaXBxZnp1bGx5eXd0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5NDI3MzYsImV4cCI6MjA3ODUxODczNn0.yJw1E5VnkO3ZpJOLuXs6wfElZ-nTHGWj_uwLt7qdw9M';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
  },
});