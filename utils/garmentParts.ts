/** 추론 서버가 반환하는 ATR 부위 번호와 겹쳐 입은 옷의 확장 번호입니다. */
const labels: Record<number, string> = {
  4: '상의', 5: '하의', 7: '원피스', 9: '신발', 16: '가방', 18: '겉옷', 19: '이너',
};

export interface GarmentPart {
  id: number;
  name: string;
  image: Blob;
  webImage: Blob;
  catalogImage?: Blob;
  thumb: string;
  detail: string;
  mask: string;
  frame: { left: string; top: string; width: string; height: string };
}

/** 원본 사진, 초점 테두리, 실제 검색 JPEG에 동일한 마스크 좌표를 사용합니다. */
export async function splitGarments(source: Blob, map: Blob): Promise<GarmentPart[]> {
  const mask = await createImageBitmap(map);
  const canvas = document.createElement('canvas');
  canvas.width = mask.width;
  canvas.height = mask.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(mask, 0, 0);
  mask.close();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const counts = new Map<number, number>();
  for (let i = 0; i < pixels.data.length; i += 4) {
    const id = pixels.data[i];
    if (labels[id]) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const photo = await createImageBitmap(source);
  const output = document.createElement('canvas');
  const ctx = output.getContext('2d')!;
  const parts: GarmentPart[] = [];
  try {
    for (const [id] of [...counts].sort((a, b) => b[1] - a[1])) {
      let x = canvas.width, y = canvas.height, right = 0, bottom = 0;
      for (let i = 0; i < pixels.data.length; i += 4) {
        const on = pixels.data[i] === id;
        pixels.data[i + 3] = on ? 255 : 0;
        if (!on) continue;
        const col = (i / 4) % canvas.width, row = Math.floor(i / 4 / canvas.width);
        x = Math.min(x, col);
        y = Math.min(y, row);
        right = Math.max(right, col + 1);
        bottom = Math.max(bottom, row + 1);
      }
      context.putImageData(pixels, 0, 0);
      const width = right - x, height = bottom - y;
      const sx = photo.width / canvas.width, sy = photo.height / canvas.height;
      const pad = Math.ceil(Math.max(width * sx, height * sy) / 6);
      output.width = Math.ceil(width * sx) + pad * 2;
      output.height = Math.ceil(height * sy) + pad * 2;
      ctx.drawImage(photo, x * sx, y * sy, width * sx, height * sy, pad, pad, width * sx, height * sy);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(canvas, x, y, width, height, pad, pad, width * sx, height * sy);
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, output.width, output.height);
      const image = await new Promise<Blob | null>(resolve => output.toBlob(resolve, 'image/jpeg', .94));
      if (!image) throw new Error('검색 이미지 생성 실패');
      // 가려진 이너도 알아볼 수 있도록 선택 버튼은 주변 맥락이 남은 확대 사진을 씁니다.
      const detail = output.toDataURL('image/jpeg', .8);
      // Google의 이미지 일치 검색은 원래 구도에 민감합니다. 다른 부위는 흰색으로 가립니다.
      output.width = photo.width;
      output.height = photo.height;
      ctx.drawImage(photo, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(canvas, 0, 0, photo.width, photo.height);
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, photo.width, photo.height);
      const webImage = await new Promise<Blob | null>(resolve => output.toBlob(resolve, 'image/jpeg', .94));
      if (!webImage) throw new Error('웹 검색 이미지 생성 실패');
      const side = id === 19 ? width * sx : Math.max(width * sx, height * sy) * .72;
      const zoom = 180 / Math.min(photo.width, photo.height, side);
      output.width = output.height = 180;
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, 0, 180, 180);
      const dx = Math.min(0, Math.max(180 - photo.width * zoom, 90 - (x + width / 2) * sx * zoom));
      const centerY = (y + height * (id === 19 ? .27 : .5)) * sy;
      const dy = Math.min(0, Math.max(180 - photo.height * zoom, 90 - centerY * zoom));
      ctx.drawImage(photo, dx, dy, photo.width * zoom, photo.height * zoom);
      // 가장 큰 옷만 원본과 대조해 이너나 하의 선택 시 겉옷이 끼어들지 않게 합니다.
      parts.push({
        catalogImage: !parts.length && source.type === 'image/jpeg' ? source : undefined,
        id, name: labels[id], image, webImage, detail, mask: canvas.toDataURL(), thumb: output.toDataURL('image/jpeg', .8),
        frame: {
          left: x / canvas.width * 100 + '%', top: y / canvas.height * 100 + '%',
          width: width / canvas.width * 100 + '%', height: height / canvas.height * 100 + '%',
        },
      });
    }
    return parts;
  } finally {
    photo.close();
  }
}
