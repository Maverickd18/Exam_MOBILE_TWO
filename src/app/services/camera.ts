import { Injectable } from '@angular/core';
import { ActionSheetController, Platform } from '@ionic/angular';

@Injectable({
  providedIn: 'root'
})
export class CameraService {

  constructor(
    private actionSheetCtrl: ActionSheetController,
    private platform: Platform
  ) {}

  /**
   * Muestra un action sheet para elegir entre cámara o galería
   */
  async selectImageSource(): Promise<'camera' | 'gallery' | null> {
    let selectedSource: 'camera' | 'gallery' | null = null;

    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Select Image Source',
      buttons: [
        {
          text: 'Take Photo',
          icon: 'camera',
          handler: () => {
            selectedSource = 'camera';
          }
        },
        {
          text: 'Choose from Gallery',
          icon: 'images',
          handler: () => {
            selectedSource = 'gallery';
          }
        },
        {
          text: 'Cancel',
          icon: 'close',
          role: 'cancel'
        }
      ]
    });

    await actionSheet.present();
    await actionSheet.onDidDismiss();

    return selectedSource;
  }

  /**
   * Abre el selector de archivos con opciones para cámara o galería
   */
  async pickImage(source: 'camera' | 'gallery'): Promise<File | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      
      if (source === 'camera') {
        input.capture = 'environment'; // Intentar usar la cámara trasera
      }
      
      input.onchange = (e: any) => {
        const file = e.target.files[0];
        resolve(file || null);
      };

      input.oncancel = () => {
        resolve(null);
      };

      input.click();
    });
  }

  
  async captureImage(): Promise<File | null> {
    try {
      const isMobile = this.platform.is('mobile') || 
                       this.platform.is('android') || 
                       this.platform.is('ios');

      if (isMobile && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
          });
          stream.getTracks().forEach(track => track.stop());
          return await this.pickImage('camera');
        } catch {
          console.log('Camera permission denied, using gallery instead');
          return await this.pickImage('gallery');
        }
      } else {
        return await this.pickImage('gallery');
      }
    } catch (error) {
      console.error('Error capturing image:', error);
      return null;
    }
  }

  async hasCameraSupport(): Promise<boolean> {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return false;
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.some(device => device.kind === 'videoinput');
    } catch (error) {
      console.error('Error checking camera support:', error);
      return false;
    }
  }

  async requestCameraPermission(): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (error) {
      console.error('Camera permission denied:', error);
      return false;
    }
  }
}
