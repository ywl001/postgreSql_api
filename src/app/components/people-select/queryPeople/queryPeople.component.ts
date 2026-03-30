import { Component, EventEmitter, Output } from '@angular/core';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

import * as toastr from 'toastr';

import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { pinyin } from 'pinyin';
import { IconName, InputType, SearchData, SearchType } from '../../../app-type';
import { FormUtils } from '../../../services/formUtils';
import { MatInputModule } from '@angular/material/input';


@Component({
  selector: 'app-query-people',
  templateUrl: './queryPeople.component.html',
  styleUrls: ['./queryPeople.component.css'],
  imports: [MatFormFieldModule, FormsModule, MatIconModule,MatInputModule]
})
export class QueryPeopleComponent {

  private _keyword: string = '';
  public get keyword(): string {
    return this._keyword;
  }
  public set keyword(value: string) {
    this._keyword = value;
    this.isShowBtnClear = value.length > 2;

    this.isShowBtnVoice = value.length > 1 && FormUtils.isChinese(value)
  }

  iconClear = IconName.clear;
  iconClear2 = IconName.clear;
  iconVoice = IconName.voice

  isHomophone = false;

  /**是否显示清除按钮 */
  isShowBtnClear = false;

  isShowBtnVoice = false;

  label: string = '';

  @Output() searchData: EventEmitter<SearchData> = new EventEmitter();


  ngOnInit() {
    toastr.options.positionClass = 'toast-bottom-center';
  }

  onSumbit() {
    let keyword = this.keyword?.trim();

    if (keyword.length < 2) {
      toastr.info('至少输入两个以上字符');
      return;
    }
    this.searchData.emit(this.getQueryData(keyword))
  }

  private getQueryData(keyword: string) {
    let data: SearchData = { searchType: SearchType.people };
    if (keyword.length < 2) {
      toastr.info('请输入两个以上字符查询');
      return;
    }
    if (FormUtils.isChinese(keyword)) {
      if (this.isHomophone) {
        data.inputType = InputType.homophone;
        data.input = pinyin(keyword, { style: pinyin.STYLE_NORMAL }).join('');
      } else {
        data.inputType = InputType.name;
        data.input = keyword;
      }
    } else if (FormUtils.isPid(keyword)) {
      data.inputType = InputType.pid
      data.input = keyword;
    }
    return data
  }

  onclickBtnClear() {
    this.keyword = '';
  }

  onclickIconVoice() {
    this.isHomophone = !this.isHomophone;
    this.iconVoice = this.isHomophone ? IconName.voice_over : IconName.voice;
  }
  

}
