import { effect, runInInjectionContext, Type } from "@angular/core";
import Graphic from "@arcgis/core/Graphic";
import MapView from "@arcgis/core/views/MapView";
import { map, Observable, of, tap } from "rxjs";

import { BaseLayer } from "./base-layer";

import { APP_BASE_HREF } from "@angular/common";
import Point from '@arcgis/core/geometry/Point';
import { InfowindowData, LocalStorageKey, TableName } from "../../../app-type";
import { AppInjector } from "../../../services/app-injector";
import { AppEventType } from "../../../services/event.bus";
import { GeomUtils } from "../../../services/GeomUtils";
import { InfoComponent } from '../../info-component/info-component';
import { MarkAttribute } from "../../zhian-attribute/zhian.attribute";
import { BaseFeatureLayer } from "./base-feature-layer";


export class ZhianFeatureLayer extends BaseFeatureLayer {
    protected override getRenderer(): __esri.UniqueValueRenderer {
        const uniqueValueInfos = this.buildUniqueValueInfos()
        return {
            type: "unique-value",
            field: "symbol_name",
            field2: "status",

            uniqueValueInfos,

            defaultSymbol: {
                type: "simple-marker",
                color: "gray"
            } as any,

            visualVariables: [
                {
                    type: "size",
                    field: "symbol_size",
                    minDataValue: 10,
                    maxDataValue: 50,
                    minSize: 16,
                    maxSize: 48
                } as any
            ]
        } as any
    }

    private buildUniqueValueInfos(): any[] {
        const statuses = ["normal", "unchecked", "hasProblem"]

        const infos: any[] = []

        for (const [value, url] of this.symbolService.picSymbols.entries()) {
            for (const status of statuses) {
                infos.push({
                    value: `${value},${status}`,
                    symbol: this.createCIMSymbol(url, status)
                })
            }
        }

        return infos
    }

    private createCIMSymbol(url: string, status: string): any {
        const baseLayer = {
            type: "CIMPictureMarker",
            url,
            size: 24
        }

        if (status === "normal") {
            return this.wrapCIM([baseLayer])
        }

        const outlineLayer = this.createOutlineLayer(status)

        return this.wrapCIM([
            baseLayer,
            outlineLayer
        ])
    }

    private createOutlineLayer(status: string): any {
        let color: number[] = [0, 0, 0, 255]

        if (status === "unchecked") {
            color = [150, 150, 150, 255] // 灰
        } else if (status === "hasProblem") {
            color = [255, 0, 0, 255] // 红
        }

        return {
            type: "CIMVectorMarker",
            size: 32, // 比 icon 大
            frame: { xmin: 0, ymin: 0, xmax: 32, ymax: 32 },

            markerGraphics: [
                {
                    type: "CIMMarkerGraphic",
                    geometry: this.createCircleGeometry(16, 16, 14),
                    symbol: {
                        type: "CIMPolygonSymbol",
                        symbolLayers: [
                            {
                                type: "CIMSolidStroke",
                                width: 2,
                                color
                            }
                        ]
                    }
                }
            ]
        }
    }

    private createCircleGeometry(cx: number, cy: number, r: number): any {
        const points: number[][] = []

        for (let i = 0; i <= 36; i++) {
            const angle = (i / 36) * Math.PI * 2
            points.push([
                cx + Math.cos(angle) * r,
                cy + Math.sin(angle) * r
            ])
        }

        return {
            rings: [points]
        }
    }

    private wrapCIM(layers: any[]): any {
        return {
            type: "cim",
            data: {
                type: "CIMSymbolReference",
                symbol: {
                    type: "CIMPointSymbol",
                    symbolLayers: layers
                }
            }
        }
    }

    protected override getLabelingInfo() {
        return [
            {
                where: "symbol_size >= 40",
                labelExpressionInfo: {
                    expression: "Text($feature.name)"
                },
                symbol: {
                    type: "text",
                    color: "black",
                    font: { size: 18, weight: "bold" }
                }
            },
            {
                where: "symbol_size >= 20 AND symbol_size < 40",
                labelExpressionInfo: {
                    expression: "Text($feature.name)"
                },
                symbol: {
                    type: "text",
                    color: "black",
                    font: { size: 14, weight: "bold" }
                }
            },
            {
                where: "symbol_size < 20",
                labelExpressionInfo: {
                    expression: "Text($feature.name)"
                },
                symbol: {
                    type: "text",
                    color: "black",
                    font: { size: 10, weight: "bold" }
                }
            }
        ]
    }

    protected override getFields(): any[] {
        return [
            { name: "objectid", type: "oid" },
            { name: "id", type: "integer" },
            { name: "name", type: "string" },
            { name: "category", type: "string" },
            { name: "symbol_size", type: "integer" },
            { name: "symbol_name", type: "string" },
            { name: "summary", type: "string" },
            { name: "table_name", type: "string" },
            { name: "status", type: "string" },
        ];
    }

    override priority: number = 10
    override layerName = TableName.zhian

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
            this.updateLayer()
        }
    }

    protected override getInitData(): Observable<any[]> {
        if (!this.filterExtra || this.filterExtra.length === 0) {
            return of([])   // ⭐ 核心
        }
        const extra = { category_array: this.filterExtra }
        return this.api.getFeatures(TableName.zhian, this.mapView.extent, extra)
            .pipe(
                map((res: any) => res.data),
                tap(data => console.log('fetch data with filter', this.filterExtra, data)),
                map((features: any[]) => features.map((f, i) => {
                    return {
                        geometry: {
                            type: "point",
                            x: f.geom.x,
                            y: f.geom.y,
                            spatialReference: { wkid: 4326 }
                        },
                        attributes: {
                            objectid: i + 1,
                            id: f.id,
                            name: f.name,
                            category: JSON.stringify(f.category),
                            symbol_size: f.symbol_size,
                            symbol_name: f.category[0] || 'default',
                            summary: f.summary,
                            status: 'hasProblem'
                        }
                    }
                })))
    }

    override onClick(graphic: Graphic, event: __esri.ViewClickEvent): void {
        console.log('mark click', graphic)
        super.onClick?.(graphic, event)
        const data: InfowindowData = {
            point: graphic.geometry as Point,
            component: InfoComponent,
            data: graphic
        }
        this.appStore.infoWindowData.set(data)
        this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.zhian, id: graphic.attributes.id })
    }

    protected override extentChange(): void {
        console.log('extent change, refresh zhian feature layer')
        this.updateLayer()
    }

    protected override getIsQueryFeature(): boolean {
        return true
    }

    override getAttributeDialogComponent(): Type<any> {
        return MarkAttribute
    }

}