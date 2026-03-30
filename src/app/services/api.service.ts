import { ConfigService } from './config.service';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import Extent from '@arcgis/core/geometry/Extent';
import { Observable } from 'rxjs';
import { SelectResult, SearchData, InsertResult, UploadResult, DelResult, UpdateResult, TableName, User, AuthData } from '../app-type';
import Point from '@arcgis/core/geometry/Point';

@Injectable({ providedIn: 'root' })
export class ApiService {
  // private base = 'http://localhost:3001/api'
  private base = '/pg_api/api'

  constructor(private http: HttpClient, private configService: ConfigService) { }

  login(user: User) {
    return this.http.post<AuthData>(`${this.base}/login`, user)
  }

  register(user: User) {
    return this.http.post<AuthData>(`${this.base}/register`, user)
  }

  getRelatedImages(tableName: string, id: number) {
    return this.http.get<SelectResult>(`${this.base}/images/${tableName}/${id}`)
  }

  getPeoples(tableName: string, id: number) {
    return this.http.get<SelectResult>(`${this.base}/people/${tableName}/${id}`)
  }

  getFocusPeoples(userId: number) {
    return this.http.get<SelectResult>(`${this.base}/people/focus/all/${userId}`)
  }

  getPeopleFocus(id: number) {
    return this.http.get<SelectResult>(`${this.base}/people/focus/${id}`)
  }

  getPeoplePositions(id: number) {
    return this.http.get<any>(`${this.base}/map/position/people/${id}`)
  }

  getPeopleFamilyData(pid: string) {
    return this.http.get<any>(`${this.base}/people/family/${pid}`)
  }

  getRelatives(id: number) {
    return this.http.get<any>(`${this.base}/people/relative/${id}`)
  }

  searchPeoples(data: SearchData) {
    return this.http.post<SelectResult>(`${this.base}/people/search`, data)
  }

  searchZhianPositions(name: string) {
    return this.http.get<SelectResult>(`${this.base}/map/position_zhian/${name}/`)
  }

  getFeatures(layer: TableName, extent: Extent, extra?: any) {
    const { xmin, ymin, xmax, ymax } = extent;
    let url = `${this.base}/map/${layer}/${xmin}/${ymin}/${xmax}/${ymax}`;

    let params = new HttpParams();

    if (extra) {
      for (const key of Object.keys(extra)) {
        const value = extra[key];
        if (Array.isArray(value)) {
          if (value.length === 0) {
            params.append(key, 'empty') // 处理空数组，避免参数缺失
          } else {
            value.forEach(v => params = params.append(key, v));
          }
        } else {
          params = params.set(key, value);
        }
      }
    }
    // console.log(params)
    return this.http.get<SelectResult>(url, { params });
  }

  getZhianStatus(ids:number[]){
    const url = `${this.base}/map/zhian_inspection`;
    return this.http.post(url,{ids})
  }

  uploadFile(formData: FormData) {
    console.log('uploading file with data:', formData);
    return this.http.post<UploadResult>(`${this.base}/upload`, formData);
    
  }

  create(tableName: string, data: any) {
    return this.http.post<InsertResult>(`${this.base}/${tableName}`, data);
  }

  update(tableName: string, table_id: number, data: any) {
    return this.http.put<UpdateResult>(`${this.base}/${tableName}/${table_id}`, data);
  }

  delete(tableName: string, table_id: number) {
    return this.http.delete<DelResult>(`${this.base}/${tableName}/${table_id}`);
  }

  delete_soft(tableName: string, table_id: number) {
    console.log(tableName, table_id)
    return this.http.put<UpdateResult>(`${this.base}/${tableName}/${table_id}`, { is_delete: true });
  }


  deleteImage(tableName: string, table_id: number) {
    return this.http.delete<DelResult>(`${this.base}/image/${tableName}/${table_id}`);
  }

  importPeoples(payload: any) {
    return this.http.post(`${this.base}/people/add`, payload)
  }

  matchBuilding(buildingNames: string[]) {
    return this.http.post<any[]>(`${this.base}/building/match`, { names: buildingNames })
  }

  matchTown(point: Point) {
    return this.http.get<SelectResult>(`${this.base}/map/town_villages/${point.longitude}/${point.latitude}`)
  }

  getTownByName(name: string) {
    return this.http.get<any>(`${this.base}/map/town/${name}`)
  }

  downloadExtentMap(data: { extent: Extent }): Observable<Blob> {
    // ⚠️ 关键步骤：设置 responseType 为 'blob'
    return this.http.post<Blob>(this.configService.get('imageTileExportUrl'), data, {
      responseType: 'blob' as 'json', // 'blob' 必须被断言为 'json' 以外的类型
      // 这里的 headers 并非必需，但展示了如何设置
      // headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    });
  }
}
