import { Component, ElementRef, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import Graphic from '@arcgis/core/Graphic';
import { importPeopleData, InsertData, TableName } from '../../app-type';
import { TipsUtils } from '../../services/AlertUtils';
import { AppStore } from '../../services/app.store';
import { BaseLayer } from '../map-component/layers.ts/base-layer';
import { SketchManagerService } from '../map-component/sketch-manager.service';
import { PeopleAddComponent } from '../people-add/people-add.component';
import { AppEventType, EventBus } from './../../services/event.bus';

@Component({
  selector: 'app-menu',
  imports: [MatListModule],
  template: `
    <mat-nav-list><mat-action-list>
      @for (item of menu; track $index) {
          <button mat-list-item (click)="onClick(item)">{{item.name}}</button>
      }
    </mat-action-list>
    <input type="file" #fileInput multiple accept=".jpg,.jpeg,.png" hidden />
  `,
})
export class Menu {

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  menu = [
    { name: '添加人员', value: 'addPeople', exclude: [TableName.camera] },
    { name: '导入人员', value: 'importPeople', include: [TableName.building, TableName.mark] },
    { name: '编辑属性', value: 'edit' },
    { name: '移动位置', value: 'move', exclude: [TableName.building, TableName.house] },
    { name: '编辑几何', value: 'editGeo', include: [TableName.building, TableName.house] },
    { name: '上传照片', value: 'upload' },
    { name: '删除', value: 'delete', exclude: [TableName.building, TableName.house] },
  ]

  constructor(private dialog: MatDialog,
    // private sketchManager: SketchManagerService,
    private eventBus: EventBus,
    private store: AppStore) { }

  private _data!: Graphic;
  public get data(): Graphic {
    return this._data;
  }
  public set data(value: Graphic) {
    this._data = value;
    this.tableName = (value.layer as BaseLayer).layerName as TableName
    console.log(this.tableName)

    this.menu = this.menu.filter(item => {
      if (item.include) {
        return item.include.includes(this.tableName);
      }
      if (item.exclude) {
        return !item.exclude.includes(this.tableName);
      }
      return true;
    });
  }

  private tableName!: TableName


  ngAfterViewInit() {
    this.fileInput.nativeElement.addEventListener('change', (e) => {
      console.log('native change', e);
      this.onUpload(e)
    });
  }

  async onClick(item: any) {
    this.store.infoWindowData.set(null)

    if (item.value === 'edit') {
      this.eventBus.emit(AppEventType.EditAttributes, this.data);
    } else if (item.value === 'upload') {
      this.fileInput.nativeElement.click();
    } else if (item.value === 'editGeo' || item.value === 'move') {
      // this.sketchManager.startEdit(this.data)
      this.eventBus.emit(AppEventType.EDIT_GEO_FEATURE, this.data)
    } else if (item.value === 'addPeople') {
      const dialogRef = this.dialog.open(PeopleAddComponent, { data: this.tableName, width: '600px', height: '90%' });
      dialogRef.afterClosed().subscribe(res => {
        if (res) {
          const data: InsertData = {
            tableName: `people_${this.tableName}` as TableName,
            tableData: { ...res, [this.tableName + '_id']: this.data.attributes.id }
          }
          console.log(data)
          this.eventBus.emit(AppEventType.INSERT, data)
        }
      })
    } else if (item.value === 'delete') {
      const isDel = await TipsUtils.delConfirm()
      if (isDel) {
        this.eventBus.emit(AppEventType.DeleteFeature, this.data)
      }
    }
  }

  onUpload(event: any): void {
    const files: FileList = event.target.files;
    const related_table = this.tableName
    const related_id = this.data.attributes.id
    const data = { related_table, files, related_id }
    console.log(files.length)
    if (!files?.length) return;
    this.eventBus.emit(AppEventType.UPLOAD_IMAGES, data)
  }
}
