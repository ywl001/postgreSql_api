import { Injectable } from "@angular/core";
import { MatIconRegistry } from "@angular/material/icon";
import { DomSanitizer } from "@angular/platform-browser";
import { IconName } from "../app-type";

@Injectable({
    providedIn: 'root', // 全局单例
})
export class IconService {

    private svgIcons = [
        { name: IconName.location, url: 'assets/icons/location.svg' },
        { name: IconName.people, url: 'assets/icons/people.svg' },
        { name: IconName.clear, url: 'assets/icons/clear.svg' },
        { name: IconName.clear_over, url: 'assets/icons/clear_over.svg' },
        { name: IconName.voice, url: 'assets/icons/voice.svg' },
        { name: IconName.voice_over, url: 'assets/icons/voice_over.svg' },
        { name: IconName.random, url: 'assets/icons/random.svg' },
      ];

    constructor(
        private iconRegistry: MatIconRegistry,
        private sanitizer: DomSanitizer
    ) { }

    registerIcons(): void {
        this.svgIcons.forEach(icon => {
          this.iconRegistry.addSvgIcon(
            icon.name,
            this.sanitizer.bypassSecurityTrustResourceUrl(icon.url)
          );
        });
      }
}