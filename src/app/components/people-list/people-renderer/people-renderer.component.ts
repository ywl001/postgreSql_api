
import { AppConfig } from './../../../services/config.service';
import { Component, Input, ViewChild, ElementRef, ChangeDetectorRef, SimpleChanges, Output, EventEmitter, inject, effect } from "@angular/core";
import { filter, map } from "rxjs";
import { People, TableName } from "../../../app-type";
import { ApiService } from "../../../services/api.service";
import { ConfigService } from "../../../services/config.service";
import { AppStore } from '../../../services/app.store';
import { TipsUtils } from '../../../services/AlertUtils';
import { AppEventType, EventBus } from '../../../services/event.bus';
import { ImageViewerService } from '../../image-viewer/image-viewer.service';
import { FocusIconComponent } from './focus-icon/focus-icon.component';
import { PeopleMenuComponent } from '../people-menu/people-menu.component';


@Component({
  selector: 'app-people-renderer',
  templateUrl: './people-renderer.component.html',
  styleUrls: ['./people-renderer.component.scss'],
  imports: [ FocusIconComponent,PeopleMenuComponent]
})
export class PeopleRendererComponent {

  private store = inject(AppStore)
  private configService = inject(ConfigService)

  @Input() data!: People

  @Input() selected: boolean = false

  @Output() select: EventEmitter<number> = new EventEmitter()

  photos = [{ image_url: 'assets/img/noPhoto.png', thumb_url: 'assets/img/noPhoto.png' }]

  selectedBg = 'light-blue'

  isShowMenu: boolean = false;


  isLogin = false;
  focusInfo!: any[]

  @ViewChild('root', { static: false }) rootDiv!: ElementRef

  constructor(private apiService: ApiService,
    private imageViewer: ImageViewerService,
    private eventBus: EventBus,
    private cdr: ChangeDetectorRef) {

    effect(() => {
      const p = this.store.selectedPeople()
      console.log('selected people ', p)
      if (p) {
        this.selected = p.id === this.data.id
      }
    })

    effect(() => {
      this.isLogin = this.store.isLogin()
    })
  }

  ngOnInit() {

  }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('people render set data')
    if (changes['data']) {
      // console.log(this.data)
      this.selected = false
      this.photos = [{ image_url: 'assets/img/noPhoto.png', thumb_url: 'assets/img/noPhoto.png' }]
      this.getPeoplePhotos(this.data)
      this.getPeople_focus(this.data)
    }
  }

  private getPeoplePhotos(people: People) {
    if (people.id) {
      const imageDir = this.configService.get('imageDir')
      this.apiService.getRelatedImages(TableName.people, people.id).pipe(
        map(res => res.data),
        filter((data): data is any[] => Array.isArray(data) && data.length > 0),
        map(res => res.map(p => {
          p.image_url = imageDir + p.image_url;
          p.thumb_url = imageDir + p.thumb_url;
          return p;
        }))
      ).subscribe(
        res => {
          this.photos = res;
          this.cdr.detectChanges();
          console.log('get people photo ok', this.photos)
        }
      )
    }
  }

  getPeople_focus(p: People) {
    console.log('get people focus')
    if (p.id) {
      this.apiService.getPeopleFocus(p.id).subscribe(res => {
        console.log(res.data)
        this.focusInfo = res.data
        console.log(this.isLogin)
        this.cdr.detectChanges();
      })
    }
  }

  ngAfterViewInit() {
    // console.log(this.rootDiv.nativeElement.clientHeight)
  }

  onRootClick() {
    this.store.selectedPeople.set(this.data)
  }

  onRootLeave() {
    this.isShowMenu = false;
  }

  onRootEnter() {
    console.log('root mouse enter')
    this.isShowMenu = true;
  }

  clickPhoto(index: number) {
    this.imageViewer.open(this.photos, 'image_url', index, this.store.isLogin())
    this.imageViewer.onDel.subscribe(async (res: any) => {
      const isDel = await TipsUtils.delConfirm()
      if (isDel) {
        this.eventBus.emit(AppEventType.DELETE, { tableName: TableName.image, id: res.id, related_table: TableName.people })
      }
    })
  }

  onError(e: any) {
    console.log('error', e)
    e.target.src = 'assets/img/noPhoto.png'
  }
}
