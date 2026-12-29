export const diagnostic = `
draw("M.5 .5H249.5V121.5H.5Z")
rect(6,6,20,20)
circle(230,20,12)
circle(230,20,8,paper)
polygon([[117,40],[117,20],[105,20],[125,4],[145,20],[133,20],[133,40]])
repeat(25,i=>rect(10*i,114,1,8))
repeat(12,i=>rect(0,10*i,7,1))
repeat(35,i=>rect(20+2*i,55,1,35))
rect(155,55,75,35);repeat(12,i=>rect(156+6*i,56,3,33,paper))
`;
