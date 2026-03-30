import { AppStore } from './../../../services/app.store';
import { Dialog } from "@angular/cdk/dialog";
import { ChangeDetectorRef, Component, effect, inject, Input } from "@angular/core";
import { DelData, People, TableName, UpdateData } from '../../../app-type';
import { MatDialog } from '@angular/material/dialog';
import { PeopleAttribute } from '../../people-attribute/people-attribute';
import { AppEventType, EventBus } from '../../../services/event.bus';
import { TipsUtils } from '../../../services/AlertUtils';
import { IconButton } from "../../icon-button/icon-button";

@Component({
  selector: 'app-people-menu',
  templateUrl: './people-menu.component.html',
  styleUrls: ['./people-menu.component.scss'],
  imports: [IconButton]
})
export class PeopleMenuComponent {

  @Input() data!: People;

  private appStore = inject(AppStore)

  isLogin = false;

  constructor(private dialog: MatDialog,
    private eventBus: EventBus) {
    effect(() => {
      this.isLogin = this.appStore.isLogin();
    })
  }

  private singClick: boolean = true;


  ngOnInit() {

  }

  showPosition() {
    this.eventBus.emit(AppEventType.GET_PEOPLE_POSITION, this.data.id)
  }

  showRelative() {
    this.appStore.familyTreeStartPeople.set({ ...this.data })
  }

  showFamily() {
    this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.people_home, id: this.data.id })
  }


  onUpload(event: any) {
    console.log('upload')
    const files: FileList = event.target.files;
    const related_table = TableName.people
    const related_id = this.data.id
    const pid = this.data.pid
    const data = { related_table, related_id, files }
    if (!files?.length) return;

    this.eventBus.emit(AppEventType.UPLOAD_IMAGES, data)
  }

  onEdit() {
    const dialogRef = this.dialog.open(PeopleAttribute, { data: this.data })
    dialogRef.afterClosed().subscribe(res => {
      if (res.people && this.data.id) {
        const data: UpdateData = {
          tableName: TableName.people,
          updateData: res.people,
          id: this.data.id
        }
        this.eventBus.emit(AppEventType.UPDATE, data)
      }
      if (this.data.relation_table && this.data.relation_id && res[this.data.relation_table]) {
        const data: UpdateData = {
          tableName: this.data.relation_table,
          updateData: res[this.data.relation_table],
          id: this.data.relation_id
        }
        this.eventBus.emit(AppEventType.UPDATE, data)
      }
    })
  }

  async delPeople() {
    const isDel = await TipsUtils.delConfirm()
    if (isDel && this.data.relation_table && this.data.relation_id) {
      const data: DelData = {
        tableName: this.data.relation_table,
        id: this.data.relation_id
      }
      this.eventBus.emit(AppEventType.DELETE, data)
    }
  }

}
