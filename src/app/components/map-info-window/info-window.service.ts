import {
    ApplicationRef,
    ComponentRef,
    EmbeddedViewRef,
    EnvironmentInjector,
    Injectable,
    Type,
    createComponent,
    inject
} from '@angular/core';
import Point from '@arcgis/core/geometry/Point';
import MapView from '@arcgis/core/views/MapView';
import { Observable, Subject, Subscription } from 'rxjs';
import { Infowindow } from './info-window';

// --- InfowindowRef 类 (实现软关闭) ---
export class InfowindowRef<T = any, R = any> {
    private readonly _afterClosed = new Subject<R | undefined>();
    afterClosed: Observable<R | undefined> = this._afterClosed.asObservable();

    constructor(
        public componentRef: ComponentRef<T>,
        private infowindowComponentRef: ComponentRef<Infowindow>,
        private closeSubscription: Subscription
    ) { }

    close(result?: R): void {
        // 1. 软关闭：通知 Infowindow 容器隐藏
        this.infowindowComponentRef.instance.hide();

        // 2. 移除动态组件的内容 (释放资源)
        this.infowindowComponentRef.instance.contentContainer.clear();

        // 3. 通知订阅者并完成 Observable
        this._afterClosed.next(result);
        this._afterClosed.complete();

        // 4. 不再销毁或分离，但需要取消当前 Dialog 的订阅
        this.closeSubscription.unsubscribe();
    }
}


// --- InfowindowService 类 ---
@Injectable({
    providedIn: 'root',
})
export class InfowindowService {
    // 单例容器引用
    private infowindowRef: ComponentRef<Infowindow> | null = null;
    // 当前打开的 Dialog 引用
    private currentDialogRef: InfowindowRef<any, any> | null = null;

    constructor(
        private appRef: ApplicationRef,
        private envInjector:EnvironmentInjector
    ) { }

    private createInfowindowComponent(): ComponentRef<Infowindow> {
        const componentRef = createComponent(Infowindow, {
            environmentInjector: this.envInjector
        });

        // 附加到 Angular 视图树
        this.appRef.attachView(componentRef.hostView);

        // 首次强制变更检测以初始化 @ViewChild
        componentRef.changeDetectorRef.detectChanges();

        return componentRef;
    }

    open<T, D = any, R = any>(
        mapView: MapView,
        point: Point,
        component: Type<T>,
        data?: D,
        isShowBtnClose?:boolean
    ): InfowindowRef<T, R> {
        // 1. 软关闭当前打开的 Infowindow
        this.currentDialogRef?.close();

        // 2. 惰性初始化和 DOM 附加
        if (!this.infowindowRef) {
            this.infowindowRef = this.createInfowindowComponent();

            // 首次创建时，将 DOM 元素附加到地图容器
            const domElem = (this.infowindowRef.hostView as EmbeddedViewRef<any>).rootNodes[0] as HTMLElement;

            mapView.container?.appendChild(domElem);
        }

        const infowindowRef = this.infowindowRef;

        // 3. 每次打开都创建新的订阅，并在关闭时取消
        const closeSubscription = infowindowRef.instance.closed.subscribe(() => {
            dialogRef.close();
        });

        // 4. 创建新的 InfowindowRef
        const dialogRef = new InfowindowRef<T, R>(
            {} as ComponentRef<T>,
            infowindowRef,
            closeSubscription // 传递订阅以便在 close 时取消
        );
        this.currentDialogRef = dialogRef as InfowindowRef<any, any>;

        infowindowRef.instance.isShowBtnClose = isShowBtnClose ?? true;
        const contentComponentRef = infowindowRef.instance.show(
            mapView,
            point,
            component
        );

        // 6. 传递数据和变更检测
        (dialogRef as InfowindowRef<T, R>).componentRef = contentComponentRef;
        if (data && contentComponentRef.instance) {
            (contentComponentRef.instance as any).data = data;
        }
        contentComponentRef.changeDetectorRef.detectChanges();

        // 确保在 Infowindow 成功打开后，才添加地图点击监听
        // this.addMapCloseListener(mapView);

        return dialogRef;
    }

    closeAll(): void {
        this.currentDialogRef?.close();
        this.currentDialogRef = null;
    }
}