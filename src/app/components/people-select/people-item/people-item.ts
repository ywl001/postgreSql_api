import { TableName } from './../../../app-type';
import { ChangeDetectorRef, Component, EventEmitter, Inject, Input, Output } from '@angular/core';
import { People } from '../../../app-type';
import { ConfigService } from '../../../services/config.service';
import { ApiService } from '../../../services/api.service';
import { map, filter } from 'rxjs';

@Component({
  selector: 'app-people-item',
  templateUrl: './people-item.html',
  styleUrls: ['./people-item.scss']
})
export class PeopleItemComponent {

  pInfo: string = ''

  private _data!: People;

  imgUrl: string = 'assets/img/noPhoto.png'

  @Output() selectPeople: EventEmitter<People> = new EventEmitter();


  // private serverConfig
  constructor(private configService: ConfigService,
    private api: ApiService,
    private cdr: ChangeDetectorRef) { }

  @Input()
  set data(value: People) {
    this._data = value;

    this.imgUrl = 'assets/img/noPhoto.png'
    this.getPeoplePhotos(value)

    if (!value.id) {
      this.imgUrl = this.imgUrl;
      this.pInfo = '添加人员'
    } else {
      this.pInfo = value.name + '-' + value?.pid?.substring(6, 10);
    }
  }

  onClick() {
    this.selectPeople.emit(this._data)
  }

  private getPeoplePhotos(people: People) {
    console.log('aaaa')
    if (people.id) {
      const imageDir = this.configService.get('imageDir')
      this.api.getRelatedImages(TableName.people,people.id).pipe(
        map(res => res.data),
        filter((data): data is any[] => Array.isArray(data) && data.length > 0),
        map(res => res.map(p => {
          p.image_url = imageDir + p.image_url;
          p.thumb_url = imageDir + p.thumb_url;
          return p;
        }))
      ).subscribe(
        res => {
          if (res.length > 0) {
            this.imgUrl = res[0].thumb_url;
            this.cdr.detectChanges()
          }
        }
      )
    }
  }

  onImgError(e: any) {
    console.log('error')
    e.target.src = 'assets/img/noPhoto.png'
  }
}
