import { Type } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import Point from "@arcgis/core/geometry/Point";
import Polygon from "@arcgis/core/geometry/Polygon";
import Graphic from "@arcgis/core/Graphic";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import MapView from "@arcgis/core/views/MapView";
import { first, firstValueFrom, Observable, Subject } from "rxjs";
import { InfowindowData, TableName } from "../../../app-type";
import { ApiService } from "../../../services/api.service";
import { AppInjector } from "../../../services/app-injector";
import { AppStore } from "../../../services/app.store";
import { AppEventType, EventBus } from "../../../services/event.bus";
import { GeomUtils } from "../../../services/GeomUtils";
import { LocalStorgeService } from "../../../services/local-storge.service";
import { SymbolService } from "../../../services/symbol.service";
import { Menu } from "../../menu/menu";
import Geometry from "@arcgis/core/geometry/Geometry";
import { ConfigService } from "../../../services/config.service";

/**
 * ✅ BaseLayer
 * 
 * 所有业务图层的抽象基类：
 * - 提供统一的数据加载逻辑；
 * - 封装图层与服务（Http、Message、Symbol）的注入；
 * - 提供创建、编辑、删除要素的通用方法；
 * - 支持事件响应（点击 / 双击 / 悬停 / 右键）；
 * - 管理高亮状态与资源释放；
 */
export abstract class BaseLayer extends GraphicsLayer {
    /** 图层优先级（由 MapEventManager 用于 hitTest 判定） */
    priority = 0;

    /** 当前图层对应的 LayerView（由 layerview-create 获取） */
    public layerView!: __esri.GraphicsLayerView;

    /** 数据加载完成流（可供外部订阅） */
    protected dataLoaded$ = new Subject<any[]>();

    /** RxJS 销毁标志 */
    destroy$ = new Subject<void>();

    /** 工具/服务依赖（通过全局 AppInjector 获取） */
    protected mapView: MapView;
    protected symbolService: SymbolService;
    protected dialog: MatDialog;
    protected appStore: AppStore;
    protected local: LocalStorgeService;

    protected api: ApiService;

    /** 高亮句柄 */
    private highlightHandle: IHandle | null = null;

    protected eventBus: EventBus

    private configService: ConfigService

    constructor(mapView: MapView) {
        super();
        this.mapView = mapView;

        // ✅ 全局依赖注入
        const injector = AppInjector.getInjector();

        this.symbolService = injector.get(SymbolService);
        this.configService = injector.get(ConfigService)

        this.dialog = injector.get(MatDialog);
        this.appStore = injector.get(AppStore);
        this.eventBus = injector.get(EventBus)
        this.api = injector.get(ApiService)
        this.local = injector.get(LocalStorgeService)

        // ✅ 监听 layerView 创建事件（ArcGIS 内部触发）
        this.on("layerview-create", (e) => {
            this.layerView = e.layerView as __esri.GraphicsLayerView;
        });

        // ✅ 订阅全局消息流，实现通用交互（新增 / 更新 / 删除 / 编辑属性）
        this.eventBus.on(AppEventType.CreateGeoComplete, g => this.createFeature(g))
        this.eventBus.on(AppEventType.UpdateGeoComplete, g => g.layer === this && this.editGeometry(g))
        this.eventBus.on(AppEventType.EditAttributes, g => g.layer === this && this.editAttributes(g))
        this.eventBus.on(AppEventType.DeleteFeature, g => g.layer === this && this.deleteFeature(g))
        this.eventBus.on(AppEventType.MAP_EXTENT_CHANGE, e => { this.extentChange() })
        this.eventBus.on(AppEventType.REFRESH_LAYER, e => {
            if (this.layerName === e) {
                this.refresh()
            }
        })
    }

    protected extentChange() { }

    /**
     * ✅ 初始化图层：加载数据并绘制 Graphic
     */
    async refresh(): Promise<void> {
        console.log(`refresh layer: ${this.layerName}`)
        if (!this.getInitData || !this.getSymbol || !this.getIsQueryFeature) {
            throw new Error("必须在子类中实现 getInitData/getGeometry/getSymbol/getIsQueryFeature 才能使用 init()");
        }
        if (!this.getIsQueryFeature()) {
            this.graphics.removeAll()
            return;
        }
        const data = await firstValueFrom(this.getInitData());
        console.log(this.layerName, 'data:', data)
        this.dataLoaded$.next(data);
        this.dataLoaded$.complete();

        //一定放到data后面
        this.graphics.removeAll();

        data.forEach(item => {
            const { geom, ...rest } = item;
            const geometry = GeomUtils.toGeometryAuto(item.geom)

            // if(!this.isInAdminBoundary(geometry)){
            //     return;
            // }

            const graphic = new Graphic({
                geometry: geometry,
                symbol: this.getSymbol!(item),
                attributes: rest,
            });
            this.graphics.add(graphic);
            const hf = this.appStore.hightlightFeature();
            if (hf) {
                const { layerName: tableName, id } = hf;
                if (this.layerName === tableName && item.id === id) {
                    this.highlight(graphic)
                }
            }
        });

    }

    private isInAdminBoundary(geo: __esri.GeometryUnion) {
        const boundary = GeomUtils.toGeometryAuto(this.configService.get('adminBoundry')) as Polygon
        return GeomUtils.isInside(geo, boundary)
    }

    protected getLayerConfig() {
        const layerConfig = this.appStore.layerConfig().find((value) => value.layerName === this.layerName);
        return layerConfig?.isShow ?? false
    }

    // --------------------------- 抽象定义 ---------------------------

    /** 子类必须实现：请求接口数据 */
    protected getInitData?(): Observable<any[]>;

    /** 子类必须实现：从接口数据构造 Geometry */
    protected getGeometry?(item: any): __esri.Geometry;

    /** 子类必须实现：获取符号 Symbol */
    protected getSymbol?(item: any): any;

    /** 子类必须实现：获取符号 Symbol */
    protected getIsQueryFeature?(): boolean;

    protected isCanLongpress?(): boolean;

    /** 子类必须定义：图层名称（用于接口 URL 拼接） */
    abstract layerName: TableName | string;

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

        let point = null;
        if (graphic.geometry?.type === 'polygon') {
            point = (graphic.geometry as Polygon).centroid
        } else {
            point = graphic.geometry as Point
        }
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

    // --------------------------- 数据接口定义 ---------------------------
    protected getAttributeDialogComponent?(): Type<any>;

    // --------------------------- 通用业务逻辑 ---------------------------

    /** ✅ 创建要素：打开属性对话框 + 插入数据库 */
    async createFeature(newGraphic: Graphic) {
        //向子类请求属性对话框
        if(newGraphic.layer?.title !== this.layerName) return;
        console.log('base layer createFeature',newGraphic.layer?.title)
        const dialogComponent = this.getAttributeDialogComponent?.();

        if (!dialogComponent) return;

        let data: any = {}
        if (this.layerName === TableName.police_room) {
            data.point = newGraphic.geometry
        }

        this.dialog.open(dialogComponent, { data })
            .afterClosed()
            .pipe(first())
            .subscribe(attr => {
                console.log(attr)
                if (!attr) {
                    (newGraphic.layer as GraphicsLayer).remove(newGraphic)
                    newGraphic.destroy();
                    return;
                }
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
        const id = graphic.attributes?.id;
        if (!id) return console.error("缺少 id，无法更新");

        const wkt = GeomUtils.toMariaDB(graphic.geometry!);
        this.updateDb(id, { geom: wkt });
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
            .subscribe(attr => {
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

    gotoPoint(point: Point, scale: number) {
        this.mapView.goTo({
            target: point,
            scale: scale
        }, {
            duration: 1000,    // 1秒动画
            easing: "ease-in-out"
        })
    }

    // --------------------------- 数据操作 ---------------------------

    private insertDb(data: any) {
        this.api.create(this.layerName, data).subscribe({
            next: async (res: any) => {
                console.log("create success", res);
                await this.refresh();
            },
            error: (err) => console.error(err)
        });
    }

    private updateDb(id: number, data: any) {
        this.api.update(this.layerName, id, data).subscribe({
            next: (res: any) => {
                console.log(`${this.layerName} update success`, res.id);
                this.refresh();
            },
            error: (err) => console.error(err)
        });
    }

    private deleteDb(id: number) {
        this.api.delete_soft(this.layerName, id).subscribe({
            next: (res: any) => {
                console.log(`${this.layerName} delete success`, res.id);
                this.refresh();
            },
            error: (err) => console.error(err)
        });
    }

    // --------------------------- 销毁 ---------------------------

    override destroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }


    public gotoPoints(points: Point[]) {
        this.mapView.goTo(points, { animate: false }).then(() => {
            var zoomView = {};
            zoomView = this.mapView.extent.expand(2.0);
            this.mapView.goTo(zoomView);
        });
    }

    public gotoPolygon(polygon: Polygon) {

        this.mapView.goTo(polygon, {
            duration: 1000,    // 1秒动画
            easing: "ease-in-out"
        }).then(() => {
            var zoomView = {};
            zoomView = this.mapView.extent.expand(1.0);
            this.mapView.goTo(zoomView);
        });
        // // 获取面的边界框
        // const extent = polygon.extent;
        // console.log(polygon.extent)

        // // 扩展边界框，增加一些缓冲区域
        // const buffer = 0.1;  // 这里的值可以根据需要调整，0.1代表增加10%的边界
        // const expandedExtent = extent.expand(1 + buffer);  // 扩展边界框

        // // 使用 goTo 方法平移和缩放地图，根据面的范围调整视图
        // this.mapView.goTo({
        //     target: expandedExtent
        // }, {
        //     duration: 1000,    // 1秒动画
        //     easing: "ease-in-out"
        // });
    }
}
