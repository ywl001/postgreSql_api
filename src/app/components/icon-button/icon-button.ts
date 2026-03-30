import { Component, EventEmitter, Input, Output, SimpleChanges } from '@angular/core';

@Component({
  selector: 'app-icon-button',
  imports: [],
  templateUrl: './icon-button.html',
  styleUrl: './icon-button.scss',
})
export class IconButton {

  path = '/assets/img'

  @Input() src!: string;
  @Input() hoverSrc?: string;
  @Input() width: string = '30px';
  @Input() height: string = '30px';

  @Output() click = new EventEmitter<MouseEvent>();

  isHover = false;

  /** 处理后的真实路径 */
  normalUrl!: string;
  hoverUrl?: string;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['src']) {
      this.normalUrl = this.resolvePath(this.src);
    }
    console.log(this.normalUrl)

    if (changes['hoverSrc']) {
      this.hoverUrl = this.hoverSrc
        ? this.resolvePath(this.hoverSrc)
        : undefined;
    }
  }

  private resolvePath(value: string): string {
    // 已经是完整路径 / url 的，直接返回
    if (
      value.startsWith('http') ||
      value.startsWith('/') ||
      value.startsWith('assets/')
    ) {
      return `url(${value})`;
    }

    // 否则拼接 assets/img
    return `url(${this.path}/${value})`;
  }

  get backgroundImage(): string {
    if (this.isHover && this.hoverUrl) {
      return this.hoverUrl;
    }
    return this.normalUrl;
  }

  onClick(event: MouseEvent) {
    event.stopPropagation();
    this.click.emit(event);
  }
}
