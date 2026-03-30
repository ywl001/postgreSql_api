import { ApplicationConfig, inject, Injector, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { AppInjector } from './services/app-injector';
import { ConfigService } from './services/config.service';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { loadingInterceptor } from './services/loading.Interceptor';
import { APP_BASE_HREF, PlatformLocation } from '@angular/common';
import { IconService } from './services/Icon.service';


// 1. 定义一个 Factory 函数来获取 <base href> 的值
function getBaseHref(platformLocation: PlatformLocation): string {
  // 从 DOM 中获取 <base href> 的值
  // 确保它在应用启动时是可用的
  return platformLocation.getBaseHrefFromDOM();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([loadingInterceptor])),
    provideAppInitializer(() => {
      const injector = inject(Injector);
      AppInjector.setInjector(injector);
    }),

    provideAppInitializer(() => {
      const config = inject(ConfigService);
      return config.load()
    }),

    provideAppInitializer(() => {
      const iconService = inject(IconService)
      return iconService.registerIcons()
    }),
    provideRouter(routes),
    {
      provide: APP_BASE_HREF,
      useFactory: getBaseHref,
      deps: [PlatformLocation] // 依赖注入 PlatformLocation
    },
  ]
};
