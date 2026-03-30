import { effect, runInInjectionContext } from "@angular/core";
import Graphic from "@arcgis/core/Graphic";
import Extent from "@arcgis/core/geometry/Extent";
import Point from "@arcgis/core/geometry/Point";
import Polygon from "@arcgis/core/geometry/Polygon";
import MapView from "@arcgis/core/views/MapView";
import { GeoType, PositionData, TableName } from "../../../app-type";
import { GeomUtils } from "../../../services/GeomUtils";
import { AppInjector } from "../../../services/app-injector";
import { BaseLayer } from "./base-layer";
import { AppEventType } from "../../../services/event.bus";
import * as reactiveUtils from "@arcgis/core/core/reactiveUtils";

export class DynamicLayer extends BaseLayer {

    override layerName = 'position';

    private state: 'position' | 'download' | 'outline' = 'position'

    constructor(mapView: MapView) {
        console.log('position layer constructor')
        super(mapView);

        runInInjectionContext(AppInjector.getInjector(), () => {
            effect(() => {
                const positions = this.appStore.positionData();
                this.state = 'position'
                this.showPositionData(positions)
            });

            effect(() => {
                this.graphics.removeAll()
                this.state = 'outline'
                const villageOutline = this.appStore.villagesOutline();
                if (villageOutline) {
                    const g = new Graphic({
                        geometry: villageOutline,
                        symbol: this.symbolService.getDashedPolygonSymbol() as any
                    })
                    this.add(g)
                }
            })
        });

        this.eventBus.on(AppEventType.CreateGeoComplete, e => { this.state = 'download' })
    }

    private showPositionData(positions: PositionData[] | null) {
        this.graphics.removeAll()
        if (positions && positions.length > 0) {
            positions?.forEach(data => {
                this.addGraphic(data)
            })
            const points = this.graphics.map(g => g.geometry as Point).toArray()
            this.gotoPoints(points)
            console.log('show position data', this.graphics)
        }
    }

    override onClick(graphic: Graphic, event: __esri.ViewClickEvent): void {
        if (this.state === 'download') {
            console.log('select to download')
            const extent = graphic.geometry?.extent
            console.log(extent)
            // this.downloadSelectedImageMap(extent)
            this.exportExtentToPNG(this.mapView, extent!, 1000)
        } else if (this.state === 'position') {
            this.gotoPoint(graphic.geometry as Point, graphic.attributes.display_scale)
            console.log(graphic.attributes)
            this.appStore.hightlightFeature.set({ layerName: graphic.attributes.table_name, id: graphic.attributes.id })
        }
        this.remove(graphic);
    }

    override onLongPress(graphic: Graphic, event: __esri.ViewHoldEvent): void {
        this.state = 'position'
        this.removeAll()
    }


    private downloadSelectedImageMap(extent: Extent) {
        this.api.downloadExtentMap({ extent }).subscribe({
            next: (res: Blob) => {
                // 2. 准备默认文件名和 MIME 类型
                // 假设您知道后端返回的是 png，或者可以从响应头 Content-Type 中获取（略复杂）
                // 简化处理，使用默认文件名和扩展名
                const defaultFilename = `地图导出_${new Date().toISOString().slice(0, 10)}.png`;

                // 3. 弹窗提示用户输入文件名
                // prompt() 会阻塞，直到用户输入或取消
                const filename = prompt('请输入要保存的文件名:', defaultFilename);

                // 如果用户点击了“取消”或输入为空，则终止下载
                if (!filename) {
                    console.log('用户取消了下载操作。');
                    return;
                }

                // 4. 确保文件名有扩展名（例如 .png 或 .jpg）
                const finalFilename = filename.endsWith('.png') || filename.endsWith('.jpg') || filename.endsWith('.jpeg')
                    ? filename
                    : filename + '.png'; // 假设默认是 png

                // 5. 使用 URL.createObjectURL 创建 Blob 的临时 URL
                const downloadURL = window.URL.createObjectURL(res);

                // 6. 创建一个隐藏的 a 标签进行下载
                const link = document.createElement('a');
                link.href = downloadURL;
                link.download = finalFilename; // 绑定用户输入的文件名

                // 7. 模拟点击并清理
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                // 8. 释放 Blob URL
                window.URL.revokeObjectURL(downloadURL);

                console.log(`文件下载已启动: ${finalFilename}`);
            },
            error: (err) => {
                console.error('图像下载失败:', err);
                alert('下载图像失败，请检查网络或控制台错误。');
            }
        });
    }

    private addGraphic(data: PositionData) {
        const size = 30
        let p!: Point;
        if (data.geom_type === GeoType.polygon) {
            const polygon = GeomUtils.toGeometry('polygon', data.shape) as Polygon
            p = polygon.centroid as Point
            // console.log(p)
        } else if (data.geom_type === GeoType.point) {
            p = GeomUtils.toGeometry('point', data.shape) as Point
        }

        let name: string = data.name || 'aaa'
        if (data.table_name === TableName.building && data.room_number) {
            name = data.name + '---' + data.room_number
        }
        console.log(p)
        const symbol = this.symbolService.getLocationSymbol(name, size, 12, 8, 12, [229, 62, 149, 255]) as any;
        const g: Graphic = new Graphic({
            geometry: p,
            symbol,
            attributes: data
        })
        console.log(g)
        this.graphics.add(g)
    }

    async exportExtentToPNG(view: MapView, extent: Extent, scale = 8000) {

        const xmin = extent.xmin;
        const xmax = extent.xmax;
        const ymin = extent.ymin;
        const ymax = extent.ymax;

        const viewWidth = view.width;
        const viewHeight = view.height;

        // 先移动到目标scale，获取resolution
        await view.goTo({
            center: [(xmin + xmax) / 2, (ymin + ymax) / 2],
            scale: scale
        }, { animate: false });

        // await reactiveUtils.whenOnce(() => this.mapView.stationary === true);
        // await new Promise(r => requestAnimationFrame(r));

        await this.waitRender(view)

        const res = view.resolution;

        const mapWidth = viewWidth * res;
        const mapHeight = viewHeight * res;

        const cols = Math.ceil((xmax - xmin) / mapWidth);
        const rows = Math.ceil((ymax - ymin) / mapHeight);

        console.log("rows:", rows, "cols:", cols);

        const canvas = document.createElement("canvas");
        canvas.width = cols * viewWidth;
        canvas.height = rows * viewHeight;

        const ctx = canvas.getContext("2d");

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {

                const centerX = xmin + col * mapWidth + mapWidth / 2;
                const centerY = ymax - row * mapHeight - mapHeight / 2;

                console.log("capture:", row, col);

                await view.goTo({
                    center: [centerX, centerY],
                    scale: scale
                }, { animate: false });

                // await reactiveUtils.whenOnce(() => this.mapView.stationary === true);

                // // 再等一帧确保GPU渲染完成
                // await new Promise(r => requestAnimationFrame(r));

                await this.waitRender(view)

                const screenshot = await view.takeScreenshot({
                    width: viewWidth,
                    height: viewHeight,
                    format: "png"
                });

                const img = new Image();
                img.src = screenshot.dataUrl;

                await new Promise(resolve => {
                    img.onload = resolve;
                });

                ctx?.drawImage(
                    img,
                    col * viewWidth,
                    row * viewHeight
                );
            }
        }

        const link = document.createElement("a");
        link.download = "map.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
    }

    private async waitRender(view: MapView) {
        // 1 等地图停止
        await reactiveUtils.whenOnce(() => view.stationary);

        // 2 等所有 LayerView 更新完成
        await reactiveUtils.whenOnce(() =>
            view.layerViews.every(lv => !lv.updating)
        );
        // 3 等 GPU 最后一帧
        await new Promise(r => requestAnimationFrame(r));
    }

}