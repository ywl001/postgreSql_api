import { ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, NgZone, Output, Renderer2, ViewChild } from '@angular/core';

declare var pannellum: any;
@Component({
  selector: 'app-image-viewer',
  imports: [],
  templateUrl: './image-viewer.html',
  styleUrl: './image-viewer.scss',
})
export class ImageViewer {
  @Input() images: any[] = [];
  @Input() imageKey: string = '';
  @Input() imageIndex = 0;

  @Input() show = false;

  @Output() close = new EventEmitter<void>();
  @Output() del = new EventEmitter<any>();

  isShowDel: boolean = false;

  isShowLeft = true;
  isShowRight = true;

  slideDirection: 'left' | 'right' | null = null;

  @ViewChild('image', { static: false })
  imageElement!: ElementRef;

  @ViewChild('container', { static: false })
  panoContainer!: ElementRef<HTMLDivElement>;

  constructor(private cdr: ChangeDetectorRef, private zone: NgZone, private renderer: Renderer2) { }

  private panoViewer: any;

  get isPano(): boolean {
    const img = this.images[this.imageIndex];
    return img?.image_type === 'pano';
  }

  ngOnInit() {
    this.setArrow()
  }


  ngAfterViewInit(): void {
    if (this.panoContainer) {
      this.initPano()
    }
  }

  ngOnDestroy(): void {
    if (this.panoViewer?.destroy) {
      this.panoViewer.destroy();
    }
  }

  private panoInited = false;

  ngAfterViewChecked() {
    console.log('check', this.isPano)
    console.log(this.panoContainer)
    if (this.isPano && this.panoContainer && !this.panoInited) {
      this.initPano();
      this.panoInited = true;
    }

    if (!this.isPano) {
      this.panoInited = false;
    }
  }

  next() {
    if (this.imageIndex < this.images.length - 1) {
      this.imageIndex++;
      this.resetTransform();

      this.slideDirection = 'left';
      setTimeout(() => (this.slideDirection = null), 300);
    }
  }

  prev() {
    if (this.imageIndex > 0) {
      this.imageIndex--;
      this.resetTransform();

      this.slideDirection = 'right';
      setTimeout(() => (this.slideDirection = null), 300);
    }
  }

  onClose() {
    this.close.emit();
  }

  onDel() {
    console.log('del')
    this.del.emit(this.images[this.imageIndex]);
  }

  deleteCurrentImage() {
    this.images = this.images.filter((img, index) => index != this.imageIndex)
    if (this.imageIndex >= this.images.length) {
      this.imageIndex = this.images.length - 1
    }
    if (this.images.length === 0) {
      this.onClose()
    }
    this.cdr.detectChanges()
  }

  private initPano() {
    if (this.panoViewer) {
      this.destroyPano()
    }

    const img = this.images[this.imageIndex]['image_url'];
    if (!img) return;

    console.log(
      'pano size',
      this.panoContainer?.nativeElement.clientWidth,
      this.panoContainer?.nativeElement.clientHeight
    );

    this.panoViewer = pannellum.viewer(this.panoContainer?.nativeElement, {
      type: 'equirectangular',
      panorama: img,
      autoLoad: true,
      showZoomCtrl: true,
      showFullscreenCtrl: true,
      mouseZoom: true,
      autoRotate: -10,
      yaw: 120,     // 初始偏向右前方
      pitch: -20,     // 上下角度 0
      hfov: 100     // 人眼常规视野
    });

  }


  private destroyPano() {
    if (this.panoViewer) {
      this.panoViewer.destroy();
      this.panoViewer = null;
    }
  }


  scale = 1;
  translateX = 0;
  translateY = 0;

  /** 鼠标拖拽移动 **/
  isDragging = false;
  startX = 0;
  startY = 0;

  private unsubscribeMouseMove: (() => void) | null = null;
  private unsubscribeMouseUp: (() => void) | null = null;

  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    // 仅在图片缩放 (scale > 1) 且在图片容器上点击时才开始拖拽
    if (this.scale <= 1 || this.isPano) return;

    this.isDragging = true;
    this.startX = event.clientX - this.translateX;
    this.startY = event.clientY - this.translateY;
    event.preventDefault();

    // 关键步骤：在 Zone 外部监听 mousemove 和 mouseup
    // 避免频繁触发 Angular 变化检测
    this.zone.runOutsideAngular(() => {
      // 使用 Renderer2 监听全局 mousemove 和 mouseup
      // 解绑函数用于在拖拽结束时移除监听器
      this.unsubscribeMouseMove = this.renderer.listen('document', 'mousemove', this.onMouseMoveOutside.bind(this));
      this.unsubscribeMouseUp = this.renderer.listen('document', 'mouseup', this.onMouseUpOutside.bind(this));
    });
  }

  // 拖拽逻辑：在 NgZone 外部执行
  private onMouseMoveOutside(event: MouseEvent) {
    if (!this.isDragging) return;

    // 1. 计算新的位置
    const newTranslateX = event.clientX - this.startX;
    const newTranslateY = event.clientY - this.startY;

    // 2. 直接更新组件状态 (同步更新，但 Angular 此时不会检测)
    this.translateX = newTranslateX;
    this.translateY = newTranslateY;

    // 3. 关键：使用 Renderer2 直接应用 style 到 DOM 元素
    // 避免 Angular 变化检测，实现流畅拖动
    if (this.imageElement) {
      const transformValue = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
      this.renderer.setStyle(this.imageElement.nativeElement, 'transform', transformValue);
    }
  }

  // 拖拽结束逻辑：在 NgZone 外部执行 (由 Renderer2 监听)
  private onMouseUpOutside() {
    if (!this.isDragging) return;

    this.isDragging = false;

    // 解除事件监听
    if (this.unsubscribeMouseMove) this.unsubscribeMouseMove();
    if (this.unsubscribeMouseUp) this.unsubscribeMouseUp();
    this.unsubscribeMouseMove = null;
    this.unsubscribeMouseUp = null;

    // 关键：拖拽结束后，回到 Angular Zone，手动触发一次变化检测
    // 以确保 Angular 状态 (this.translateX, this.translateY) 与 DOM 状态同步
    // 特别是如果有其他组件依赖这些属性时
    this.zone.run(() => {
      // 由于我们已经在 onMouseMoveOutside 中更新了状态，
      // 这一步只是通知 Angular 状态已改变，可以进行下一次检测。
      // 对于这个组件，可能不需要额外操作，但为了健壮性，使用 this.zone.run() 即可。
    });
  }

  /** 鼠标滚轮缩放 **/
  @HostListener('wheel', ['$event'])
  onWheel(event: WheelEvent) {
    if (this.isPano) return;
    event.preventDefault();
    const delta = event.deltaY > 0 ? -0.1 : 0.1;
    const newScale = Math.min(Math.max(0.2, this.scale + delta), 3);

    // 只有在 scale 真正改变时才更新
    if (newScale !== this.scale) {
      this.scale = newScale;

      // 关键：直接在 DOM 上应用新的缩放值，避免在其他逻辑中出现跳动
      if (this.imageElement) {
        const transformValue = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
        this.renderer.setStyle(this.imageElement.nativeElement, 'transform', transformValue);
      }
    }
  }

  @HostListener('mouseup')
  onMouseUp() {
    this.isDragging = false;
  }

  @HostListener('mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    if (!this.isDragging) return;
    this.translateX = event.clientX - this.startX;
    this.translateY = event.clientY - this.startY;
  }

  resetTransform() {
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
    this.setArrow()

    // 关键：重置时也应用 transform
    this.applyTransform();
  }

  private applyTransform() {
    if (this.imageElement) {
      const transformValue = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
      this.renderer.setStyle(this.imageElement.nativeElement, 'transform', transformValue);
    }
  }

  private setArrow() {
    this.isShowRight = this.imageIndex < this.images.length - 1
    this.isShowLeft = this.imageIndex != 0
  }


}
