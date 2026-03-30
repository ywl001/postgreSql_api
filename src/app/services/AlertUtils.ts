import Swal from "sweetalert2";
import * as toastr from 'toastr';

export class TipsUtils {
    static async delConfirm(message = '此操作不可恢复！', successText = '已删除！'): Promise<boolean> {
        const result = await Swal.fire({
            title: '确定要删除吗？',
            text: message,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: '确定',
            cancelButtonText: '取消',
        });

        if (result.isConfirmed) {
            await Swal.fire({
                title: successText,
                icon: 'success',
                timer: 1500,
                showConfirmButton: false,
            });
            return true;
        }

        return false;
    }

    static show(message:string){
        toastr.options.timeOut = 2000;
        toastr.info(message);
    }
}