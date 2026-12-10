export type UploadedMessagingAttachment = {
  key: string;
  mime: string;
  url: string;
  kind?: "image" | "video" | "file";
  name?: string;
  size?: number;
  width?: number;
  height?: number;
};

const MAX_DIMENSION = 1600;

async function decodeAndResizeImage(
  file: File,
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const srcW = bitmap.width || 800;
  const srcH = bitmap.height || 600;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Impossible de préparer l'image.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === "image/webp") {
          resolve(webpBlob);
          return;
        }
        canvas.toBlob(
          (jpgBlob) => {
            if (jpgBlob) resolve(jpgBlob);
            else reject(new Error("Compression de l'image impossible."));
          },
          "image/jpeg",
          0.86,
        );
      },
      "image/webp",
      0.84,
    );
  });

  return { blob, width, height };
}

export async function uploadMessagingPhoto(
  channelId: string,
  file: File,
): Promise<UploadedMessagingAttachment> {
  const { blob, width, height } = await decodeAndResizeImage(file);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const cleanedFile = new File([blob], `photo.${ext}`, { type: blob.type });

  const formData = new FormData();
  formData.set("channelId", channelId);
  formData.set("file", cleanedFile);

  const res = await fetch("/api/messaging/media", {
    method: "POST",
    body: formData,
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    key?: string;
    mime?: string;
    url?: string;
  };

  if (!res.ok || !data.key || !data.url) {
    throw new Error(data.error || "Échec de l'envoi de la photo.");
  }

  return {
    key: data.key,
    mime: data.mime || blob.type,
    url: data.url,
    width,
    height,
  };
}

// Vidéo ou document : URL signée puis envoi direct du navigateur vers R2 (super admin).
export async function uploadMessagingFile(
  channelId: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<UploadedMessagingAttachment> {
  const res = await fetch("/api/messaging/media/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channelId, mime: file.type, size: file.size }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    key?: string;
    kind?: "video" | "file";
    uploadUrl?: string;
    url?: string;
  };
  if (!res.ok || !data.key || !data.uploadUrl || !data.url) {
    throw new Error(data.error || "Échec de l'envoi du fichier.");
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", data.uploadUrl as string);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error("Le serveur de fichiers a refusé l'envoi."));
    xhr.onerror = () => reject(new Error("Connexion interrompue pendant l'envoi."));
    xhr.send(file);
  });

  return {
    key: data.key,
    mime: file.type,
    url: data.url,
    kind: data.kind,
    name: file.name,
    size: file.size,
  };
}
