import { Type, Component } from '@angular/core';
import Graphic from '@arcgis/core/Graphic';
import Extent from '@arcgis/core/geometry/Extent';
import Point from '@arcgis/core/geometry/Point';
import MapView from '@arcgis/core/views/MapView';


export interface SelectResult {
  success: boolean,
  message: string,
  data: any[],
}

export interface InsertResult {
  message: string;
  id: number
}

export interface UploadResult {
  filename: string;
  url: string;
  thumbUrl?: string;
  image_type?: string;
}

export interface DelResult {
  message: string
  rowCount: number
}

export interface UpdateResult {
  message: string
  rowCount: number
}

export interface User {
  id?: number,
  username?: string,
  password?: string,
  realName?: string,
  unit?: string
}

export interface AuthData {
  message: string,
  user?: User
}

export enum TableName {
  mark = 'mark',
  house = 'house',
  building = 'building',
  jl_house = 'jl_house',
  image = 'image',
  people_mark = 'people_mark',
  people_building = 'people_building',
  people_house = 'people_house',
  people_jl = 'people_jl',
  people = 'people',
  camera = 'camera',
  people_home = 'home',
  police_room = 'police_room',
  village = 'village',
  symbol = 'symbol',
  people_focus = 'people_focus',
  zhian = 'zhian'
}

export enum GeoType {
  point = 'ST_Point',
  polygon = 'ST_Polygon'
}

export interface PositionData {
  id: number
  name: string
  geom_type: GeoType
  shape: any
  table_name: string
  room_number?: string
  department?: string
  title?: string
}

export interface DelData {
  tableName: string;
  id: number
  related_table?: string
}

export interface UpdateData {
  tableName: string;
  id: number
  updateData: any;
}

export interface UploadImage {
  related_id: number
  related_table: string
  files: FileList
}

export interface InsertData {
  tableName: string
  tableData: any
}

export interface RequestFeatureData {
  tableName: TableName,
  extent: Extent,
  scale?: number
}

export enum TipsContent {
  relationError = '人员之间相差不到15岁，应该不是父子关系',
  confirmRelation = '确定要添加这个直系亲属吗?',
  ok = '确定',
  cancel = '取消',
  success = '设置成功',
  faile = '设置失败',
  title1 = '设置基准人员',
  title2 = '设置直系亲属，仅指父母子女',
  delRelation = '确定要删除这个直系亲属吗?'
}

export type BuildingPlanData = {
  building: Building,
  peoples: People[]
}

export interface People {
  id: number;
  pid: string;
  name?: string;
  name_pinyin?: string;
  sex?: string;
  birthday?: string;
  nation?: string;
  is_dead?: number;
  father_id?: string;
  mother_id?: string;
  station?: string;
  work_place?: string;
  address?: string;

  tel?: string[]


  room_number?: string

  is_manager?: boolean
  department?: string

  relation?: string //户关系

  title?: string //职务

  //关联的id例如people_mark的id
  relation_id?: number
  relation_table?: string

  photos?: any[]

  selected?: boolean
}


export const enum InputType {
  date = 'birthday',
  phone = 'tel',
  pid = 'pid',
  homophone = 'name_pinyin',
  name = 'name',
  digital = 'digital',
  // other = 10
}

export const enum SearchType {
  people, location
}

export const enum IconName {
  people = 'people',
  location = 'location',
  clear = 'clear',
  clear_over = 'clear_over',
  voice = 'voice',
  voice_over = 'voice_over',
  random = 'random',
}



export interface SearchData {
  inputType?: InputType,
  input?: string
  searchType?: SearchType
}

export interface InfowindowData {
  point: Point
  component: Type<any>
  data: any
  isShowBtnClose?: boolean
}

export interface DialogData {
  component: Type<any>
  data: any
  width?: string
  height?: string
}


export enum SortType {
  lianxu = 1,
  danyuan = 2
}

export interface TreeNode {
  name: string;
  pid: string;
  sex: '男' | '女';
  birthday: string | null;
  id: number;
  isStart?: boolean;
  children?: TreeNode[];
  spouse?: TreeNode[];
  width?: number;
  height?: number;
  mother_id: string;
  father_id: string;
}

export enum RelativeFlag {
  base = '本人',
  father = '父亲',
  mother = '母亲',
  son = '儿子',
  daughter = '女儿',
  unKnow = '未知'
}

export interface importPeopleData {
  target_table?: string;
  target_id?: number;
  name?: string,
}

export const enum LocalStorageKey {
  SEARCH_HISTORYS = 'searchStorage',
  MAP_EXTENT = 'mapExtent',
  LAYER_CONFIG = 'layerConfig',
  USER = 'user'
}

export interface SymbolItem {
  id: number; // 前端唯一 id（如果后端存在则以后替换）
  name: string;
  url?: string; // 缩略图或 svg 的 data-url
  createdAt?: string; // ISO string
}


export interface LayerConfig {
  label: string
  isShow: boolean
  layerName: TableName
  extra?: any
};

export interface IInteractiveLayer {
  /** 优先级，越大越优先响应 */
  priority: number;

  layerName: string;

  /** 单击 */
  onClick?(graphic: Graphic, event: __esri.ViewClickEvent): void;

  /** 右击 */
  onRightClick?(graphic: Graphic, event: __esri.ViewClickEvent): void;

  /** 双击 */
  onDoubleClick?(graphic: Graphic, event: __esri.ViewDoubleClickEvent): void;

  /** 长按 */
  onLongPress?(graphic: Graphic, event: __esri.ViewHoldEvent): void;

  /** 鼠标移入 */
  onMouseOver?(graphic: Graphic, event: __esri.ViewPointerMoveEvent): void;

  /** 鼠标移出 */
  onMouseOut?(graphic: Graphic, event: __esri.ViewPointerMoveEvent): void;
}


export function isInteractiveLayer(obj: any): obj is IInteractiveLayer {
  return (
    obj &&
    typeof obj === "object" &&
    "priority" in obj &&
    (
      "onClick" in obj ||
      "onRightClick" in obj ||
      "onDoubleClick" in obj ||
      "onLongPress" in obj ||
      "onMouseOver" in obj ||
      "onMouseOut" in obj
    )
  );
}


export interface Camera {
  id: number;
  angle?: number;
  camera_type?: string;
  create_time?: string;
  create_user?: string;
  image_url?: string;
  display_scale?: number;
  name?: string;
  owner?: string;
  geom?: any;
  is_delete: boolean;
}

export interface House {
  id: number;
  zjddm?: string;
  x?: number;
  y?: number;
  name?: string;
  house_number?: string;
  town?: string;
  community?: string;
  layer_name?: string;
  angle?: number;
  resident_count?: number;
  display_scale: number;
  geom?: any;
  is_delete?: boolean;
  create_user?: number;
  summary?: string
}

export interface Building {
  id: number;
  x?: number;
  y?: number;
  name?: string;
  community?: string;
  display_name?: string;
  sort_type?: number;
  town?: string;
  xiaoqu?: string;
  angle?: number;
  display_scale: number;
  geom?: any;
  units?: any;
  is_delete: boolean;
  count_floor?: number;
  update_time?: string;
  create_user?: number;
}

export interface PeopleHome {
  id: number;
  people_id?: number;
  pid?: string;
  home_number: string;
  relation?: string;
  is_delete: boolean;
  create_user?: number;
}

export interface PoliceRoom {
  id: number;
  geom: any;
  name: string;
  summary?: string;
  town: string;
  include_villages?: string;
  villages_outline?: any;
  is_delete: boolean;
  create_user?: number;
}

export interface Image_Table {
  id: number;
  related_table: string;
  related_id: number;
  image_url: string;
  thumb_url?: string;
  is_delete: boolean;
  create_user?: number;
  update_time?: string
}

export interface PeoplePoliceRoom {
  id: number;
  people_id: number;
  police_room_id: number;
  title?: string;
  is_delete: boolean;
  create_user?: number;
}

export interface PeopleHouse {
  id: number;
  people_id?: number;
  pid?: string;
  house_id?: number;
  is_delete: boolean;
  create_user?: number;
}

export interface JlHouse {
  id: number;
  name?: string;
  room_number?: string;
  community?: string;
  is_delete: boolean;
  update_time?: string;
  display_scale: number;
  town?: string;
  angle?: number;
  layer_name?: string;
  geom?: any;
  resident_count?: number;
  create_user?: number;
}

export interface PeopleBuilding {
  id: number;
  people_id: number;
  building_id: number;
  room_number?: string;
  is_delete: boolean;
  update_time: string;
  create_user?: number;
}

export interface Mark {
  id: number;
  geom?: any;
  name?: string;
  tel?: string;
  symbol?: string;
  display_scale?: number;
  summary?: string;
  is_delete?: boolean;
  x?: number;
  y?: number;
  update_time?: string;
  create_user?: number;
}

export interface PeopleJlHouse {
  id: number;
  people_id?: number;
  jl_house_id?: number;
  is_delete: boolean;
  update_time?: string;
  create_user?: number;
}

export interface PeopleMark {
  id: number;
  people_id: number;
  mark_id: number;
  department?: string;
  title?: string;
  is_delete: boolean;
  update_time: string;
  is_manager?: boolean;
  is_renter?: boolean;
  create_user?: number;
}


