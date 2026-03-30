import { ChangeDetectorRef, Component, effect, EventEmitter, inject, OnDestroy, Output } from '@angular/core';
import * as toastr from 'toastr';
import { People, SearchData } from '../../app-type';
import { AppStore } from '../../services/app.store';
import { AppEventType, EventBus } from '../../services/event.bus';
import { NewPeopleComponent } from './add-new-people/new-people.component';
import { PeopleItemComponent as PeopleItem } from './people-item/people-item';
import { QueryPeopleComponent } from './queryPeople/queryPeople.component';

enum peopleState {
  query,
  queryComplete,
  addNew
}

@Component({
  selector: 'app-people-select',
  imports: [PeopleItem, NewPeopleComponent, QueryPeopleComponent, PeopleItem],
  templateUrl: './people-select.html',
  styleUrls: ['./people-select.scss']
})
export class PeopleSelect implements OnDestroy {

  @Output()
  selectedPeople: EventEmitter<People> = new EventEmitter();

  //三个ui的显示隐藏
  isShowQuery: boolean = false
  isShowPeoples: boolean = false
  isShowAddPeople: boolean = false;

  //绑定到peopleItem
  queryPeoples: People[] | null = null;

  //绑定到newPeople的input
  newPeople:any;

  message: string = '';

  private eventBus = inject(EventBus)
  private store = inject(AppStore)

  constructor(private cdr: ChangeDetectorRef) {
    effect(() => {
      this.queryPeoples = this.store.queryPeoples()
      if (this.queryPeoples) {
        this.queryPeoples.push(this.newPeople as any)
        this.setState(peopleState.queryComplete)
        this.cdr.detectChanges()
      }
    })
  }

  ngOnInit() {
    console.log('people select init')
    this.setState(peopleState.query);
  }

  ngOnDestroy() {
    console.log('people select destroy')
    this.reset();
  }

  reset() {
    this.setState(peopleState.query);
    //设置queryPeoples为null
    this.store.queryPeoples.set(null)
    this.queryPeoples = null;
  }

  onSearch(data: SearchData) {
    this.eventBus.emit(AppEventType.QUERY_PEOPLES, data)
    this.newPeople = { [data.inputType as string]: data.input }
  }

  onSelectPeople(p: People) {
    console.log('select people', p.name)
    if (p.id && p.id > 0) {
      this.selectedPeople.emit(p);
      this.setState(peopleState.query);
    } else {
      this.setState(peopleState.addNew)
    }
  }

  onCancelAddNew() {
    this.setState(peopleState.queryComplete)
  }

  private setState(state: peopleState) {
    if (state == peopleState.query) {
      this.setUI(true, false, false);
      this.message = '请使用姓名或身份证号查询人员'
    } else if (state == peopleState.queryComplete) {
      this.setUI(true, true, false)
      this.message = '请从列表中选择人员，如果人员不存在，点最后的添加人员';
      toastr.info('请选择人员')
    } else if (state == peopleState.addNew) {
      this.setUI(false, false, true)
      this.message = '添加人员'
    }
  }

  private setUI(isShowQuery: boolean, isShowPeoples: boolean, isShowAddPeople: boolean) {
    this.isShowQuery = isShowQuery;
    this.isShowPeoples = isShowPeoples;
    this.isShowAddPeople = isShowAddPeople;
  }

}
