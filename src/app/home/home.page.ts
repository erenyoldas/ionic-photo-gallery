import { HttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { Camera, CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Platform, LoadingController } from '@ionic/angular';
import { finalize } from 'rxjs';

//yorum satırları kendime açıklama yapmak için dikkate almasanız da olur hocam.

const IMAGE_DIR = 'stored-images';

interface LocalFile {
  name: string;
  path: string;
  data: string;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {

  images: LocalFile[] = [];


  constructor(private platform: Platform, private loadingController: LoadingController, private httpClient: HttpClient) {
    this.loadFiles();
  }

  async loadFiles() {
    this.images = [];

    const loading = await this.loadingController.create({
      message: 'YÜKLENİYOR !!! '
    });
    await loading.present();

    Filesystem.readdir({
      directory: Directory.Data,
      path: IMAGE_DIR
    }).then(result => {
      this.loadFileData(result.files.map(file => file.name));
      //result yerine farklı bir ibare kullansaydım onu loadfiledata parantezinde de kullanacaktım.


    }, async err => {
      await Filesystem.mkdir({
        directory: Directory.Data,
        path: IMAGE_DIR
      });
    }).then(() => {
      loading.dismiss();
    })
    //burası yukarıdakı "yükleniyor" kısmını yok etmek (?) içinmiş bunu anlamadım araştır
  }


  async loadFileData(fileNames: string[]) {
    for (let f of fileNames) {
      const filePath = `${IMAGE_DIR}/${f}`;

      const readFile = await Filesystem.readFile({
        directory: Directory.Data,
        path: filePath
      });

      this.images.push({
        name: f,
        path: filePath,
        data: `data:image/jpeg;base64, ${readFile.data}`


      });

    }
  }
  //dosyayı diziye atmak için 
  async selectImage() {
    const image = await Camera.getPhoto({
      quality: 90,
      allowEditing: false,
      resultType: CameraResultType.Uri,
      source: CameraSource.Photos
    });
    console.log(image);

    if (image) {
      this.saveImage(image);
    }
  }

  async saveImage(photo: Photo) {
    const base64Data = await this.readBase64(photo);
    console.log(base64Data);

    const fileName = new Date().getTime() + '.jpeg';
    const saveFile = await Filesystem.writeFile({
      directory: Directory.Data,
      path: `${IMAGE_DIR}/${fileName}`,
      data: base64Data
    });

    this.loadFiles();

  }

  async readBase64(photo: Photo) {
    if (this.platform.is('hybrid')) {
      const file = await Filesystem.readFile({
        path: photo.path!
      });
      return file.data;
    }
    else {
      const response = await fetch(photo.webPath!);
      const blob = await response.blob();
      return await this.convertBlobtoBase64(blob) as string;
    }
  }

  // bu da webde kullanmak içinmiş
  convertBlobtoBase64 = (blob: Blob) => new Promise((resolve, reject) => {
    const reader = new FileReader;
    reader.onerror = reject;
    reader.onload = () => {
      resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  })

  async deleteImage(file: LocalFile) {

    await Filesystem.deleteFile({
      directory: Directory.Data,
      path: file.path
    });
    this.loadFiles();
  }

  async startUpload(file: LocalFile) {
    const response = await fetch(file.data);
    const blob = await response.blob();
    const formData = new FormData();
    formData.append('file', blob, file.name);
    this.uploadData(formData);
  }

  async uploadData(formData: FormData) {
    const loading = await this.loadingController.create({
      message: 'Resim Yükleniyor...',
    });
    await loading.present();

    //127.0.0.1 yapılacak unutma !!!!

    const url = "http://127.0.0.1/imageupload/upload.php";

    this.httpClient.post(url, formData).pipe(
      finalize(() => {
        loading.dismiss();
      })
    ).subscribe(res => {
      console.log(res);
    })
  }
}