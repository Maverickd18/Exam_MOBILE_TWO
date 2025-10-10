import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(
      'https://puiytgotqomqvoiwizms.supabase.co',  // tu URL
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1aXl0Z290cW9tcXZvaXdpem1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk5NzcyNzAsImV4cCI6MjA3NTU1MzI3MH0.k3M7lP6GSOIdP802y0cildSSL5GFPrFlSpjkmvS5aUk'                       // tu anon key
    );
  }

  getClient(): SupabaseClient {
    return this.supabase;
  }
}
