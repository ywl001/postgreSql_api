import { AppStore } from './app.store';
import { inject, Injectable } from "@angular/core";
import { AppEventType, EventBus } from "./event.bus";
import { ApiService } from "./api.service";
import { SelectResult, SearchData, UploadImage, DelData, TableName, UpdateData, Building, RequestFeatureData, InsertData, TipsContent, People, PositionData, User, LocalStorageKey } from '../app-type';
import { filter, map } from 'rxjs';
import { ConfigService } from './config.service';
import { UploadService } from './upload.service';
import { TipsUtils } from './AlertUtils';
import *  as toastr from 'toastr'
import { GeomUtils } from './GeomUtils';
import { ImageViewerService } from '../components/image-viewer/image-viewer.service';
import { LocalStorgeService } from './local-storge.service';

@Injectable({ providedIn: 'root' })
export class AppController {
    private eventBus: EventBus = inject(EventBus)
    private api: ApiService = inject(ApiService)
    private store: AppStore = inject(AppStore)
    private config: ConfigService = inject(ConfigService)
    private uploadService: UploadService = inject(UploadService)
    private imageViewer: ImageViewerService = inject(ImageViewerService)
    private localStorage: LocalStorgeService = inject(LocalStorgeService)
    constructor() {
        this.eventBus.on(AppEventType.GET_RELATED_IMAGES, e => this.getRelatedImages(e))
        this.eventBus.on(AppEventType.GET_PEOPLES, e => this.getPeoples(e))
        this.eventBus.on(AppEventType.GET_FOCUS_PEOPLES, e => this.getFocusPeoples(e))
        this.eventBus.on(AppEventType.SEARCH_PEOPLES, e => this.searchPeoples(e))
        this.eventBus.on(AppEventType.SEARCH_POSITIONS, e => this.searchPositions(e))
        this.eventBus.on(AppEventType.QUERY_PEOPLES, e => this.queryPeoples(e))
        this.eventBus.on(AppEventType.UPLOAD_IMAGES, e => this.uploadImages(e))
        // this.eventBus.on(AppEventType.DELETE_IMAGE, e => this.deleteImage(e))
        this.eventBus.on(AppEventType.UPDATE, e => this.update(e))
        this.eventBus.on(AppEventType.GET_FEATURE_DATA, e => this.getFeatureData(e))
        this.eventBus.on(AppEventType.INSERT, e => this.insertRecord(e))
        this.eventBus.on(AppEventType.DELETE, e => this.deleteRecord(e))
        this.eventBus.on(AppEventType.GET_PEOPLE_POSITION, e => this.getPeoplePositon(e))
        // this.eventBus.on(AppEventType.SELECT_GRAPHIC, e => this.getPeoplePositon(e))
        // this.eventBus.on(AppEventType.GET_PEOPLE_FAMILY_DATA, e => this.getPeopleFamilyData(e))

        //获取人员直系亲属，显示到设置直系亲属的列表里面
        // this.eventBus.on(AppEventType.GET_PEOPLE_DIRECT_RELATIVES, e => this.getDirectRelatives(e))
        //获取同户成员
        // this.eventBus.on(AppEventType.GET_HOME_PEOPLES, e => this.getHomePeoples(e))
        this.eventBus.on(AppEventType.IMPORT_PEOPLES, e => this.importPeoples(e))
        this.eventBus.on(AppEventType.LOGIN, e => this.login(e))
        this.eventBus.on(AppEventType.REGISTER, e => this.register(e))
        this.eventBus.on(AppEventType.REFRESH_PEOPLES, e => this.refreshPeoples())
    }
    // getHomePeoples(e: number): void {
    //     this.api.getHomePeoples(e).subscribe(res=>{
    //         console.log(res)
    //         this.store.peoples.set(res.data as People[])
    //     })
    // }
    getRelatedImages(e: any) {
        this.api.getRelatedImages(e.tableName, e.id)
            .pipe(
                map(res => res.data),
                filter(data => !!data),
                map(data => {
                    const imageDir = this.config.get('imageDir');
                    return data.map(item => ({
                        ...item,
                        image_url: `${imageDir}${item.image_url}`,
                        thumb_url: `${imageDir}${item.thumb_url}`
                    }));
                })
            )
            .subscribe(data => {
                this.store.relatedImages.set(data)
            })
    }

    getPeoples(e: any) {
        const { tableName, id } = e
        this.api.getPeoples(tableName, id)
            .pipe(
                map(res => res.data),
                filter(data => !!data),
            )
            .subscribe(data => {
                console.log(data)
                this.store.peoples.set(data)
                this.store.selectedPeople.set(null)
                console.log('get new peoples')
                if (tableName === TableName.building) {
                    console.log(data.length)
                    this.store.buildingPlan.set({
                        building: this.store.selectedBuilding() as Building,
                        peoples: data
                    })
                } else {
                    this.store.buildingPlan.set(null)
                }
            })
    }

    getFocusPeoples(userId: number) {
        this.api.getFocusPeoples(userId)
            .pipe(
                map(res => res.data),
                filter(data => !!data),
            )
            .subscribe(data => {
                console.log('focus people', data)
                this.store.peoples.set(data)
                this.store.selectedPeople.set(null)
            })
    }

    searchPeoples(data: SearchData) {
        console.log('bbbbbb')
        this.api.searchPeoples(data)
            .pipe(
                map(res => res.data),
                filter(data => !!data),
            )
            .subscribe(data => {
                console.log(data)
                this.store.peoples.set(data)
            })
    }

    queryPeoples(data: SearchData) {
        this.api.searchPeoples(data)
            .pipe(
                map(res => res.data),
                filter(data => !!data),
            )
            .subscribe(data => {
                console.log(data)
                this.store.queryPeoples.set(data)
            })
    }


    uploadImages(e: UploadImage) {
        console.log('upload')
        this.uploadService.uploadAndSave(e).subscribe(res => {
            console.log(res)
            if (e.related_table === TableName.people) {
                console.log('refresh people')
                this.refreshPeoples()
            }
            TipsUtils.show('上传成功')
        })
    }

    update(data: UpdateData) {
        this.api.update(data.tableName, data.id, data.updateData).subscribe(res => {
            if (res.rowCount > 0) {
                console.log('update success')
                //更新视图
                if (data.tableName.includes('people')) {
                    this.store.peoples.update(state => state.map(p => {
                        return (p.id === data.id || p.relation_id === data.id) ? { ...p, ...data.updateData } : p
                    }));
                    if (data.updateData.hasOwnProperty('father_id') || data.updateData.hasOwnProperty('mother_id')) {
                        // this.eventBus.emit(AppEventType.GET_PEOPLE_DIRECT_RELATIVES, this.store.relativeBasePeople()?.id)
                        this.store.relativeBasePeople.update(people => ({ ...people, ...data.updateData }))
                    }
                }
                // else if(data.tableName === TableName.police_room){
                //     if(data.updateData.hasOwnProperty('villages_outline')){
                //         console.log(data.updateData['villages_outline'])
                //         const outline = GeomUtils.wktToArcgisRings(data.updateData['villages_outline'])
                //         console.log(outline)
                //         this.store.villagesOutline.set(outline)

                //     }
                // }
                else {
                    this.eventBus.emit(AppEventType.REFRESH_LAYER, data.tableName)
                }
            }
        })
    }

    deleteRecord(data: DelData) {
        this.api.delete_soft(data.tableName, data.id).subscribe(res => {
            console.log(data.tableName, res.rowCount)
            if (res.rowCount > 0) {
                if (data.tableName.includes('people')) {
                    this.store.peoples.update(peoples => peoples.filter(p => p.relation_id !== data.id))
                } else if (data.tableName === TableName.image) {
                    this.imageViewer.deleteCurrentImage()
                    if (data.related_table == TableName.mark) {
                        this.store.relatedImages.update(images => images.filter(img => img.id !== data.id))
                    } else if (data.related_table == TableName.people) {
                        //当图片浏览器关闭后，才刷新人员列表
                        this.imageViewer.onClose.subscribe(() => {
                            this.refreshPeoples()
                        })
                    }
                }
            }
        })
    }

    insertRecord(data: InsertData) {
        const tableData = { ...data.tableData, create_user: this.store.user()?.id }
        this.api.create(data.tableName, tableData).subscribe(res => {
            if (res.id > 0) {
                console.log('insert success')
                TipsUtils.show('添加成功')
                //更新视图
                // this.eventBus.emit(AppEventType.REFRESH_LAYER, data.tableName)
                if (data.tableName === TableName.people_focus) {

                    this.refreshPeoples()
                    this.eventBus.emit(AppEventType.REFRESH_LAYER, TableName.house)
                }
            }
        })
    }

    getFeatureData(e: RequestFeatureData) {
        this.api.getFeatures(e.tableName, e.extent, e.scale).subscribe(res => {

        })
    }

    getPeoplePositon(id: number) {
        this.api.getPeoplePositions(id).subscribe(res => {
            const all = Object.values(res.data).flat();
            this.store.positionData.set(all as PositionData[]);
            console.log(all)
        })
    }

    searchPositions(e: SearchData) {
        this.api.searchZhianPositions(e.input as string).subscribe(res => {
            console.log(res)
            const all = Object.values(res.data as object).flat();
            this.store.positionData.set(all);
            console.log(all)
        })
    }

    getPeopleFamilyData(pid: string) {
        console.log('get family data')
        this.api.getPeopleFamilyData(pid).subscribe(res => {
            console.log(res.data)
            // this.store.startPid.set(pid)
            this.store.familyTreeData.set(res.data)
        })
    }

    getDirectRelatives(id: number) {
        this.api.getRelatives(id).subscribe(res => {
            console.log(res)
            const all = Object.values(res.data).flat();
            this.store.directRelatives.set(all as People[])
        })
    }

    importPeoples(payload: any) {
        this.api.importPeoples(payload).subscribe(res => {
            console.log(res)
        })
    }

    login(payload: User) {
        this.api.login(payload).subscribe(res => {
            if (res.user) {
                this.store.user.set(res.user)
                console.log(res.user)
                this.localStorage.setObject(LocalStorageKey.USER, res.user)
                this.store.isLogin.set(true)
            } else {
                this.store.user.set(null)
                this.store.isLogin.set(false)
            }
            console.log(this.store.isLogin())
            toastr.info(res.message)
        })
    }

    register(payload: User) {
        this.api.register(payload).subscribe(res => {
            console.log(res)
            this.eventBus.emit(AppEventType.REGISTER_RESULT, res)
            // { message: '注册成功' }
            // { message: '用户名已存在' }
            // { message: '注册失败' }
        })
    }

    refreshPeoples() {
        console.log('刷新人员')
        this.store.peoples.update(peoples => peoples.map((v, i) => (i === 0) ? { ...v } : { ...v }))
    }

}