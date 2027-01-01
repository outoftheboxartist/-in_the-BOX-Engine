export function rearCanvasData(svg:string|null):string|null{
  if(!svg?.includes("data-editor-rear-art="))return null;
  const root=new DOMParser().parseFromString(svg,"image/svg+xml").documentElement;
  const href=root.querySelector("image[data-editor-rear-art]")?.getAttribute("href");
  return href&&/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(href)?href:null;
}
