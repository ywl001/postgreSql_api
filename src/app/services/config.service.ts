import { HttpClient } from '@angular/common/http';
import { Injectable, signal, WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SelectResult } from '../app-type';

export interface AppConfig {
    vecmapUrl: string;
    imageMapUrl: string;
    patchImageMapUrl:string;
    imageTileExportUrl:string;
    imageDir: string;
    symbolData: WritableSignal<any[]>;
    adminBoundry:any;
}

@Injectable({ providedIn: 'root' })
export class ConfigService {
    private config!: AppConfig;

    constructor(private http: HttpClient) { }

    async load() {
        console.log('load')
        const config = await firstValueFrom(this.http.get<AppConfig>('/pg_api/assets/config'));
        this.config = config;
        const symbolData = (await firstValueFrom(this.http.get<SelectResult>('/pg_api/api/symbols?category=治安'))).data

        const adminBoundary:any = (await firstValueFrom(this.http.get('/pg_api/api/map/town/朝阳镇')))
        this.config.adminBoundry = adminBoundary.geom;
        console.log(adminBoundary)

        this.config.symbolData = signal([])
        this.config.symbolData.set(symbolData.map(s => ({ ...s, url: this.config.imageDir + s.url })).filter(s=>s.category === '治安'))
        console.log(this.config.symbolData())
    }

    get<K extends keyof AppConfig>(key: K): AppConfig[K] {
        return this.config[key];
    }
}
