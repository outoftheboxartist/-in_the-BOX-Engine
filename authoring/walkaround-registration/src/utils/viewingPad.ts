export const PAD_RANGE_MM=420;
const CENTER=100, SEMI=90;
export const viewingMmToPad=(mm:number)=>CENTER+mm/PAD_RANGE_MM*SEMI;
export const viewingPadToMm=(value:number)=>Math.round(Math.max(-PAD_RANGE_MM,Math.min(PAD_RANGE_MM,(value-CENTER)/SEMI*PAD_RANGE_MM)));
