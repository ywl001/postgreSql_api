import { ChangeDetectorRef, Component, EventEmitter, Output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

import moment from 'moment';

import { IconName, InputType, LocalStorageKey, SearchData, SearchType } from '../../app-type';
import { FormUtils } from '../../services/formUtils';
import { LocalStorgeService } from '../../services/local-storge.service';
import { TipsUtils } from '../../services/AlertUtils';

@Component({
  selector: 'app-search',
  imports: [MatFormFieldModule, MatInputModule, MatAutocompleteModule, MatIconModule, ReactiveFormsModule, MatTooltipModule],
  templateUrl: './search.html',
  styleUrl: './search.scss'
})
export class Search {

  keywordControl = new FormControl('')

  iconSearchType = IconName.location;
  iconSearchTip = '搜索人员';

  iconVoice = IconName.voice;
  iconClear = IconName.clear;
  iconClear2 = IconName.clear;

  isHomophone = false;

  /**是否显示清除按钮 */
  isShowBtnClear = false;

  /**是否显示同音搜索按钮 */
  isShowBtnVoice = false;

  historys: string[] = [];

  label: string = '';

  @Output() searchData: EventEmitter<any> = new EventEmitter()

  searchType: SearchType = SearchType.location

  constructor(
    private cdr: ChangeDetectorRef,
    private local: LocalStorgeService,) {

    this.historys = this.local.getObject(LocalStorageKey.SEARCH_HISTORYS) || [];
  }

  ngOnInit() {
    this.keywordControl.valueChanges.subscribe(res => {
      const value = res ?? ''; // null 时用空字符串替代
      this.isShowBtnVoice = value.length > 1 && FormUtils.isChinese(value);
      this.isShowBtnClear = value.length > 0;
    })
  }

  onSumbit() {
    let keyword = this.keywordControl.value?.trim() ?? '';

    if (keyword?.length < 1) {
      TipsUtils.show('请输入至少一个字符的搜索关键词');
      return;
    }

    this.saveSearchKeyword(keyword)

    let data: Partial<SearchData> = {};

    if (keyword.length > 0) {
      if (this.searchType == SearchType.people) {
        if (FormUtils.isChinese(keyword)) {
          if (this.isHomophone) {
            console.log('拼音', keyword)
            data.inputType = InputType.homophone
            keyword = FormUtils.getPinyin(keyword)
          } else {
            console.log('汉字')
            data.inputType = InputType.name
          }
        } else if (FormUtils.isPid(keyword)) {
          console.log('身份证号')
          data.inputType = InputType.pid
        } else if (FormUtils.isPhone(keyword)) {
          console.log('电话号码')
          data.inputType = InputType.phone
        } else if (FormUtils.isDate(keyword)) {
          console.log('日期')
          keyword = moment(keyword).format('YYYY-MM-DD')
          data.inputType = InputType.date
        }
        else if (FormUtils.isDigital(keyword)) {
          console.log('纯数字')
          data.inputType = InputType.digital
        } else if (FormUtils.isEnglish(keyword)) {
          data.inputType = InputType.homophone
          keyword = keyword.toLocaleLowerCase();
        }
        data.input = keyword;
        data.searchType = SearchType.people
        console.log(data)
        this.searchData.emit(data)

      } else if (this.searchType == SearchType.location) {
        const data: SearchData = {
          input: keyword,
          searchType: SearchType.location
        }
        this.searchData.emit(data)
      }
    }
  }

  private saveSearchKeyword(keyword: string) {
    if (this.historys.findIndex(v => v == keyword) == -1) {
      this.historys.push(keyword);
      this.local.setObject(LocalStorageKey.SEARCH_HISTORYS, this.historys)
    }
  }

  onclickBtnSearchType() {
    if (this.searchType == SearchType.people) {
      this.searchType = SearchType.location
      this.iconSearchType = IconName.location
      this.iconSearchTip = '搜索位置'
    } else {
      this.searchType = SearchType.people
      this.iconSearchType = IconName.people
      this.iconSearchTip = '搜索人员'
    }
  }

  onclickIconVoice() {
    this.isHomophone = !this.isHomophone;
    this.iconVoice = this.isHomophone ? IconName.voice_over : IconName.voice;
  }

  onclickBtnClear() {
    this.keywordControl.setValue('')
  }

  onOverBtnClear() {
    this.iconClear = IconName.clear_over
  }

  onOutBtnClear() {
    this.iconClear = IconName.clear
  }

  onClearAllHistory() {
    this.historys = [];
    this.local.remove(LocalStorageKey.SEARCH_HISTORYS); // 如果你用 localStorage 保存
  }

  onRemoveHistoryItme(option: string, event: MouseEvent) {
    event.stopPropagation(); // 阻止点击事件冒泡到 mat-option 导致 input 填入
    const index = this.historys.indexOf(option);
    this.historys.splice(index, 1);
    this.local.setObject(LocalStorageKey.SEARCH_HISTORYS, this.historys);
  }
}
