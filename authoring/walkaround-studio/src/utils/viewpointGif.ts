/** Export a small RGB332 preview GIF while preserving the transparent background. */
export function encodeViewpointGif(width: number, height: number, images: ArrayLike<number>[], centiseconds = 12): Uint8Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 65535 || height > 65535 ||
      !images.length || images.some(image => image.length !== width * height * 4)) throw new Error("Invalid GIF dimensions or frames");
  const out: number[] = [];
  const bytes = (...v: number[]) => { out.push(...v); };
  const word = (v:number) => bytes(v & 255, (v >> 8) & 255);
  const ascii = (v:string) => bytes(...[...v].map(c => c.charCodeAt(0)));
  ascii("GIF89a"); word(width); word(height); bytes(0xf7,255,0);
  for (let i=0;i<256;i++) bytes(Math.round((i >> 5) * 255 / 7),Math.round(((i >> 2) & 7) * 255 / 7),(i & 3) * 85);
  // Index 255 is transparent; make 254 white to preserve artwork's bright contrast.
  out.splice(13+254*3,3,255,255,255);
  bytes(0x21,0xff,11); ascii("NETSCAPE2.0"); bytes(3,1,0,0,0);
  for (const image of images) {
    bytes(0x21,0xf9,4,9); word(Math.max(1,Math.min(65535,centiseconds))); bytes(255,0);
    bytes(0x2c); word(0); word(0); word(width); word(height); bytes(0,8);
    // Emit literal palette codes, resetting before the dictionary would require 10 bits.
    const stream: number[] = []; let reservoir=0, bits=0;
    function code(c:number) {
      reservoir |= c << bits; bits += 9;
      while (bits>=8) { stream.push(reservoir & 255); reservoir >>>= 8; bits-=8; }
    }
    for (let p=0;p<width*height;p++) {
      if (p%240===0) code(256);
      const i=p*4;
      const q=((image[i] & 224) | ((image[i+1] & 224) >> 3) | (image[i+2] >> 6));
      code(image[i+3]<96 ? 255 : Math.min(q,254));
    }
    code(257); if (bits) stream.push(reservoir & 255);
    for (let i=0;i<stream.length;i+=255) { const b=stream.slice(i,i+255); bytes(b.length,...b); }
    bytes(0);
  }
  bytes(0x3b);
  return Uint8Array.from(out);
}
