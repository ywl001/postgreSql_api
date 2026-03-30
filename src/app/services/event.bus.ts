import { User } from './../app-type';
import { Injectable } from '@angular/core';
import Extent from '@arcgis/core/geometry/Extent';
import Graphic from '@arcgis/core/Graphic';
import { filter, map, Subject, Subscription } from 'rxjs';
import { DelData, InsertData, RequestFeatureData, SearchData, TableName, UpdateData, UploadImage } from '../app-type';

export enum AppEventType {
  CreateGeoComplete = 'createGeoComplete',
  UpdateGeoComplete = 'updateGeoComplete',
  EditAttributes = 'editAttributes',
  DeleteFeature = 'deleteFeature',

  REFRESH_LAYER = 'refreshLayer',
  GET_RELATED_IMAGES = 'getMarkImages',
  GET_PEOPLES = 'getPeoples',
  GET_FOCUS_PEOPLES = 'getFocusPeoples',
  SEARCH_PEOPLES = 'searchPeoples',
  SEARCH_POSITIONS = 'searchPositions',
  QUERY_PEOPLES = 'selectedPeoples',
  CLICK_BLANK_MAP = 'clickBlankMap',
  UPLOAD_IMAGES = 'uploadImages',
  // DELETE_IMAGE = 'deleteImages',
  UPDATE = 'updateAttributes',
  GET_FEATURE_DATA = 'getFeatureData',
  MAP_EXTENT_CHANGE = 'mapExtentChange',
  SELECT_GRAPHIC = 'selectGraphic',
  INSERT = 'insert',
  DELETE = 'deleteRecord',
  GET_PEOPLE_POSITION = 'getPeoplePositon',
  // GET_PEOPLE_FAMILY_DATA = 'getPeopleFamilyData',
  // GET_PEOPLE_DIRECT_RELATIVES = 'getPeopleDirectRelatives',
  // GET_HOME_PEOPLES = 'getHomePeoples',
  IMPORT_PEOPLES = 'importPeoples',
  CREATE_BUILDING = 'createBuilding',
  // CREATE_MARK = 'createMark',
  CREATE_GEO_FEATURE = 'createGeofeature',
  CHANGE_LAYER = 'changeLayer',
  SELECT_TO_DOWNLOAD = 'selectToDownload',
  LOGIN = 'login',
  REGISTER = 'register',
  REGISTER_RESULT = 'register_result',
  REFRESH_PEOPLES = 'refreshPeoples',
  SHOW_TIP_LABLE = 'showTipLabel',
  ZHIAN_LAYER_CHANGE = 'zhianLayerChange',
  EDIT_GEO_FEATURE = "EDIT_GEO_FEATURE"
}

export interface EventPayloads {
  [AppEventType.CreateGeoComplete]: Graphic;
  [AppEventType.UpdateGeoComplete]: Graphic;
  [AppEventType.EditAttributes]: Graphic;
  [AppEventType.DeleteFeature]: Graphic;

  [AppEventType.REFRESH_LAYER]: string;
  [AppEventType.GET_RELATED_IMAGES]: any;
  [AppEventType.GET_PEOPLES]: { tableName: TableName, id: number };
  [AppEventType.GET_FOCUS_PEOPLES]: number;
  [AppEventType.CLICK_BLANK_MAP]: void;
  [AppEventType.SEARCH_PEOPLES]: SearchData;
  [AppEventType.SEARCH_POSITIONS]: SearchData;
  [AppEventType.QUERY_PEOPLES]: SearchData;
  [AppEventType.UPLOAD_IMAGES]: UploadImage;
  // [AppEventType.DELETE_IMAGE]: DelData;
  [AppEventType.UPDATE]: UpdateData;
  [AppEventType.GET_FEATURE_DATA]: RequestFeatureData;
  [AppEventType.MAP_EXTENT_CHANGE]: Extent;
  [AppEventType.SELECT_GRAPHIC]: Graphic;
  [AppEventType.INSERT]: InsertData;
  [AppEventType.DELETE]: DelData;
  [AppEventType.GET_PEOPLE_POSITION]: number;
  // [AppEventType.GET_PEOPLE_FAMILY_DATA]: string;
  // [AppEventType.GET_PEOPLE_DIRECT_RELATIVES]: number;
  // [AppEventType.GET_HOME_PEOPLES]: number;
  [AppEventType.IMPORT_PEOPLES]: any;
  [AppEventType.CREATE_BUILDING]: void;
  [AppEventType.CHANGE_LAYER]: void;
  // [AppEventType.CREATE_MARK]: void;
  [AppEventType.CREATE_GEO_FEATURE]: TableName;
  [AppEventType.EDIT_GEO_FEATURE]: Graphic;
  [AppEventType.SELECT_TO_DOWNLOAD]: void;
  [AppEventType.LOGIN]: User;
  [AppEventType.REGISTER]: User;
  [AppEventType.REGISTER_RESULT]: any;
  [AppEventType.REFRESH_PEOPLES]: void;
  [AppEventType.SHOW_TIP_LABLE]: string | null;
  [AppEventType.ZHIAN_LAYER_CHANGE]: string[] | null;
}

export interface AppEvent<K extends AppEventType = AppEventType> {
  type: K;
  payload: EventPayloads[K];
}

@Injectable({ providedIn: 'root' })
export class EventBus {
  private event$ = new Subject<AppEvent>();
  private scopedSubscriptions = new Map<string, Subscription[]>();
  private DEFAULT_SCOPE = 'default';

  emit<K extends AppEventType>(type: K, payload?: EventPayloads[K]) {
    this.event$.next({ type, payload: payload as EventPayloads[K] });
  }

  on<K extends AppEventType>(
    type: K,
    handler: (payload: EventPayloads[K]) => void,
    scope: string = this.DEFAULT_SCOPE // 默认 scope
  ) {
    const sub = this.event$
      .pipe(
        filter((e): e is AppEvent<K> => e.type === type),
        map(e => e.payload)
      )
      .subscribe(handler);

    const arr = this.scopedSubscriptions.get(scope) || [];
    arr.push(sub);
    this.scopedSubscriptions.set(scope, arr);
  }

  /** 清理指定 scope 的订阅 */
  clearScope(scope: string = this.DEFAULT_SCOPE) {
    const subs = this.scopedSubscriptions.get(scope);
    if (subs) {
      subs.forEach(s => s.unsubscribe());
      this.scopedSubscriptions.delete(scope);
    }
  }

  /** 清理所有订阅 */
  clearAll() {
    this.scopedSubscriptions.forEach(subs => subs.forEach(s => s.unsubscribe()));
    this.scopedSubscriptions.clear();
  }
}
