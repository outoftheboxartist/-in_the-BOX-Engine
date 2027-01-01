import {test} from "node:test";
import assert from "node:assert/strict";
import {MEASURED_FRAME,MM_PER_INCH,readSquareFrame,squareFrameCells,squareTravelMm} from "../src/utils/measuredFrame";
test("measured opening and closed gap agree with the inch dimensions",()=>{
 assert.ok(Math.abs(MEASURED_FRAME.widthMm/MM_PER_INCH-9.5)<1e-9);
 assert.equal(MEASURED_FRAME.heightMm/MM_PER_INCH,7.5);
 assert.equal(MEASURED_FRAME.gapMm/MM_PER_INCH,1.25);
});
test("squares are orthogonal, evenly spaced and preserve their IDs when resized",()=>{
 const a=squareFrameCells(MEASURED_FRAME);
 assert.equal(a.length,154);
 assert.ok(a.every(c=>c.side===a[0].side));
 assert.ok(Math.abs(a[1].x-a[0].x-a[0].side-MEASURED_FRAME.ribMm)<1e-5);
 assert.ok(Math.abs(a[14].y-a[0].y-a[0].side-MEASURED_FRAME.ribMm)<1e-5);
 assert.ok(Math.abs(a[0].x+a[153].x+a[0].side-MEASURED_FRAME.widthMm)<1e-5);
 assert.deepEqual(squareFrameCells({...MEASURED_FRAME,widthMm:250}).map(c=>c.id),a.map(c=>c.id));
});
test("frame metadata round-trips and impossible ribs fail instead of distorting cells",()=>{
 const s=readSquareFrame('<svg data-inthebox-square-frame="true" data-square-layout="241.3,190.5,31.75,11,14,1.5"/>');
 assert.deepEqual(s,MEASURED_FRAME);
 assert.equal(readSquareFrame('<svg/>'),null);
 assert.throws(()=>squareFrameCells({...MEASURED_FRAME,ribMm:35}));
 assert.ok(Math.abs(squareTravelMm(3.8,4,31.75)-17.953)<.001);
});
