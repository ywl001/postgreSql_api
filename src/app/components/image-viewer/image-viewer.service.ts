import { Injectable, ApplicationRef, ComponentRef, createComponent, inject, EnvironmentInjector, EventEmitter } from '@angular/core';
import { Subject, Subscription } from 'rxjs'; // 引入 Subscription
import { ImageViewer } from './image-viewer';

@Injectable({ providedIn: 'root' })
export class ImageViewerService {
  private ref: ComponentRef<ImageViewer> | null = null;
  private appRef = inject(ApplicationRef);
  private injector = inject(EnvironmentInjector);
  private closeSubscription: Subscription | null = null; // 用于管理订阅

  onDel!:EventEmitter<any>;
  onClose:EventEmitter<void> = new EventEmitter()

  open(images: any[], imageKey: string, startIndex = 0,isShowDel = false) {
    if (!this.ref) {
      // 创建组件
      this.ref = createComponent(ImageViewer, {
        environmentInjector: this.injector
      });
      this.appRef.attachView(this.ref.hostView);
      document.body.appendChild(this.ref.location.nativeElement);

      this.ref!.instance.images = images;
      this.ref!.instance.imageKey = imageKey;
      this.ref!.instance.imageIndex = startIndex;
      this.ref!.instance.show = true
      this.onDel = this.ref!.instance.del;
      this.ref.instance.isShowDel = isShowDel

      // 调用初始化逻辑（如果需要），但需确保组件此时已初始化

      this.appRef.tick();

      // 订阅组件的 close 事件，以便在组件内部点击关闭时销毁它
      this.closeSubscription = this.ref.instance.close.subscribe(() => {
        this.onClose.emit()
        this.close();
      });

    }
  }

  deleteCurrentImage(){
    this.ref?.instance.deleteCurrentImage()
  }

  close() {
    if (this.ref) {
      // 销毁前先将组件的 show 设为 false，确保视图状态同步
      this.ref.instance.show = false;

      // 取消订阅
      this.closeSubscription?.unsubscribe();
      this.closeSubscription = null;

      // 销毁组件
      this.appRef.detachView(this.ref.hostView);
      this.ref.destroy();
      this.ref = null;
    }
  }
}