import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ComponentRef, ElementRef, EventEmitter, Input, NgZone, Output, Type, ViewChild, ViewContainerRef } from '@angular/core';
import Point from '@arcgis/core/geometry/Point';
import MapView from '@arcgis/core/views/MapView';

import * as reactiveUtils from '@arcgis/core/core/reactiveUtils';
import { fromEventPattern, debounceTime } from 'rxjs';
import { CommonModule } from '@angular/common';

enum Arrow {
  left = 'left',
  top = 'top',
  right = 'right',
  bottom = 'bottom'
}

@Component({
  selector: 'app-infowindow',
  templateUrl: './info-window.html',
  imports: [CommonModule],
  styleUrls: ['./info-window.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush // 使用 OnPush 策略优化性能
})
export class Infowindow {
  // 模板引用，用于访问 DOM 元素
  @ViewChild('root', { static: true }) rootDiv!: ElementRef<HTMLDivElement>;
  @ViewChild('bgCanvas', { static: true }) bgCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('mainContainer', { static: true }) mainContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('contentContainer', { read: ViewContainerRef, static: true }) contentContainer!: ViewContainerRef;

  // 输入属性，允许外部控制标题和标题显示
  // @Input() title: string = '';
  // @Input() isShowTitle: boolean = true;
  // 输出事件，通知外部关闭事件
  @Output() closed = new EventEmitter<void>();

  // 箭头方向，带 getter 和 setter
  private _direction: Arrow = Arrow.left;
  get direction(): Arrow { return this._direction; }
  set direction(value: Arrow) {
    if (this._direction !== value) {
      this._direction = value;
      // console.log('Direction changed to:', this._direction); // 调试日志
      this.updateMargins(); // 更新边距
      this.updateDimensions(); // 更新尺寸
      this.drawBorder(); // 重绘边框
      this.cdr.markForCheck(); // 标记需要检查
    }
  }

  // 样式参数，控制边框和箭头
  lineWidth = 2;
  @Input() arrowHeight: number = 10; // 允许外部控制箭头高度
  @Input() arrowWidth: number = 10; // 允许外部控制箭头宽度
  @Input() isShowBtnClose: boolean = true; // 允许外部控制箭头宽度

  // 尺寸和位置
  private width = 0;
  private height = 0;
  private xPos = 0;
  private yPos = 0;
  visible = false;

  // 地图相关
  private acchorPoint: Point | null = null;
  private mapView: MapView | null = null;
  private watchHandle: __esri.Handle | null = null;

  // 用于手动监听内容容器尺寸变化
  private resizeObserver: ResizeObserver | null = null;

  // 缓存绘制状态，优化性能
  private lastDrawnState: { width: number; height: number; direction: Arrow } | null = null;

  constructor(
    private cdr: ChangeDetectorRef,
    private host: ElementRef,
    private ngZone: NgZone
  ) { }

  ngAfterViewInit() {
    // 【关键修复】使用 ResizeObserver 替换 element-resize-detector
    // ResizeObserver 是现代浏览器内置的 API，更高效，不会陷入循环。
    this.ngZone.runOutsideAngular(() => {
      this.resizeObserver = new ResizeObserver(() => {
        // 在 Angular Zone 外部进行操作，然后手动调用 markForCheck
        this.ngZone.run(() => {
          this.updateDimensions();
          this.setPosition(); // 尺寸变了，必须重新定位
        });
      });

      // 仅监听 mainContainer 的尺寸变化
      if (this.mainContainer) {
        this.resizeObserver.observe(this.mainContainer.nativeElement);
      }
    });

    this.hide(); // 初始化时隐藏
  }


  ngOnDestroy() {
    this.watchHandle?.remove();
    this.contentContainer?.clear();
    this.resizeObserver?.disconnect(); // 断开监听器
  }

  // 【关键修复】修复定位逻辑：确保使用地图容器的相对坐标
  show<T>(mapView: MapView, point: Point, component: Type<T>): ComponentRef<T> {
    // this.isShowTitle = showTitle
    this.acchorPoint = point;
    this.mapView = mapView;

    // 清理旧的地图监听
    this.watchHandle?.remove();
    this.watchHandle = this.watchExtent(mapView, () => this.setPosition());

    this.contentContainer.clear();
    const ref = this.contentContainer.createComponent(component);
    this.rootDiv.nativeElement.classList.add('visible');

    // 【关键修复】使用两次定位/重绘来确保尺寸稳定
    setTimeout(() => {
      this.setPosition(); // 第一次定位：基于初始尺寸

      // 再次延迟，确保内容组件渲染完成，容器尺寸稳定后，进行最终定位
      requestAnimationFrame(() => {
        this.setPosition(); // 第二次定位：基于内容填充后的最终尺寸
        this.cdr.markForCheck();
      });
    }, 0);

    return ref;
  }

  // 隐藏信息窗口
  hide() {
    this.rootDiv?.nativeElement.classList.remove('visible');
    this.visible = false;
  }

  // 关闭按钮点击事件
  onClose() {
    this.closed.emit();
    this.hide();
  }

  // 动态调整箭头大小
  private updateArrowSize() {
    const el = this.mainContainer.nativeElement;
    const contentWidth = el.clientWidth;
    const contentHeight = el.clientHeight;

    // 箭头宽度最大不超过内容宽度的 1/3
    this.arrowWidth = Math.min(this.arrowWidth, contentWidth / 2);
    // 箭头高度最大不超过内容高度的 1/4
    this.arrowHeight = Math.min(this.arrowHeight, contentHeight / 2);

    // const arrowW = Math.max(10, Math.min(this.arrowWidth, contentWidth / 2));
    // const arrowH = Math.max(10, Math.min(this.arrowHeight, contentHeight / 2));
  }

  // 更新信息窗口的宽高
  private updateDimensions() {
    // 确保 this.mainContainer 已定义
    if (!this.mainContainer) {
      console.error('mainContainer is undefined!');
      return;
    }
    // this.updateArrowSize(); // 动态调整箭头大小
    const el = this.mainContainer.nativeElement;
    const arrowOffset = this.arrowHeight + this.lineWidth;
    const defaultOffset = this.lineWidth;

    this.width = el.clientWidth + defaultOffset * 2;
    this.height = el.clientHeight + defaultOffset * 2;

    if (this.direction === Arrow.left || this.direction === Arrow.right) {
      this.width += arrowOffset;
    }
    if (this.direction === Arrow.top || this.direction === Arrow.bottom) {
      this.height += arrowOffset;
    }
    // console.log('Dimensions updated:', { width: this.width, height: this.height });
  }

  // 更新 CSS 变量，控制内容区域的边距
  private updateMargins() {
    const arrowOffset = this.arrowHeight + this.lineWidth;
    const defaultOffset = this.lineWidth;
    this.host.nativeElement.style.setProperty('--margin-left', this.direction === Arrow.left ? `${arrowOffset}px` : `${defaultOffset}px`);
    this.host.nativeElement.style.setProperty('--margin-right', this.direction === Arrow.right ? `${arrowOffset}px` : `${defaultOffset}px`);
    this.host.nativeElement.style.setProperty('--margin-top', this.direction === Arrow.top ? `${arrowOffset}px` : `${defaultOffset}px`);
    this.host.nativeElement.style.setProperty('--margin-bottom', this.direction === Arrow.bottom ? `${arrowOffset}px` : `${defaultOffset}px`);
  }

  private lastDirection: Arrow = this.direction;


  // 更新信息窗口的位置
  private setPosition() {
    if (!this.acchorPoint || !this.mapView) return;

    // this.updateArrowSize();
    this.updateDimensions(); // 确保每次位置更新时重新计算宽高
    // const sp = this.mapService.toScreenPoint(this.mapView, this.acchorPoint);
    const sp = this.mapView.toScreen(this.acchorPoint) as Point;

    // 获取地图容器在整个窗口的偏移
    const mapRect = this.mapView.container!.getBoundingClientRect();
    // 把坐标转换成相对于整个窗口的坐标
    const globalX = sp.x + mapRect.left;
    const globalY = sp.y + mapRect.top;

    this.setDirection({ x: globalX, y: globalY } as __esri.ScreenPoint);

    this.xPos = this.calcX(globalX);
    this.yPos = this.calcY(globalY);

    // 跳动效果
    // this.yPos = this.calcY(sp.y)+10;
    // setTimeout(() => {
    //   this.yPos -= 10;
    //   this.cdr.markForCheck();
    // }, 0);

    requestAnimationFrame(() => {
      this.visible = true;
      this.cdr.markForCheck();
    });

    this.drawBorder();
  }

  // 计算 X 坐标
  private calcX(value: number): number {
    switch (this.direction) {
      case Arrow.left:
        return value;
      case Arrow.right:
        return value - this.width - this.lineWidth;
      case Arrow.top:
      case Arrow.bottom:
        return value - this.width / 2;
      default:
        return value - this.width / 2;
    }
  }

  // 计算 Y 坐标
  private calcY(value: number): number {
    switch (this.direction) {
      case Arrow.top:
        return value;
      case Arrow.bottom:
        return value - this.height - this.lineWidth;
      case Arrow.left:
      case Arrow.right:
        return value - this.height / 2;
      default:
        return value - this.height / 2;
    }
  }

  // 根据屏幕坐标计算箭头方向
  private setDirection(p: __esri.ScreenPoint) {
    if (!this.mapView) return;
    if(this.mapView.container){
      const rect = this.mapView.container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
  
      const localX = p.x - rect.left;
      const localY = p.y - rect.top;
  
      const distances = [
        { label: Arrow.left, value: localX },
        { label: Arrow.right, value: w - localX },
        { label: Arrow.top, value: localY },
        { label: Arrow.bottom, value: h - localY }
      ];
  
      const newDirection = distances.reduce((min, curr) => curr.value < min.value ? curr : min).label;
      // console.log('Calculated new direction:', newDirection, 'based on distances:', distances);
      this.direction = newDirection;
    }
  }

  // 绘制边框和箭头，使用缓存优化性能
  private drawBorder() {
    const canvas = this.bgCanvas.nativeElement;
    const currentState = { width: this.width, height: this.height, direction: this.direction };

    // 如果状态未变，跳过重绘
    if (
      this.lastDrawnState &&
      this.lastDrawnState.width === currentState.width &&
      this.lastDrawnState.height === currentState.height &&
      this.lastDrawnState.direction === currentState.direction
    ) {
      return;
    }

    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.drawInfowindowBorder(ctx, this.width, this.height, this.direction, {
      lineWidth: this.lineWidth,
      arrowWidth: this.arrowWidth,
      arrowHeight: this.arrowHeight
    });

    this.lastDrawnState = currentState; // 更新缓存状态
    // console.log('Drawing border with direction:', this.direction);
  }

  get x(): number { return this.xPos; }
  get y(): number { return this.yPos; }



  // watchExtent(view: MapView, callback: () => void): __esri.Handle {
  //   const handler = reactiveUtils.watch(
  //     () => view.extent,
  //     () => callback()
  //   );

  //   // 使用 RxJS 防抖，减少频繁触发
  //   const subscription = fromEventPattern(
  //     (handler) => handler(),
  //     () => handler.remove()
  //   )
  //     .pipe(debounceTime(100)) // 100ms 防抖
  //     .subscribe(() => callback());

  //   return {
  //     remove: () => {
  //       handler.remove();
  //       subscription.unsubscribe();
  //     }
  //   };
  // }

  // 【关键修复】watchExtent: 确保在 Angular Zone 外部监听，并在 Zone 内部触发 setPosition
  watchExtent(view: MapView, callback: () => void): __esri.Handle {
    // 确保 Arcgis API 的监听在 Angular Zone 外部运行，避免频繁变更检测
    return this.ngZone.runOutsideAngular(() => {
      const handler = reactiveUtils.watch(
        () => view.extent,
        () => this.ngZone.run(() => callback()) // 在 Zone 内部触发回调
      );

      const subscription = fromEventPattern(
        (handler) => handler(),
        () => handler.remove()
      )
        .pipe(debounceTime(100))
        .subscribe(() => this.ngZone.run(() => callback())); // 在 Zone 内部触发回调

      return {
        remove: () => {
          handler.remove();
          subscription.unsubscribe();
        }
      };
    });
  }


  private drawInfowindowBorder(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    direction: Arrow,
    options: { lineWidth: number; arrowWidth: number; arrowHeight: number; radius?: number }
  ) {
    const { lineWidth, arrowWidth, arrowHeight, radius = 8 } = options;

    const minArrowSize = 10;
    const safeArrowWidth = Math.max(options.arrowWidth, minArrowSize);
    const safeArrowHeight = Math.max(options.arrowHeight, minArrowSize);

    const halfLineWidth = lineWidth / 2;

    const xmin = halfLineWidth;
    const xmax = width - halfLineWidth;
    const ymin = halfLineWidth;
    const ymax = height - halfLineWidth;

    const xHalf = width / 2;
    const xLessHalf = xHalf - arrowWidth / 2;
    const xMoreHalf = xHalf + arrowWidth / 2;

    const yHalf = height / 2;
    const yLessHalf = yHalf - arrowWidth / 2;
    const yMoreHalf = yHalf + arrowWidth / 2;

    // console.log(arrowWidth, arrowHeight, xLessHalf, xMoreHalf)

    ctx.beginPath();
    ctx.strokeStyle = 'black';
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    switch (direction) {
      case Arrow.top:
        ctx.moveTo(xmin + radius, arrowHeight);
        ctx.lineTo(xLessHalf, arrowHeight);
        ctx.lineTo(xHalf, ymin);
        ctx.lineTo(xMoreHalf, arrowHeight);
        ctx.lineTo(xmax - radius, arrowHeight);
        ctx.arcTo(xmax, arrowHeight, xmax, arrowHeight + radius, radius);
        ctx.lineTo(xmax, ymax - radius);
        ctx.arcTo(xmax, ymax, xmax - radius, ymax, radius);
        ctx.lineTo(xmin + radius, ymax);
        ctx.arcTo(xmin, ymax, xmin, ymax - radius, radius);
        ctx.lineTo(xmin, arrowHeight + radius);
        ctx.arcTo(xmin, arrowHeight, xmin + radius, arrowHeight, radius);
        break;

      case Arrow.right:
        ctx.moveTo(xmin + radius, ymin);
        ctx.lineTo(xmax - arrowHeight - radius, ymin);
        ctx.arcTo(xmax - arrowHeight, ymin, xmax - arrowHeight, ymin + radius, radius);
        ctx.lineTo(xmax - arrowHeight, yLessHalf);
        ctx.lineTo(xmax, yHalf);
        ctx.lineTo(xmax - arrowHeight, yMoreHalf);
        ctx.lineTo(xmax - arrowHeight, ymax - radius);
        ctx.arcTo(xmax - arrowHeight, ymax, xmax - arrowHeight - radius, ymax, radius);
        ctx.lineTo(xmin + radius, ymax);
        ctx.arcTo(xmin, ymax, xmin, ymax - radius, radius);
        ctx.lineTo(xmin, ymin + radius);
        ctx.arcTo(xmin, ymin, xmin + radius, ymin, radius);
        break;

      case Arrow.bottom:
        ctx.moveTo(xmin + radius, ymin);
        ctx.lineTo(xmax - radius, ymin);
        ctx.arcTo(xmax, ymin, xmax, ymin + radius, radius);
        ctx.lineTo(xmax, ymax - arrowHeight - radius);
        ctx.arcTo(xmax, ymax - arrowHeight, xMoreHalf, ymax - arrowHeight, radius);
        ctx.lineTo(xMoreHalf, ymax - arrowHeight);
        ctx.lineTo(xHalf, ymax);
        ctx.lineTo(xLessHalf, ymax - arrowHeight);
        ctx.lineTo(xmin + radius, ymax - arrowHeight);
        ctx.arcTo(xmin, ymax - arrowHeight, xmin, ymax - arrowHeight - radius, radius);
        ctx.lineTo(xmin, ymin + radius);
        ctx.arcTo(xmin, ymin, xmin + radius, ymin, radius);
        break;

      case Arrow.left:
        ctx.moveTo(xmin + arrowHeight, yLessHalf);
        ctx.lineTo(xmin, yHalf);
        ctx.lineTo(xmin + arrowHeight, yMoreHalf);
        ctx.lineTo(xmin + arrowHeight, ymax - radius);
        ctx.arcTo(xmin + arrowHeight, ymax, xmin + arrowHeight + radius, ymax, radius);
        ctx.lineTo(xmax - radius, ymax);
        ctx.arcTo(xmax, ymax, xmax, ymax - radius, radius);
        ctx.lineTo(xmax, ymin + radius);
        ctx.arcTo(xmax, ymin, xmax - radius, ymin, radius);
        ctx.lineTo(xmin + arrowHeight + radius, ymin);
        ctx.arcTo(xmin + arrowHeight, ymin, xmin + arrowHeight, ymin + radius, radius);
        break;
    }

    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

}