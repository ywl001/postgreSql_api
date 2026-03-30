import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { switchMap, map } from 'rxjs/operators';
import { AppStore } from './app.store';
import {  Image_Table, TableName, UploadImage, UploadResult } from '../app-type';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class UploadService {

  constructor(private api: ApiService, private appStore: AppStore) {}

  /**
   * 上传文件并保存到数据库
   * @param uploadData 包含上传的文件信息和关联的表名
   */
  uploadAndSave(uploadData: UploadImage): Observable<any[]> {
    const { related_table, related_id, files } = uploadData;

    const uploadedRecords: Image_Table[] = [];

    // 文件上传的 Observable 链
    let uploadObs: Observable<any> = of(null);

    // 循环处理每个文件的上传
    Array.from(files).forEach((file, index) => {
      const fileFormData = new FormData();
      fileFormData.append('folder', related_table+'_image')
      fileFormData.append('file', file);
      // 逐个文件上传，上传后将返回的文件结果保存到数据库
      uploadObs = uploadObs.pipe(
        switchMap(() => this.api.uploadFile(fileFormData)), // 上传文件
        switchMap((uploadRes: UploadResult) => {
          const data = {
            image_url: uploadRes.url,
            thumb_url: uploadRes.thumbUrl,
            create_user: this.appStore.user()?.id,  // 自动获取当前用户
            image_type:uploadRes.image_type,
            related_table,related_id
          };

          // 保存到数据库
          return this.api.create(TableName.image,data).pipe(
            map(res=>{
              uploadedRecords.push({
                ...data,id:res.id,is_delete:false
              })
              return uploadedRecords
            })
          )
        })
      );
    });

    // 监听上传和数据库写入过程，返回最终上传并保存的文件结果
    return uploadObs.pipe(
      map(() => uploadedRecords)  // 如果每个文件都成功处理，可以返回成功状态，或其他自定义数据
    );
  }
}
