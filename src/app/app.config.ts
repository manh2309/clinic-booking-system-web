import { MatPaginatorIntl } from '@angular/material/paginator';
import { MAT_SNACK_BAR_DEFAULT_OPTIONS } from '@angular/material/snack-bar';
import { vietnamesePaginator } from './shared/components/list-tools/list-tools.component';
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { routes } from './app.routes';
import { jwtInterceptor } from './core/interceptors/jwt.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    {provide:MatPaginatorIntl,useFactory:vietnamesePaginator},
    {
      provide: MAT_SNACK_BAR_DEFAULT_OPTIONS,
      useValue: { horizontalPosition: 'right', verticalPosition: 'top', duration: 4500 },
    },
    // Router với tất cả routes và hỗ trợ bind route params vào component input
    provideRouter(routes, withComponentInputBinding()),

    // HttpClient với JWT interceptor
    provideHttpClient(withInterceptors([jwtInterceptor])),

    // Angular Material animations
    provideAnimations(),
  ],
};
