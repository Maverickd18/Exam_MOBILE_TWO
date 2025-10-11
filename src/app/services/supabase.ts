import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  supabase: SupabaseClient;
  private readonly BUCKET_NAME = 'TINDERM'; // Nombre del bucket en Supabase

  constructor() {
    this.supabase = createClient(
      'https://puiytgotqomqvoiwizms.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1aXl0Z290cW9tcXZvaXdpem1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk5NzcyNzAsImV4cCI6MjA3NTU1MzI3MH0.k3M7lP6GSOIdP802y0cildSSL5GFPrFlSpjkmvS5aUk'
    );
  }

  getClient(): SupabaseClient {
    return this.supabase;
  }

  /**
   * Sube una imagen desde base64 a Supabase Storage
   * @param base64Image - Imagen en formato base64
   * @param userId - ID del usuario
   * @param index - Índice de la foto (para múltiples fotos)
   * @returns URL pública de la imagen
   */
  async uploadImageFromBase64(base64Image: string, userId: string, index: number = 0): Promise<string> {
    try {
      // Convertir base64 a blob
      const blob = this.dataURLtoBlob(base64Image);
      
      // Generar nombre único para la imagen
      const filename = `${userId}_${Date.now()}_${index}.jpg`;
      const filepath = `profiles/${filename}`;

      // Subir imagen a Supabase Storage
      const { data, error } = await this.supabase.storage
        .from(this.BUCKET_NAME)
        .upload(filepath, blob, {
          contentType: 'image/jpeg',
          upsert: true
        });

      if (error) {
        console.error('Error uploading to Supabase:', error);
        throw error;
      }

      // Obtener URL pública
      const { data: publicData } = this.supabase.storage
        .from(this.BUCKET_NAME)
        .getPublicUrl(filepath);

      return publicData.publicUrl;
    } catch (error) {
      console.error('Error in uploadImageFromBase64:', error);
      throw error;
    }
  }

  /**
   * Sube una imagen desde un archivo File
   * @param file - Archivo de imagen
   * @param userId - ID del usuario
   * @param index - Índice de la foto
   * @returns URL pública de la imagen
   */
  async uploadImageFromFile(file: File, userId: string, index: number = 0): Promise<string> {
    try {
      const filename = `${userId}_${Date.now()}_${index}.jpg`;
      const filepath = `profiles/${filename}`;

      const { data, error } = await this.supabase.storage
        .from(this.BUCKET_NAME)
        .upload(filepath, file, {
          contentType: file.type,
          upsert: true
        });

      if (error) {
        console.error('Error uploading file to Supabase:', error);
        throw error;
      }

      const { data: publicData } = this.supabase.storage
        .from(this.BUCKET_NAME)
        .getPublicUrl(filepath);

      return publicData.publicUrl;
    } catch (error) {
      console.error('Error in uploadImageFromFile:', error);
      throw error;
    }
  }

  /**
   * Elimina una imagen del storage
   * @param photoUrl - URL de la foto a eliminar
   */
  async deleteImage(photoUrl: string): Promise<void> {
    try {
      // Extraer el filepath de la URL
      const url = new URL(photoUrl);
      const filepath = url.pathname.split('/').slice(-2).join('/');

      const { error } = await this.supabase.storage
        .from(this.BUCKET_NAME)
        .remove([filepath]);

      if (error) {
        console.error('Error deleting image:', error);
        throw error;
      }
    } catch (error) {
      console.error('Error in deleteImage:', error);
    }
  }

  /**
   * Convierte base64 a Blob
   */
  private dataURLtoBlob(dataURL: string): Blob {
    const arr = dataURL.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new Blob([u8arr], { type: mime });
  }
}