export type StillTreatment = "hold" | "solid" | "invert";

export function stillFrameOrder(count: number, treatment: StillTreatment): number[] {
  return treatment === "hold" ? Array.from({length:count}, () => 0) : [0, 1];
}

export async function makeStillContrast(url: string, treatment: Exclude<StillTreatment,"hold">, solid: string): Promise<string> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not make the alternate still.");
  if (treatment === "solid") {
    ctx.fillStyle = solid;
    ctx.fillRect(0,0,canvas.width,canvas.height);
  } else {
    ctx.drawImage(image,0,0);
    const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
    for (let i=0;i<pixels.data.length;i+=4) {
      pixels.data[i]=255-pixels.data[i];
      pixels.data[i+1]=255-pixels.data[i+1];
      pixels.data[i+2]=255-pixels.data[i+2];
    }
    ctx.putImageData(pixels,0,0);
  }
  return canvas.toDataURL("image/png");
}
