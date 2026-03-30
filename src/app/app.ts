import { AsyncPipe } from '@angular/common';
import { ChangeDetectorRef, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable } from 'rxjs';
import { People, SearchData, SearchType, TableName } from './app-type';
import { IconButton } from './components/icon-button/icon-button';
import { LayerConfig } from "./components/layer-config/layer-config";
import { MapComponent } from './components/map-component/map-component';
import { PeopleListComponent } from './components/people-list/people-list.component';
import { SymbolManager } from './components/symbol-manager/symbol-manager';
import { AppController } from './services/app-controller';
import { AppStore } from './services/app.store';
import { AppEventType, EventBus } from './services/event.bus';
import { LoadingService } from './services/loading.service';
import { Search } from './components/search/search';

@Component({
  selector: 'app-root',
  imports: [MapComponent, IconButton, FormsModule, LayerConfig, MatProgressSpinnerModule, PeopleListComponent, AsyncPipe,Search],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {

  appStore = inject(AppStore)
  private dialog = inject(MatDialog)
  private eventBus: EventBus = inject(EventBus)
  private appController = inject(AppController)
  private loadingService: LoadingService = inject(LoadingService)
  private cdr: ChangeDetectorRef = inject(ChangeDetectorRef)
  protected readonly title = signal('zhian');

  btnWidth = '60px'

  loading$: Observable<boolean>;

  isShowPeople = signal(false)
  private _peoples: People[] = [];
  public get peoples(): People[] {
    return this._peoples;
  }
  public set peoples(value: People[]) {
    this._peoples = value;
    this.isShowPeople.set(this.peoples && this.peoples.length > 0)
    this.cdr.detectChanges()
  }

  constructor() {
    this.loading$ = this.loadingService.loading$;

    effect(() => {
      this.peoples = this.appStore.peoples()
    })

    this.eventBus.on(AppEventType.CLICK_BLANK_MAP, e => {
      this.isShowPeople.set(false)
      this.appStore.infoWindowData.set(null)
    })
  }

  onCreateGeoFeature(e: string) {
    this.eventBus.emit(AppEventType.CREATE_GEO_FEATURE, e as TableName)
  }
  onSymbolManger() {
    this.dialog.open(SymbolManager)
  }
  onChangeLayer() {
    this.eventBus.emit(AppEventType.CHANGE_LAYER)
  }

  onSearch(keyword: SearchData) {
    if (keyword.searchType === SearchType.people) {
      this.eventBus.emit(AppEventType.SEARCH_PEOPLES, keyword)
    } else {
      this.eventBus.emit(AppEventType.SEARCH_POSITIONS, keyword)
    }
  }

}
