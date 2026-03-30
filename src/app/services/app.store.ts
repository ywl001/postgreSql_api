import { effect, inject, Injectable, signal } from '@angular/core';
import { Building, BuildingPlanData, DialogData, InfowindowData, LayerConfig, LocalStorageKey, People, PositionData, TableName, TreeNode, User } from '../app-type';
import { LocalStorgeService } from './local-storge.service';
import { config } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { ApiService } from './api.service';
import Point from '@arcgis/core/geometry/Point';


@Injectable({ providedIn: 'root' })
export class AppStore {

  private local = inject(LocalStorgeService)

  relatedImages = signal<any[]>([]);

  /**人员列表数据 */
  peoples = signal<People[]>([])

  /**当前人员列表选择的人员 */
  selectedPeople = signal<People | null>(null)

  /**当前设置直系亲戚关系的人员 */
  relativeBasePeople = signal<People | null>(null)

  /**选择人员列表 */
  queryPeoples = signal<People[] | null>(null)

  isLogin = signal(false)

  buildingPlan = signal<BuildingPlanData | null>(null)
  
  /**infowindow 数据 */
  infoWindowData = signal<InfowindowData | null>(null)

  user = signal<User | null>(null)


  selectedBuilding = signal<Building | null>(null)

  hightlightFeature = signal<{ layerName: string, id: number } | null>(null)

  positionData = signal<PositionData[] | null>(null)

  villagesOutline = signal<any | null>(null)

  familyTreeData = signal<TreeNode | null>(null)

  familyTreeStartPeople = signal<People | null>(null)

  startPid = signal<string>('')

  // symbolData = signal<any[]>([])

  /**直系亲属，仅指父母子女 */
  directRelatives = signal<People[] | null>(null)

  layerConfig = signal<LayerConfig[]>([
    { label: '标注层', isShow: true, layerName: TableName.mark,extra:{} },
    { label: '楼栋层', isShow: true, layerName: TableName.building },
    { label: '民房层', isShow: true, layerName: TableName.house },
    { label: '吉利民房', isShow: true, layerName: TableName.jl_house },
    { label: '监控层', isShow: false, layerName: TableName.camera,extra:{} },
    { label: '警务室层', isShow: false, layerName: TableName.police_room },
    { label: '村庄层', isShow: false, layerName: TableName.village },
  ])

  markSymbolFilter = signal<string[]>([])

  // policeRoomPoint = signal<Point|null>(null)
  // villages = signal<any[] | null>(null);
  // currentTown = signal<string | null>(null);

  constructor(private dialog: MatDialog, private api: ApiService) {
    const layerConfig = this.local.getObject(LocalStorageKey.LAYER_CONFIG)
    if (layerConfig) {
      this.layerConfig.set(layerConfig)
    }

    effect(() => {
      const startPeople = this.familyTreeStartPeople()
      if (startPeople) {
        this.api.getPeopleFamilyData(startPeople.pid).subscribe(res => {
          this.familyTreeData.set(res.data)
        })
      }
    })
  }


}
