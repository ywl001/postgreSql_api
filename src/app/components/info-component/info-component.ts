
import { ChangeDetectorRef, Component, EventEmitter, inject, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import Graphic from '@arcgis/core/Graphic';
import { TableName } from '../../app-type';
import { TipsUtils } from '../../services/AlertUtils';
import { ApiService } from '../../services/api.service';
import { AppStore } from '../../services/app.store';
import { AppEventType, EventBus } from '../../services/event.bus';
import { BaseLayer } from '../map-component/layers.ts/base-layer';
import { ImageViewerService } from '../image-viewer/image-viewer.service';


@Component({
  selector: 'app-info-component',
  imports: [MatIconModule, MatCardModule, MatButtonModule],
  templateUrl: './info-component.html'
})
export class InfoComponent {

  // type = 'village'

  private _data!: Graphic;
  appStore = inject(AppStore)
  private eventBus = inject(EventBus);

  public get data(): Graphic {
    return this._data;
  }

  public set data(value: Graphic) {
    this._data = value;
    console.log(value)
    this.id = value.attributes.id as number
    const tableName = (value.layer as BaseLayer).layerName
    this.eventBus.emit(AppEventType.GET_RELATED_IMAGES, { tableName, id: this.id })
  }

  private id!: number

  images = this.appStore.relatedImages

  @Output() previewImages = new EventEmitter<string[]>();

  constructor(private dialog: MatDialog,
    private imagerViewer: ImageViewerService,
    private api: ApiService,
    private cdr: ChangeDetectorRef) { }

  onPreview(index: number) {
    console.log(this.images())
    this.imagerViewer.open(this.images(), 'image_url', index, this.appStore.isLogin())
    this.imagerViewer.onDel.subscribe(async (res: any) => {
      console.log(res)
      const isDel = await TipsUtils.delConfirm()
      if (isDel) {
        this.eventBus.emit(AppEventType.DELETE, { tableName: TableName.image, id: res.id,related_table:TableName.mark})
      }
    })
  }

}
