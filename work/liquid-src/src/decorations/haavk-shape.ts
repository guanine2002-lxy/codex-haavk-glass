// Personalisation using the supplied 1028 x 820 capture. Coordinates relative to (160,47).
// These are two emblem contours and seven separate wordmark faces, in a 702 x 720 view box.
export const pieces:number[][] = [
  [131,261,271,121,271,371,312,329,312,0,396,83,396,271,270,396],
  [436,122,575,261,435,395,435,290,396,328,396,439,352,482,312,441,312,387,436,261],
  [1,581,52,581,53,718,1,718],
  [98,584,149,584,150,719,98,719,98,665,73,664,98,624],
  [151,719,230,585,307,719,257,719,230,675,202,719],
  [301,674,350,586,429,720,378,720,350,675,325,715],
  [389,585,438,585,466,631,495,584,545,584,466,718],
  [545,584,598,584,598,719,546,719],
  [611,651,651,584,701,584,662,651,702,719,651,719],
]
const c=(v:number)=>Math.round(Math.min(255,Math.max(0,v)))
// Ice-white upper face and azure base, sampled from the reference, kept consistent in the two renderers.
export function ink(x:number,y:number):[number,number,number] {
  if(y>540){
    const f=Math.max(0,(1-x/610))
    return [c(163*f*f-0.35*(y-604)*f+5),c(153+72*f-0.10*(y-650)+20*Math.max(0,(x-570)/120)),253]
  }
  const t=Math.min(1,Math.max(0,(.47*x+.90*y-165)/500))
  return [c(247-t*205),c(250-58*t),c(251+4*t)]
}
