import assert from "node:assert/strict";
import {test} from "node:test";
import {withPngDensity} from "../src/utils/pngDensity";
test("PNG declares actual physical density and replaces any existing pHYs chunk",()=>{
  const tiny=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=","base64");
  const one=withPngDensity(tiny,300/25.4);
  const two=withPngDensity(one,600/25.4);
  assert.equal(one.length,two.length);
  assert.equal(Buffer.from(two).subarray(37,41).toString(),"pHYs");
  assert.equal(new DataView(two.buffer).getUint32(41),23622);
  assert.equal(two[49],1);
});
