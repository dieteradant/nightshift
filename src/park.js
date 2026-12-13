import {
  W,
  H,
  RX,
  RY,
  firstRow,
  parkSouth,
  parkTop,
  parkBottom,
} from './broadway.js'

// Survey coordinates on a north-up 360 × 1800 reference of the NYS orthos.
// Compress the numbered side streets to keep the length/width ratio of the park.
export const parkX = (u) => W + 10 * u
export const parkY = (v) => parkTop + ((parkBottom - parkTop) * v) / 1800
export const parkPoint = ([u, v]) => ({ x: parkX(u), y: parkY(v) })
export const inPark = ({ x, y }) =>
  x > W + RX && x < 4 * W - RX && y > parkTop + RY && y < parkBottom - RY
export const streetNumber = (j) =>
  j >= parkSouth
    ? 51 - j
    : 59 + Math.round(((parkSouth - j) * 51) / (parkSouth - firstRow))
export const parkEntry = { x: parkX(29), y: parkY(747), a: -0.126 }
export const landmarks = [
  ['Harlem Meer', 297, 65],
  ['Harlem Hill', 108, 108],
  ['North Woods', 113, 166],
  ['North Meadow', 169, 357],
  ['Reservoir', 204, 680],
  ['Great Lawn', 173, 947],
  ['The Met', 318, 990],
  ['The Lake', 99, 1263],
  ['Bethesda Terrace', 207, 1340],
  ['Tavern on the Green', 36, 1539],
  ['Sheep Meadow', 136, 1519],
  ['Wollman Rink', 234, 1673],
  ['The Pond', 288, 1748],
].map(([name, u, v]) => ({ name, ...parkPoint([u, v]) }))
export function parkLocation(p) {
  let best = Infinity,
    place = 'Park Drive'
  for (const l of landmarks) {
    const d = Math.hypot(l.x - p.x, l.y - p.y)
    if (d < best) {
      best = d
      place = l.name
    }
  }
  return place
}

// Waterline on each photo tile. Use the same rings for the mesh,
// shoreline walls, map, obstacle placement and vehicle collisions.
export const lakes = [
 [[208,58],[215,43],[251,40],[272,34],[295,42],[318,39],[342,30],[350,38],[350,80],[344,103],[347,145],[340,145],[334,109],[325,104],[308,106],[304,88],[296,78],[283,79],[277,60],[267,57],[253,64],[245,83],[231,94],[214,92],[207,84]],
 [[20,303],[46,293],[76,272],[91,278],[84,289],[54,303],[38,310],[23,308]],
 [[50,682],[55,656],[72,636],[99,625],[115,614],[145,603],[155,589],[162,561],[173,546],[216,540],[236,535],[255,518],[268,499],[284,495],[301,503],[308,517],[313,548],[330,583],[336,603],[336,709],[332,770],[334,814],[329,836],[313,850],[288,857],[267,851],[245,828],[226,815],[207,811],[177,813],[149,818],[116,815],[92,804],[83,788],[64,742],[55,712]],
 [[126,1075],[145,1069],[151,1053],[168,1046],[182,1059],[201,1048],[211,1054],[212,1078],[204,1074],[187,1081],[179,1072],[155,1079],[144,1085]],
 [[39,1251],[45,1232],[66,1228],[70,1183],[82,1137],[88,1196],[107,1208],[117,1289],[145,1291],[179,1278],[195,1263],[202,1301],[242,1253],[248,1267],[238,1286],[215,1302],[207,1321],[190,1321],[176,1302],[146,1298],[128,1306],[105,1328],[105,1358],[91,1356],[83,1325],[67,1299],[49,1281]],
 [[270,1718],[280,1699],[298,1713],[309,1759],[288,1774],[255,1762],[244,1775],[222,1764],[241,1751],[274,1755]],
].map(list=>list.map(parkPoint))

const bounds = lakes.map(lake=>({
 left:Math.min(...lake.map(p=>p.x)),right:Math.max(...lake.map(p=>p.x)),
 top:Math.min(...lake.map(p=>p.y)),bottom:Math.max(...lake.map(p=>p.y))
}))

// Curves use the same sampled centrelines for headlights, navigation and maps.
function smooth(points) {
  const out = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] || points[i],
      b = points[i],
      c = points[i + 1],
      d = points[i + 2] || c
    for (let k = 0; k < 6; k++) {
      const t = k / 6
      out.push(
        parkPoint(
          b.map(
            (v, j) =>
              v +
              0.5 *
                t *
                (c[j] -
                  a[j] +
                  t *
                    (2 * a[j] -
                      5 * v +
                      4 * c[j] -
                      d[j] +
                      t * (3 * v - a[j] - 3 * c[j] + d[j]))),
          ),
        ),
      )
    }
  }
  out.push(parkPoint(points.at(-1)))
  return out
}
const west = [
  [120, 0],
  [120, 17],
  [53, 26],
  [28, 50],
  [34, 83],
  [103, 100],
  [146, 166],
  [135, 211],
  [106, 266],
  [69, 363],
  [68, 456],
  [53, 516],
  [83, 587],
  [28, 674],
  [29, 747],
  [83, 832],
  [78, 902],
  [58, 961],
  [81, 1031],
  [68, 1102],
  [48, 1172],
  [25, 1252],
  [53, 1323],
  [51, 1391],
  [53, 1474],
  [57, 1561],
  [39, 1608],
  [30, 1694],
  [68, 1736],
  [120, 1741],
  [120, 1800],
]
const east = [
  [240, 0],
  [204, 27],
  [194, 81],
  [191, 149],
  [214, 165],
  [251, 124],
  [277, 146],
  [251, 216],
  [287, 310],
  [274, 401],
  [282, 465],
  [317, 487],
  [343, 552],
  [343, 688],[343,780],
  [342, 851],
  [319, 879],
  [277, 903],
  [260, 960],
  [267, 1027],
  [248, 1102],
  [277, 1189],
  [283, 1245],
  [251, 1297],
  [281, 1348],
  [305, 1423],
  [284, 1490],
  [278, 1547],
  [257, 1597],
  [278, 1658],
  [323, 1710],
  [328, 1760],
  [316, 1800],
]
const drives = [
  west,
  east,
  [
    [120, 17],
    [170, 25],
    [194, 81],
  ],
  [
    [120, 1741],
    [182, 1734],
    [252, 1684],
    [286, 1682],
    [323, 1710],
  ],
  [
    [182, 1734],
    [182, 1800],
  ],
  [
    [240, 1800],
    [209, 1775],
    [182, 1734],
  ],
  [
    [51, 1391],
    [103, 1377],
    [143, 1396],
    [198, 1367],
    [252, 1360],
    [281, 1348],
  ],
  [
    [0, 1800],
    [38, 1765],
    [68, 1736],
  ],
]
const cuts = [
  [
    [0, 485],
    [68, 456],
    [175, 468],
    [282, 465],
    [360, 485],
  ],
  [
    [0, 831],
    [83, 832],
    [201, 832],
    [256, 867],[286,878],
    [317, 865],
    [342, 851],
    [360, 831],
  ],
  [
    [0, 1108],
    [68, 1102],
    [139, 1095],
    [248, 1102],
    [305, 1086],
    [360, 1108],
  ],
  [
    [0, 1592],
    [57, 1561],
    [181, 1593],
    [257, 1597],
    [314, 1591],
    [360, 1592],
  ],
]
export const parkRoads = [...drives, ...cuts].map((path, id) => {
  const points = smooth(path)
  let length = 0
  for (const [i, p] of points.entries()) {
    const prev = points[i - 1]
    if (prev) length += Math.hypot(p.x - prev.x, p.y - prev.y)
    p.s = length
  }
  return { id, points, length, cross: id >= drives.length }
})
export function alongRoad(road, s, side = 0) {
  const a = road.points
  let lo = 0,
    hi = a.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (a[m].s <= s) lo = m
    else hi = m
  }
  const p = a[lo],
    q = a[hi],
    len = q.s - p.s
  const dx = (q.x - p.x) / len,
    dy = (q.y - p.y) / len
  return {
    x: p.x + dx * (s - p.s) - dy * side,
    y: p.y + dy * (s - p.s) + dx * side,
    a: Math.atan2(dx, -dy),
  }
}

// Resolve against actual shorelines, keeping the bumper out of the water.
export function bankContact(p, radius, halfLength) {
  const margin=halfLength+10
  // Check even if the car centre is on the perimeter sidewalk.
  for (const [k,lake] of lakes.entries()) {
    const bnd=bounds[k]
    if(p.x<bnd.left-margin||p.x>bnd.right+margin||p.y<bnd.top-margin||p.y>bnd.bottom+margin)continue
    let best = Infinity,
      nx,
      ny,
      inside = false
    for (let i = 0; i < lake.length; i++) {
      const a = lake[i],
        b = lake[(i + 1) % lake.length],
        dx = b.x - a.x,
        dy = b.y - a.y
      const x = p.x - a.x,
        y = p.y - a.y
      if (a.y > p.y !== b.y > p.y && x < (dx * y) / dy) inside = !inside
      const t = Math.max(
        0,
        Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)),
      )
      const d = Math.hypot(x - dx * t, y - dy * t)
      if (d < best) {
        best = d
        nx = d ? (x - dx * t) / d : 0
        ny = d ? (y - dy * t) / d : -1
      }
    }
    const reach =
      radius*Math.abs(nx*Math.cos(p.a||0)+ny*Math.sin(p.a||0))+
      halfLength*Math.abs(nx*Math.sin(p.a||0)-ny*Math.cos(p.a||0))+
      (radius>=9 ? 8 : 0)
    if (inside) return { depth: reach + best, nx: -nx, ny: -ny }
    if (best < reach - 1e-5) return { depth: reach - best, nx, ny }
  }
}

export const parkStops = [
  { ...parkEntry, name: 'Reservoir' },
  { x: parkX(56), y: parkY(1541), a: -0.06, name: 'Tavern on the Green' },
  { ...alongRoad(parkRoads[10], 218, 30), name: '79th Street Underpass' },
  { ...parkPoint([47, 87]), a: Math.atan2(53, -15), name: 'Harlem Hill' },
]

export const parkPaths = [
  [
    [45, 35],
    [96, 110],
    [48, 213],
    [106, 266],
    [166, 290],
    [271, 259],
    [350, 209],
  ],
  [
    [79, 479],
    [160, 509],
    [248, 466],
    [342, 523],
    [351, 793],
    [315, 864],
    [255, 851],
    [191, 820],
    [98, 825],
    [47, 744],
    [37, 665],
    [72, 623],
    [142, 594],
    [167, 543],
    [225, 527],
    [268, 488],
    [316, 483],
  ],
  [
    [71, 989],
    [116, 1003],
    [136, 1049],
    [201, 1036],
    [236, 961],
    [264, 939],
    [339, 921],
  ],
  [
    [27, 1264],
    [79, 1210],
    [93, 1180],
    [135, 1171],
    [176, 1166],
    [204, 1183],
    [225, 1239],
    [250, 1248],
  ],
  [
    [182, 1441],
    [197, 1382],
    [204, 1339],
    [223, 1329],
    [250, 1302],
  ],
  [
    [66, 1560],
    [115, 1584],
    [188, 1590],
    [186, 1514],
    [172, 1440],
    [126, 1432],
    [54, 1488],
  ],
  [
    [179, 1590],
    [227, 1552],
    [279, 1549],
    [317, 1583],
    [318, 1643],
    [269, 1678],
    [183, 1695],
    [56, 1664],
  ],
].map((line) => line.map(parkPoint))
