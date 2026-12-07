/**
 * تنظیمات اتصال به Supabase برای همگام‌سازی ابری داده‌های تیم MCPI
 * ------------------------------------------------------------------
 * اگر این دو مقدار را خالی بگذارید، سامانه به صورت محلی (localStorage) کار می‌کند.
 * پس از ساخت پروژه در Supabase، مقادیر Project URL و anon public key را اینجا قرار دهید.
 */
window.MCPI_SUPABASE_CONFIG = {
  url: 'https://lmuqfzmyirjfmpyseonb.supabase.co/rest/v1/', // مثال: 'https://xxxxxxxxxxxx.supabase.co'
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxtdXFmem15aXJqZm1weXNlb25iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NDM4NzAsImV4cCI6MjExMjIxOTg3MH0.2irA0UOL_mLNy41o5YENiPoWkq_UUWy5PZEbGssaYdY', // کلید anon public از بخش Project Settings -> API
  table: 'mcpi_portal_state',
  rowId: 'main'
};
