import { Component, Input } from '@angular/core';
import { TipsUtils } from '../../../../services/AlertUtils';
import { ApiService } from '../../../../services/api.service';
import { TableName } from '../../../../app-type';
import { AppEventType, EventBus } from '../../../../services/event.bus';
import {MatTooltipModule} from '@angular/material/tooltip';

@Component({
  selector: 'app-focus-icon',
  templateUrl: './focus-icon.component.html',
  styleUrls: ['./focus-icon.component.scss'],
  imports:[MatTooltipModule]
})
export class FocusIconComponent {
onMouseLeave(item: any) {
  this.eventbus.emit(AppEventType.SHOW_TIP_LABLE,null)
}
onMouseEnter(item: any) {
  this.eventbus.emit(AppEventType.SHOW_TIP_LABLE,item.remark as string)
}

  constructor(private apiServices:ApiService,private eventbus:EventBus) { }

  @Input() focusInfos: any[] = []
  private clickTimerMap = new Map<any, any>();

  getIcon(type: string) {
    return `assets/img/` + type.substring(0, 2) + '.svg'
  }

  handleClick(item: any) {
    this.handleClickOrDblClick(
      item,
      this.onClick.bind(this),
      this.onDblClick.bind(this)
    );
  }

  onClick(item:any) {
    // this.helper.alert(item.type, item.remark)
    console.log(item.remark)
  }

  async onDblClick(item:any) {
    console.log('双击');
    const isDel = await TipsUtils.delConfirm()
    if(isDel){
      this.apiServices.delete(TableName.people_focus,item.id).subscribe(res=>{
        console.log(res)
        this.eventbus.emit(AppEventType.REFRESH_PEOPLES)
        this.eventbus.emit(AppEventType.REFRESH_LAYER,TableName.house)
      })
    }
  }

  ngOnDestroy() {
    this.clickTimerMap.forEach(timer => clearTimeout(timer));
    this.clickTimerMap.clear();
  }

  /**
   * 点击/双击判断逻辑
   * @param key 唯一标识（一般是 item）
   * @param onClick 单击处理
   * @param onDblClick 双击处理
   * @param delay 判断延迟（默认 250ms）
   */
  handleClickOrDblClick(
    key: any,
    onClick: (item: any) => void,
    onDblClick: (item: any) => void,
    delay: number = 300
  ) {
    if (this.clickTimerMap.has(key)) {
      clearTimeout(this.clickTimerMap.get(key));
      this.clickTimerMap.delete(key);
      onDblClick(key);
    } else {
      const timer = setTimeout(() => {
        this.clickTimerMap.delete(key);
        onClick(key);
      }, delay);
      this.clickTimerMap.set(key, timer);
    }
  }
}
