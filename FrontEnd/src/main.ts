import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app'; // Zakładam, że ścieżka do Twojego app.ts to './app/app'
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideZoneChangeDetection } from '@angular/core';

bootstrapApplication(App, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    
    // Umożliwiamy działanie HttpClient (do komunikacji z API C#)
    // z nowoczesnym 'fetch' API
    provideHttpClient(withFetch()) 
  ]
}).catch((err) => console.error(err));