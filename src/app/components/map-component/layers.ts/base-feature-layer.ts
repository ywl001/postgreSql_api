import Graphic from "@arcgis/core/Graphic";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import { first, firstValueFrom, Observable, Subject } from "rxjs";
import { InfowindowData, TableName } from "../../../app-type";
import { Menu } from "../../menu/menu";
import { AppInjector } from "../../../services/app-injector";
import { AppStore } from "../../../services/app.store";
import { AppEventType, EventBus } from "../../../services/event.bus";
import { GeomUtils } from "../../../services/GeomUtils";
import { ApiService } from "../../../services/api.service";
import { Type } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { SymbolService } from "../../../services/symbol.service";
import MapView from "@arcgis/core/views/MapView";
import { LocalStorgeService } from "../../../services/local-storge.service";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";

export abstract class BaseFeatureLayer extends FeatureLayer {

    /** 当前图层对应的 LayerView（由 layerview-create 获取） */
    protected layerView!: __esri.FeatureLayerView;

    abstract layerName: string; // 每个子类图层必须有一个唯一的名字

    /** 子类必须实现：请求接口数据 */
    protected abstract getInitData(): Observable<any[]>;

    protected abstract getRenderer(): __esri.Renderer;

    protected abstract getLabelingInfo(): any;

    protected abstract getFields(): __esri.Field[];

    /** 子类必须实现：获取符号 Symbol */
    protected getIsQueryFeature?(): boolean;

    protected abstract extentChange(): void;

    protected getAttributeDialogComponent?(): Type<any>;

    priority = 0;


    /** 数据加载完成流（可供外部订阅） */
    protected dataLoaded$ = new Subject<any[]>();
    protected mapView: __esri.MapView;
    protected appStore: AppStore;
    protected eventBus: EventBus;
    protected api: ApiService;
    protected dialog: MatDialog;
    protected symbolService: SymbolService;
    protected local: LocalStorgeService;

    /** 高亮句柄 */
    private highlightHandle: IHandle | null = null;

    constructor(mapView: __esri.MapView) {
        super();
        // ✅ 全局依赖注入
        const injector = AppInjector.getInjector();
        this.appStore = injector.get(AppStore);
        this.eventBus = injector.get(EventBus);
        this.api = injector.get(ApiService);
        this.dialog = injector.get(MatDialog);
        this.symbolService = injector.get(SymbolService);
        this.local = injector.get(LocalStorgeService)


        // ✅ 订阅全局消息流，实现通用交互（新增 / 更新 / 删除 / 编辑属性）
        this.eventBus.on(AppEventType.CreateGeoComplete, g => this.createFeature(g))
        this.eventBus.on(AppEventType.UpdateGeoComplete, g => this.editGeometry(g))
        this.eventBus.on(AppEventType.EditAttributes, g => g.layer === this && this.editAttributes(g))
        this.eventBus.on(AppEventType.DeleteFeature, g => g.layer === this && this.deleteFeature(g))
        this.eventBus.on(AppEventType.MAP_EXTENT_CHANGE, e => { this.extentChange() })
        this.eventBus.on(AppEventType.REFRESH_LAYER, e => {
            if (this.layerName === e) {
                this.updateLayer()
            }
        })

        this.mapView = mapView;
        this.init();

    }

    private init() {
        const props = {
            source: [],
            geometryType: "point", // 默认点图层，子类可覆盖
            spatialReference: { wkid: 4326 },
            objectIdField: "id", // 假设接口数据都有唯一 id 字段
            fields: this.getFields(),
            featureReduction: {
                type: "cluster",
                clusterRadius: "60px",
                // 👉 圆圈
                symbol: {
                    type: "simple-marker",
                    style: "circle",
                    color: "rgba(0, 150, 255, 0.6)",
                    size: 40,
                    outline: {
                        color: "#ffffff",
                        width: 2
                    }
                },
                // 👉 数字
                labelingInfo: [
                    {
                        labelExpressionInfo: {
                            expression: "$feature.cluster_count"
                        },
                        symbol: {
                            type: "text",
                            color: "white",
                            font: {
                                size: 14,
                                weight: "bold"
                            }
                        },
                        labelPlacement: "center-center"
                    }
                ]
            },
            labelingInfo: this.getLabelingInfo(),
            // renderer: this.getRenderer()
        }

        this.set(props);

        this.on('layerview-create', (event) => {
            if (event.layerView.layer === this) {
                this.layerView = event.layerView as __esri.FeatureLayerView;
            }
        })
        this.mapView.map?.add(this)
    }

    /**
        * ✅ 初始化图层：加载数据并绘制 Graphic
        */
    async updateLayer(): Promise<void> {
        console.log(`refresh feature layer: ${this.layerName}`)
        if (!this.getInitData || !this.getIsQueryFeature) {
            throw new Error("必须在子类中实现 getInitData/getGeometry/getSymbol/getIsQueryFeature 才能使用 init()");
        }
        if (!this.getIsQueryFeature()) {
            return;
        }
        const data = await firstValueFrom(this.getInitData());
        console.log(this.layerName, 'data:', data)
        this.dataLoaded$.next(data);
        this.dataLoaded$.complete();

        // const features = this.buildFeatures(data);
        // console.log('built features:', features)

        // this.syncRenderer(features);
        this.renderer = this.getRenderer();

        await this.syncEdits(data);
    }

    private async syncEdits(newFeatures: any[]) {
        const old = await this.queryFeatures();
        console.log('old features:', old)
        const oldMap = new Map(
            old.features.map(f => [f.attributes.objectid, f])
        );

        const addFeatures = [];
        const updateFeatures = [];
        const newIds = new Set();

        for (const f of newFeatures) {
            const id = f.attributes.objectid;
            newIds.add(id);

            if (!oldMap.has(id)) {
                addFeatures.push(f);
            } else {
                updateFeatures.push(f);
            }
        }

        const deleteFeatures = old.features.filter(
            f => !newIds.has(f.attributes.objectid)
        );

        await this.applyEdits({
            addFeatures,
            updateFeatures,
            deleteFeatures
        });


        const hf = this.appStore.hightlightFeature();

        if (hf) {
            const { layerName: tableName, id } = hf;
            const features = (await this.queryFeatures()).features
            console.log('query features after edits', features)
            
            features.forEach(f => {
                console.log(f.attributes.id,id,tableName,this.layerName)
                if (f.attributes.id === id && tableName === this.layerName) {
                    this.highlight(f);
                }
            });
        }
    }


    // --------------------------- 事件回调 ---------------------------

    onClick?(graphic: Graphic, event: __esri.ViewClickEvent): void {
        console.log('base layer on click')
        if (graphic.layer === this) {
            this.highlight(graphic)
            this.appStore.hightlightFeature.set({ layerName: this.layerName, id: graphic.attributes.id })
        } else {
            console.log('clear hight', this.layerName)
            this.clearHighlight()
        }
    }
    onDoubleClick?(graphic: Graphic, event: __esri.ViewDoubleClickEvent): void;
    onRightClick?(graphic: Graphic, event: __esri.ViewClickEvent): void;
    onMouseOver?(graphic: Graphic, event: __esri.ViewPointerMoveEvent): void;
    onMouseOut?(graphic: Graphic, event: __esri.ViewPointerMoveEvent): void;
    onLongPress?(graphic: Graphic, event: __esri.ViewHoldEvent): void {

        let point = graphic.geometry as __esri.Point;
        if (point) {

            const infoData: InfowindowData = {
                point,
                component: Menu,
                data: graphic,
                isShowBtnClose: false
            }
            this.appStore.infoWindowData.set(infoData)
        }

    }

    // --------------------------- 高亮管理 ---------------------------

    highlight(graphic: Graphic) {
        this.clearHighlight();
        if (!graphic || !this.layerView) return;
        this.highlightHandle = this.layerView.highlight(graphic);
    }

    clearHighlight() {
        if (this.highlightHandle) {
            this.highlightHandle.remove();
            this.highlightHandle = null;
        }
    }

    // --------------------------- 通用业务逻辑 ---------------------------

    /** ✅ 创建要素：打开属性对话框 + 插入数据库 */
    async createFeature(newGraphic: Graphic) {
        if (newGraphic.layer?.title !== this.layerName) return;
        //向子类请求属性对话框
        console.log('base layer createFeature', newGraphic.layer?.title)
        const dialogComponent = this.getAttributeDialogComponent?.();

        if (!dialogComponent) return;

        let data: any = {}
        if (this.layerName === TableName.police_room) {
            data.point = newGraphic.geometry
        }

        this.dialog.open(dialogComponent, { data })
            .afterClosed()
            .pipe(first())
            .subscribe((attr: any) => {
                console.log(attr)
                if (!attr) {
                    return;
                }
                (newGraphic.layer as GraphicsLayer).remove(newGraphic)
                newGraphic.destroy();
                const postData = {
                    geom: GeomUtils.toMariaDB(newGraphic.geometry!),
                    ...attr
                };
                console.log(postData)
                this.insertDb(postData);
            });
    }

    /** ✅ 编辑几何：更新坐标字段 */
    async editGeometry(graphic: Graphic) {
        console.log('base layer editGeometry', graphic.layer?.title)
        if (graphic.layer?.title !== this.layerName) return;
        const id = graphic.attributes?.id;
        if (!id) return console.error("缺少 id，无法更新");

        const wkt = GeomUtils.toMariaDB(graphic.geometry!);
        this.updateDb(id, { geom: wkt });

        (graphic.layer as GraphicsLayer).remove(graphic)
        graphic.destroy();
    }

    /** ✅ 编辑属性：弹出表单修改属性 */
    editAttributes(graphic: Graphic) {
        const dialogComponent = this.getAttributeDialogComponent?.();
        if (!dialogComponent) return;
        let data = graphic.attributes
        if (this.layerName === TableName.police_room) {
            data.point = graphic.geometry
        }
        this.dialog.open(dialogComponent, { data })
            .afterClosed()
            .pipe(first())
            .subscribe((attr: any) => {
                if (!attr) return;
                const id = graphic.attributes.id;
                this.updateDb(id, attr);
            });
    }

    /** ✅ 删除要素：调用接口 + 从图层移除 */
    deleteFeature(g: Graphic) {
        const id = g.attributes?.id;
        if (!id) return console.warn("该要素没有 id，无法删除");
        this.deleteDb(id)
    }

    // --------------------------- 数据操作 ---------------------------

    private insertDb(data: any) {
        this.api.create(this.layerName, data).subscribe({
            next: async (res: any) => {
                console.log("create success", res);
                await this.updateLayer();
            },
            error: (err) => console.error(err)
        });
    }

    private updateDb(id: number, data: any) {
        this.api.update(this.layerName, id, data).subscribe({
            next: (res: any) => {
                console.log(`${this.layerName} update success`, res.id);
                this.updateLayer();
            },
            error: (err) => console.error(err)
        });
    }

    private deleteDb(id: number) {
        this.api.delete_soft(this.layerName, id).subscribe({
            next: (res: any) => {
                console.log(`${this.layerName} delete success`, res.id);
                this.updateLayer();
            },
            error: (err) => console.error(err)
        });
    }

}
