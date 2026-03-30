import { effect, runInInjectionContext, Type } from "@angular/core";
import Graphic from "@arcgis/core/Graphic";
import MapView from "@arcgis/core/views/MapView";
import { map, Observable, of } from "rxjs";

import { BaseLayer } from "./base-layer";

import { APP_BASE_HREF } from "@angular/common";
import Point from '@arcgis/core/geometry/Point';
import { InfowindowData, LocalStorageKey, TableName } from "../../../app-type";
import { AppInjector } from "../../../services/app-injector";
import { AppEventType } from "../../../services/event.bus";
import { GeomUtils } from "../../../services/GeomUtils";
import { InfoComponent } from '../../info-component/info-component';
import { MarkAttribute } from "../../zhian-attribute/zhian.attribute";



export class ZhianLayer extends BaseLayer {

    override priority: number = 10
    override layerName = TableName.zhian
    private preGraphic!: Graphic

    filterExtra: string[] = []


    constructor(mapView: MapView) {
        super(mapView)

        console.log('create zhian layer')
        // 初始化时从 localStorage 获取图层配置,转换成 filterExtra
        this.filterExtra = this.local.getObject(LocalStorageKey.LAYER_CONFIG)?.filter((c: any) => c.value).map((c: any) => c.label) || []
        this.eventBus.on(AppEventType.ZHIAN_LAYER_CHANGE, (e) => this.changeLayer(e))
    }

    private changeLayer(e: string[] | null) {
        if (e) {
            console.log('zhian layer change', e)
            this.filterExtra = e
            this.refresh()
        }
    }

    protected override getInitData(): Observable<any[]> {
        if (!this.filterExtra || this.filterExtra.length === 0) {
            return of([])   // ⭐ 核心
        }
        const extra = { category_array: this.filterExtra }
        return this.api.getFeatures(TableName.zhian, this.mapView.extent, extra).pipe(map((res: any) => res.data))
    }

    protected override getSymbol(item: any) {
        const name: string = item.name;
        const symbol: string = item.category[0] || '易制爆'
        const symbolSize = item.symbol_size || 24
        return this.symbolService.getPointSymbol(symbol, name, symbolSize, 10, 0, this.getFontSize(symbolSize)) as any
    }

    override onClick(graphic: Graphic, event: __esri.ViewClickEvent): void {
        console.log('mark click', graphic.geometry)
        super.onClick?.(graphic, event)
        const data: InfowindowData = {
            point: graphic.geometry as Point,
            component: InfoComponent,
            data: graphic
        }
        this.appStore.infoWindowData.set(data)
        this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.zhian, id: graphic.attributes.id })
    }

    private getFontSize(symbolSize: number = 30): number {
        if (symbolSize <= 10) {
            return 8;
        } else if (symbolSize > 10 && symbolSize <= 20) {
            return 10;
        } else if (symbolSize > 20 && symbolSize <= 40) {
            return 12;
        } else if (symbolSize > 40 && symbolSize <= 50) {
            return 16;
        } else {
            return 18;
        }
    }

    protected override extentChange(): void {
        console.log('extent change, refresh layer')
        this.refresh()
    }

    protected override getIsQueryFeature(): boolean {
        return true
    }

    override getAttributeDialogComponent(): Type<any> {
        return MarkAttribute
    }

}