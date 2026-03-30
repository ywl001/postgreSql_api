import { Component, computed, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AppStore } from '../../services/app.store';
import { AppEventType, EventBus } from '../../services/event.bus';
import { FormUtils } from '../../services/formUtils';
import { LocalStorgeService } from '../../services/local-storge.service';
import { LocalStorageKey } from '../../app-type';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-layer-config',
  imports: [FormsModule, MatSlideToggleModule],
  template: `
    <div class="flex gap-5">
      @if(categories.length > 0) {
        @for (item of categories; track $index) {
          <mat-slide-toggle [(ngModel)]="item.value" (ngModelChange)="submitForm()">
            {{item.label}}
          </mat-slide-toggle>
        }
    }
    </div>
  `
})
export class LayerConfig {

  categories: any[] = []


  constructor(private appStore: AppStore,
    private configService: ConfigService,
    private eventBus: EventBus,
    private local: LocalStorgeService) {
    const layerConfig = this.local.getObject(LocalStorageKey.LAYER_CONFIG)
    effect(() => {
      const symbolData = this.configService.get('symbolData')()

      const layerConfig = this.local.getObject(LocalStorageKey.LAYER_CONFIG) || []

      const newCategories = symbolData.map(s => {

        const exist = layerConfig.find((c: any) => c.label === s.name)

        return {
          label: s.name,
          value: exist ? exist.value : true
        }

      })

      this.categories = newCategories

      this.local.setObject(LocalStorageKey.LAYER_CONFIG, newCategories)
      this.eventBus.emit(AppEventType.ZHIAN_LAYER_CHANGE,this.categories.map(c => c.value ? c.label : null).filter((c: any) => c))
      console.log('layer config effect', this.categories.map(c => c.value ? c.label : null).filter((c: any) => c))
    })
    // if (layerConfig) {
    //   this.categories = layerConfig
    // } else {
    //   this.local.setObject(LocalStorageKey.LAYER_CONFIG, this.categories)
    // }
  }


  // 提交表单的方法
  submitForm() {
    console.log('提交的数据:', this.categories);
    // 你可以在这里处理提交数据，发送请求等
    this.local.setObject(LocalStorageKey.LAYER_CONFIG, this.categories)
    this.eventBus.emit(AppEventType.ZHIAN_LAYER_CHANGE,this.categories.map(c => c.value ? c.label : null).filter((c: any) => c))
  }
}
