import { APP_BASE_HREF } from '@angular/common';
import { Component, effect, ElementRef, inject, Inject, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import esriConfig from "@arcgis/core/config";
import * as reactiveUtils from '@arcgis/core/core/reactiveUtils';
import Extent from '@arcgis/core/geometry/Extent';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import TileLayer from "@arcgis/core/layers/TileLayer.js";
import VectorTileLayer from "@arcgis/core/layers/VectorTileLayer.js";
import EsriMap from "@arcgis/core/Map.js";
import MapView from '@arcgis/core/views/MapView';
import { ReplaySubject } from 'rxjs';
import { LocalStorageKey, TableName } from '../../app-type';
import { AppStore } from '../../services/app.store';
import { ConfigService } from '../../services/config.service';
import { AppEventType, EventBus } from '../../services/event.bus';
import { GeomUtils } from '../../services/GeomUtils';
import { LocalStorgeService } from '../../services/local-storge.service';
import { InfoComponent } from '../info-component/info-component';
import { InfowindowService } from '../map-info-window/info-window.service';
import { BaseFeatureLayer } from './layers.ts/base-feature-layer';
import { BaseLayer } from './layers.ts/base-layer';
import { ZhianLayer } from './layers.ts/zhian-layer';
import { MapEventManager } from './map-event-manager';
import { SketchManagerService } from './sketch-manager.service';
import { ZhianFeatureLayer } from './layers.ts/zhian-feature-layer';
import { DynamicLayer } from './layers.ts/dynamic-layer';

@Component({
  selector: 'app-map-component',
  imports: [],
  templateUrl: './map-component.html',
  styleUrl: './map-component.css',
})
export class MapComponent {
  @ViewChild('mapDiv', { static: true }) private mapViewEl!: ElementRef;

  private appStore = inject(AppStore)
  private localStorage = inject(LocalStorgeService)

  private map!: EsriMap;
  private mapView!: MapView;
  private mapReady$ = new ReplaySubject<void>(1); // 👈 地图初始化完成通知

  private imageTileLayer!: TileLayer;
  private vecTileLayer!: VectorTileLayer;

  private zhianLayer!: ZhianLayer;
  private sketchLayer!: GraphicsLayer
  private dynamicLayer!: DynamicLayer

  constructor(
    private eventManager: MapEventManager,
    private sketchManager: SketchManagerService,
    private infoWindow: InfowindowService,
    private configService: ConfigService,
    private dialog: MatDialog,
    private eventBus: EventBus,
    @Inject(APP_BASE_HREF) private baseHref: string
  ) {
    effect(() => {
      const infowIndowData = this.appStore.infoWindowData()
      if (infowIndowData) {
        console.log('show info window')
        this.infoWindow.open(this.mapView, infowIndowData.point, infowIndowData.component, infowIndowData.data, infowIndowData.isShowBtnClose)
        if (infowIndowData.component === InfoComponent) {
          GeomUtils.gotoPoint(this.mapView, infowIndowData.point, this.mapView.scale)
        }

      } else {
        this.infoWindow.closeAll()
      }
    })

    console.log(this.baseHref)
    this.eventBus.on(AppEventType.CREATE_GEO_FEATURE, (e) => { this.createGeoFeature(e) })
    this.eventBus.on(AppEventType.EDIT_GEO_FEATURE, (e) => { this.editGeoFeature(e) })
    this.eventBus.on(AppEventType.CHANGE_LAYER, () => {
      this.imageTileLayer.visible = !this.imageTileLayer.visible
    })
    // this.eventBus.on(AppEventType.SELECT_TO_DOWNLOAD, () => {
    //   this.selectToDownload()
    // })
  }


  async ngAfterViewInit() {
    console.log('after view init')
    this.initializeMap().then(async v => {
      this.eventManager.init(this.mapView);
      this.sketchManager.init(this.mapView)

      if (this.localStorage.getObject(LocalStorageKey.MAP_EXTENT)) {
        const extent = Extent.fromJSON(this.localStorage.getObject(LocalStorageKey.MAP_EXTENT))
        this.mapView.goTo(extent)
      }

      this.sketchLayer = new GraphicsLayer()
      this.map.add(this.sketchLayer)

      // this.zhianLayer = new ZhianLayer(this.mapView)
      // this.map.add(this.zhianLayer)

      const zhianFeatureLayer2 = new ZhianFeatureLayer(this.mapView)

      this.dynamicLayer = new DynamicLayer(this.mapView)
      this.map.add(this.dynamicLayer)

      reactiveUtils.watch(
        () => this.mapView.stationary === true,
        (stationary) => {
          if (stationary) {
            console.log(this.mapView.scale)
            this.eventBus.emit(AppEventType.MAP_EXTENT_CHANGE, this.mapView.extent)
            this.localStorage.setObject(LocalStorageKey.MAP_EXTENT, this.mapView.extent)
          }
        }
      )
    })
  }


  initializeMap(): Promise<any> {
    esriConfig.assetsPath = this.baseHref + 'assets/arcgis';
    esriConfig.fontsUrl = this.baseHref + 'assets/arcgis/fonts';
    const container = this.mapViewEl.nativeElement;


    // const basemap = new Basemap({
    //   baseLayers: [
    //     this.vecTileLayer,
    //   ],
    //   title: "basemap",
    //   id: "basemap"
    // });

    this.map = new EsriMap({
      // basemap: basemap
    })

    this.vecTileLayer = new VectorTileLayer({ url: this.configService.get('vecmapUrl') })
    this.map.add(this.vecTileLayer)

    this.imageTileLayer = new TileLayer({ url: this.configService.get('imageMapUrl') })

    this.map.add(this.imageTileLayer)
    this.imageTileLayer.visible = false;

    const limitExtent = new Extent({
      xmin: 112.384049,
      ymin: 34.814495,
      xmax: 112.614444,
      ymax: 34.921371,
      spatialReference: { wkid: 4326 }
    });

    this.mapView = new MapView({
      map: this.map,
      container: container,
      extent: limitExtent,
      // constraints: {
      //   geometry: limitExtent,
      //   minScale: 500,
      //   maxScale: 50000
      // }
    });

    this.mapView.ui.remove('zoom');
    this.mapView.ui.remove('attribution');

    console.log('map is ready')
    return this.mapView.when();
  }

  private createGeoFeature(tableName: TableName) {
    console.log('create geo feature', tableName)
    const layerMap = new Map<string, any>([
      [TableName.zhian, { layer: this.zhianLayer, type: 'point' }],
    ])
    this.sketchLayer.title = tableName;

    this.sketchManager.startCreate('point', this.sketchLayer)
  }

  editGeoFeature(graphic: __esri.Graphic) {
    console.log('edit geo feature', graphic)
    const g = graphic.clone();
    if (graphic.layer instanceof BaseFeatureLayer) {
      this.sketchLayer.title = (graphic.layer as BaseFeatureLayer).layerName;
      this.sketchLayer.removeAll();
      this.sketchLayer.add(g)
      this.sketchManager.startEdit(g, this.sketchLayer)
    } else if (graphic.layer instanceof BaseLayer) {
      this.sketchManager.startEdit(graphic, graphic.layer)
    }
  }
}
